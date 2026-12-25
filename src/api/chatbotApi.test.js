import { chatbotApi } from './chatbotApi';

const storageKeys = [
  'eventsphere_expos',
  'eventsphere_schedules',
  'eventsphere_booths',
  'eventsphere_exhibitors'
];

beforeEach(() => {
  storageKeys.forEach(key => localStorage.removeItem(key));
});

afterEach(() => {
  storageKeys.forEach(key => localStorage.removeItem(key));
});

const ask = async (message, user) => (await chatbotApi.ask({ message, user })).answer;

test('answers specific event questions with the listed date, venue and description', async () => {
  const answer = await ask('When and where is Tech Expo 2026?');

  expect(answer).toContain('October 18–20, 2026');
  expect(answer).toContain('Dubai World Trade Centre');
  expect(answer).toContain('Future Technology');
});

test('matches event questions by location and reports event registration counts', async () => {
  const answer = await ask('How many attendee registrations are there for the event in Dubai?');

  expect(answer).toContain('Tech Expo 2026');
  expect(answer).toContain('2,840 attendee registrations');
});

test('answers session questions with matching speaker and location details', async () => {
  const answer = await ask('Who is speaking at AI in Live Experiences and where?');

  expect(answer).toContain('Marcus Liu');
  expect(answer).toContain('Hall B');
  expect(answer).toContain('11:00');
});

test('answers booth questions with the booth actual status and exhibitor', async () => {
  const answer = await ask('Is booth A02 available?');

  expect(answer).toContain('Booth A02 is reserved');
  expect(answer).toContain('Nova Exhibitions');
});

test('answers exhibitor questions using the company directory', async () => {
  const answer = await ask('What products does GreenTech sell?');

  expect(answer).toContain('GreenTech Co.');
  expect(answer).toContain('Solar systems');
  expect(answer).toContain('Pending');
});

test('resolves a company mentioned without an exhibitor keyword', async () => {
  const answer = await ask('Tell me about GreenTech Co.');

  expect(answer).toContain('GreenTech Co.');
  expect(answer).toContain('Solar systems');
});

test('resolves a schedule item when the question mentions its name only', async () => {
  const answer = await ask('When is AI in Live Experiences?');

  expect(answer).toContain('October 18, 2026');
  expect(answer).toContain('11:00');
  expect(answer).toContain('Hall B');
});

test('answers attendee registration questions with the correct account guidance', async () => {
  const answer = await ask('How do I register for an event?', { role: 'attendee' });

  expect(answer).toContain('Browse the published events');
  expect(answer).toContain('reserve your place');
});

test('does not invent answers for information the site does not list', async () => {
  const answer = await ask('How much are tickets for Tech Expo 2026?');

  expect(answer).toContain('Ticket prices for Tech Expo 2026 are not listed');
});

test('offers useful supported topics when a question is outside the site knowledge', async () => {
  const answer = await ask('Can you recommend a movie?');

  expect(answer).toContain('I don’t have enough information');
  expect(answer).toContain('listed event');
});
