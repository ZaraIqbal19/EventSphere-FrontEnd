import { boothApi } from './boothApi';
import { exhibitorApi } from './exhibitorApi';
import { expoApi } from './expoApi';
import { scheduleApi } from './scheduleApi';

const wait = () => new Promise(resolve => setTimeout(resolve, 80));
const stopWords = new Set([
  'a', 'about', 'and', 'are', 'at', 'can', 'details', 'do', 'does', 'event', 'events',
  'expo', 'expos', 'for', 'have', 'help', 'how', 'i', 'in', 'information', 'is', 'it',
  'list', 'me', 'of', 'on', 'please', 'show', 'tell', 'the', 'there', 'what', 'when',
  'where', 'which', 'who', 'with', 'you', 'your'
]);

function normalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function meaningfulWords(value) {
  return normalize(value).split(' ').filter(word => word.length > 1 && !stopWords.has(word));
}

function matchScore(item, query, fields) {
  const normalizedQuery = normalize(query);
  const values = fields.map(field => normalize(item[field])).filter(Boolean);
  const queryYears = normalizedQuery.match(/\b20\d{2}\b/g) || [];
  const itemYears = values.flatMap(value => value.match(/\b20\d{2}\b/g) || []);
  if (queryYears.length && itemYears.length && !queryYears.some(year => itemYears.includes(year))) return 0;
  const fullMatch = values.find(value => value.length > 2 && normalizedQuery.includes(value));
  if (fullMatch) return 100 + fullMatch.length;

  const queryWords = new Set(meaningfulWords(query));
  const itemWords = new Set(values.flatMap(meaningfulWords));
  return [...itemWords].filter(word => queryWords.has(word)).length;
}

function bestMatch(items, query, fields) {
  const ranked = items
    .map(item => ({ item, score: matchScore(item, query, fields) }))
    .sort((first, second) => second.score - first.score);
  return ranked[0]?.score > 0 ? ranked[0].item : null;
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value || 'date not listed';
  return new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(date);
}

function formatDateRange(start, end) {
  if (!end || start === end) return formatDate(start);
  const startDate = new Date(`${start}T12:00:00`);
  const endDate = new Date(`${end}T12:00:00`);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return `${formatDate(start)} – ${formatDate(end)}`;
  }
  if (startDate.getFullYear() === endDate.getFullYear() && startDate.getMonth() === endDate.getMonth()) {
    const month = new Intl.DateTimeFormat('en', { month: 'long' }).format(startDate);
    return `${month} ${startDate.getDate()}–${endDate.getDate()}, ${endDate.getFullYear()}`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

function eventList(events) {
  if (!events.length) return 'There are no events listed right now.';
  return `Events in the EventSphere catalog: ${events.map(event => `${event.title} (${formatDateRange(event.date, event.endDate)}) at ${event.location}`).join('; ')}.`;
}

async function answerEventQuestion(query) {
  const { data: events } = await expoApi.list();
  const event = bestMatch(events, query, ['title', 'theme', 'location']);
  if (!event) return eventList(events);

  if (/\b(how much|price|prices|pricing|cost|costs|fee|fees|ticket|tickets)\b/.test(query)) {
    return `Ticket prices for ${event.title} are not listed in the current EventSphere event information. Open the event listing or contact support for confirmed details.`;
  }
  if (/\b(amenit|parking|food|catering|wifi|accessibility)\w*\b/.test(query)) {
    return `That detail is not listed for ${event.title} right now. The listing has its dates, venue, theme and description; contact support for confirmation.`;
  }

  let answer = `${event.title} runs ${formatDateRange(event.date, event.endDate)} at ${event.location}. Theme: ${event.theme}. ${event.description}`;
  if (/\b(attendee|attendees|registration|registrations|registrant|registrants|registered)\b/.test(query) && event.attendees != null) {
    answer += ` The listing shows ${Number(event.attendees).toLocaleString()} attendee registrations.`;
  }
  if (/\b(exhibitor|exhibitors|companies)\b/.test(query) && event.exhibitors != null) {
    answer += ` The listing shows ${event.exhibitors} exhibitors.`;
  }
  if (/\b(status|published|planning|completed)\b/.test(query)) {
    answer += ` Its current status is ${event.status}.`;
  }
  return answer;
}

async function answerScheduleQuestion(query) {
  const { data: sessions } = await scheduleApi.list();
  if (!sessions.length) return 'There are no sessions in the EventSphere schedule yet.';

  const session = bestMatch(sessions, query, ['title', 'speaker', 'location', 'type']);
  if (session) {
    return `${session.title} (${session.type}) is on ${formatDate(session.date)} from ${session.time} to ${session.endTime} at ${session.location}. Speaker: ${session.speaker}.`;
  }
  return `Here is the current schedule: ${sessions.map(item => `${item.title} on ${formatDate(item.date)} at ${item.time} in ${item.location}, with ${item.speaker}`).join('; ')}.`;
}

async function answerBoothQuestion(query, user) {
  const { data: booths } = await boothApi.list();
  if (!booths.length) return 'There are no booth spaces listed right now.';

  const boothId = query.match(/\b[a-z]\d{2}\b/i)?.[0];
  const booth = boothId && booths.find(item => normalize(item.name) === normalize(boothId));
  if (booth) {
    const assignedTo = booth.exhibitor ? ` It is assigned to ${booth.exhibitor}.` : '';
    return `Booth ${booth.name} is ${booth.status.toLowerCase()}.${assignedTo}`;
  }
  if (boothId) return `I couldn’t find booth ${boothId.toUpperCase()} in the current EventSphere floor plan.`;

  if (/\b(reserve|reservation|book|booking)\b/.test(query)) {
    return user?.role === 'exhibitor'
      ? 'To request a booth, open Booths in your exhibitor dashboard and select an available space.'
      : 'Booth reservations are managed from an exhibitor account. Sign in as an exhibitor and choose an available space from Booths.';
  }

  const matchingStatus = /\b(available|open|free|vacant)\b/.test(query)
    ? 'Available'
    : /\b(reserved|reservation)\b/.test(query)
      ? 'Reserved'
      : /\b(occupied|assigned)\b/.test(query)
        ? 'Occupied'
        : null;
  const results = matchingStatus ? booths.filter(item => item.status === matchingStatus) : booths;
  if (!results.length) return `There are no booths currently marked ${matchingStatus.toLowerCase()}.`;
  if (matchingStatus === 'Available') {
    return `${results.length} booth spaces are available: ${results.map(item => item.name).join(', ')}.`;
  }
  return `Booth status: ${results.map(item => `${item.name} is ${item.status.toLowerCase()}${item.exhibitor ? ` (${item.exhibitor})` : ''}`).join('; ')}.`;
}

async function answerExhibitorQuestion(query) {
  const { data: exhibitors } = await exhibitorApi.list();
  if (!exhibitors.length) return 'There are no exhibitor profiles listed yet.';

  const exhibitor = bestMatch(exhibitors, query, ['company', 'category', 'products']);
  if (exhibitor) {
    const booth = exhibitor.booth ? ` Booth ${exhibitor.booth} is assigned.` : ' A booth has not been assigned yet.';
    return `${exhibitor.company} is listed under ${exhibitor.category}. Products and services: ${exhibitor.products || 'not listed'}.${booth} Application status: ${exhibitor.status}.`;
  }
  if (/\b(is|does|tell me about|who is|what does)\b/.test(query) && !/\b(which|all|list)\b/.test(query)) {
    return 'I couldn’t find a matching exhibitor in the current EventSphere directory. Try a company name, category or product.';
  }
  return `Current exhibitors: ${exhibitors.map(item => `${item.company} (${item.category})${item.booth ? `, booth ${item.booth}` : ''}`).join('; ')}.`;
}

async function answerNamedEntityQuestion(query, user) {
  if (!/\b(tell me about|what is|who is|what does|where is|when is|describe)\b/.test(query)) return null;

  const [eventResponse, sessionResponse, boothResponse, exhibitorResponse] = await Promise.all([
    expoApi.list(),
    scheduleApi.list(),
    boothApi.list(),
    exhibitorApi.list()
  ]);
  const candidates = [
    ...eventResponse.data.map(item => ({ type: 'event', item, score: matchScore(item, query, ['title', 'theme', 'location']) })),
    ...sessionResponse.data.map(item => ({ type: 'session', item, score: matchScore(item, query, ['title', 'speaker', 'location', 'type']) })),
    ...boothResponse.data.map(item => ({ type: 'booth', item, score: matchScore(item, query, ['name']) })),
    ...exhibitorResponse.data.map(item => ({ type: 'exhibitor', item, score: matchScore(item, query, ['company', 'category', 'products']) }))
  ].filter(candidate => candidate.score > 0).sort((first, second) => second.score - first.score);

  if (!candidates.length) return null;
  const matches = candidates.filter(candidate => candidate.score === candidates[0].score);
  if (matches.length > 1 && candidates[0].score < 100) {
    return `I found a few EventSphere matches: ${matches.slice(0, 3).map(candidate => candidate.type === 'session' ? candidate.item.title : candidate.item.title || candidate.item.company || candidate.item.name).join(', ')}. Which one would you like to know about?`;
  }

  switch (candidates[0].type) {
    case 'event':
      return answerEventQuestion(query);
    case 'session':
      return answerScheduleQuestion(query);
    case 'booth':
      return answerBoothQuestion(query, user);
    case 'exhibitor':
      return answerExhibitorQuestion(query);
    default:
      return null;
  }
}

function accountAnswer(query, user) {
  if (/\b(reset|forgot|change)\b/.test(query) && /\b(password|login|sign in)\b/.test(query)) {
    return 'On the sign-in page, choose “Forgot password” and follow the reset instructions.';
  }
  if (/\b(log in|login|sign in)\b/.test(query)) {
    return 'Choose “Log in” from the navigation, enter your email and password, and submit the sign-in form. If you have forgotten your password, choose “Forgot password”.';
  }
  if (/\b(organizer|organiser)\b/.test(query)
    && /\b(account|register|sign up|access|become)\b/.test(query)
    && /\b(how|can i|create|register|sign up|become|need|want)\b/.test(query)) {
    return 'Organizer accounts are provided by the EventSphere team and cannot be self-registered. Public registration creates an attendee account by default; exhibitors can register as a company or apply from an attendee account.';
  }
  if (/\b(become|apply|register|sign up)\b/.test(query) && /\b(exhibitor|company)\b/.test(query)) {
    return user?.role === 'attendee'
      ? 'From your attendee dashboard, choose “Become an exhibitor”, enter your company details, and submit the application for review.'
      : 'Create or sign in to an attendee account, then choose “Become an exhibitor” from the dashboard to submit your company details.';
  }
  if (/\b(how many|number of|count|total)\b/.test(query) && /\b(registration|registrations|attendee|attendees|exhibitor|exhibitors)\b/.test(query)) {
    return null;
  }
  if (/\b(register|registration|sign up|signup|create account|make an account|account|ticket|tickets)\b/.test(query)) {
    const role = user?.role || 'visitor';
    if (role === 'attendee') return 'Browse the published events, open an event listing, and choose the registration link to reserve your place.';
    if (role === 'exhibitor') return 'Browse events from your Exhibitor dashboard and use the event listing to find registration and participation details.';
    if (role === 'organizer') return 'Use Event management to create and publish events. Open Attendees to review registrations and check guests in.';
    return 'Choose “Get started” to create an attendee account, browse published events, and open an event listing to reserve your place.';
  }
  return null;
}

export const chatbotApi = {
  async ask({ message, user }) {
    await wait();
    const query = normalize(message);
    if (!query) return { answer: 'Please enter a question about EventSphere and I’ll look it up.' };

    if (/^(hi|hello|hey|good morning|good afternoon|good evening)$/.test(query)) {
      return { answer: 'Hi! I can look up EventSphere events, sessions, booths and exhibitors, or explain accounts, registration and support.' };
    }
    if (/\b(what can you do|what do you help with|what can i ask)\b/.test(query)) {
      return { answer: 'I can answer questions using EventSphere’s current event listings, schedules, booth availability and exhibitor directory. I can also explain account setup, event registration, exhibitor applications and support options.' };
    }
    if (/\b(how much|price|prices|pricing|cost|costs|fee|fees|ticket price|ticket prices)\b/.test(query)) {
      if (/\b(event|events|expo|expos|summit|conference|exhibition)\b/.test(query)) {
        return { answer: await answerEventQuestion(query) };
      }
      return { answer: 'EventSphere does not list ticket prices in the current event data. Check the event listing or contact support at hello@eventsphere.com or +92 300 000 0000 for confirmed information.' };
    }
    if (/\b(contact|support|human|person)\b|^help(?: me)?$/.test(query)) {
      return { answer: 'I’m the EventSphere AI assistant, not a human representative. I can answer questions about event listings, schedules, booths, exhibitors and accounts. For personal assistance, visit Help & Support or contact hello@eventsphere.com or +92 300 000 0000.' };
    }
    if (/\b(where are you|our location|office address|headquarters)\b/.test(query)) {
      return { answer: 'The Help & Support page lists EventSphere’s demo location as Karachi, Pakistan. For assistance, email hello@eventsphere.com or call +92 300 000 0000.' };
    }

    const accountResponse = accountAnswer(query, user);
    if (accountResponse) return { answer: accountResponse };

    const mentionsEvent = /\b(event|events|expo|expos|summit|conference|exhibition)\b/.test(query);
    const asksSessionTimeOrPlace = !mentionsEvent && /\b(when|where|time|date|start|starts|begin|begins|venue|location)\b/.test(query);
    if (/\b(schedule|sessions?|speakers?|speaking|workshops?|keynotes?|panels?|agenda|talks?)\b/.test(query) || asksSessionTimeOrPlace) {
      return { answer: await answerScheduleQuestion(query) };
    }
    if (/\b(booth|booths|floor|stand|stands|space|spaces|availability)\b/.test(query)) {
      return { answer: await answerBoothQuestion(query, user) };
    }
    if (/\b(exhibitor|exhibitors|exhibit|exhibiting|company|companies|vendor|vendors|product|products|brand|brands|partner|partners|sponsor|sponsors|sell|selling|offers|offer)\b/.test(query)) {
      return { answer: await answerExhibitorQuestion(query) };
    }
    if (/\b(event|events|expo|expos|summit|conference|exhibition|upcoming|venue|location|date|dates|happening)\b/.test(query)) {
      return { answer: await answerEventQuestion(query) };
    }
    if (/\b(eventsphere|platform|website)\b/.test(query)) {
      return { answer: 'EventSphere brings organizers, exhibitors and attendees together to plan, manage and experience events. The platform includes event listings and schedules, exhibitor and booth tools, attendee management, analytics and communications.' };
    }
    const namedEntityAnswer = await answerNamedEntityQuestion(query, user);
    if (namedEntityAnswer) return { answer: namedEntityAnswer };
    if (/\b(organizer|organisers?|attendees?|exhibitors?)\b/.test(query) && /\b(can|do|does|manage|view|access|dashboard|role|roles|what)\b/.test(query)) {
      return { answer: 'Organizers can manage events, attendee registrations, booths, exhibitors, schedules, analytics, communications and feedback. Exhibitors can manage their event participation and request booth space. Attendees can discover events, view schedules and exhibitor listings, and save sessions.' };
    }

    const name = user?.name ? `, ${user.name}` : '';
    return {
      answer: `I don’t have enough information to answer that from EventSphere’s current website data${name}. Try asking about a listed event, schedule, booth, exhibitor, account or support option.`
    };
  }
};
