import { authRequest } from './apiClient';
import { expoApi } from './expoApi';
import { mockApi } from './mockApi';

const currentRole = () => JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role;
const expoOfSession = new Map();
const requiredId = (value, label) => {
  if (value == null || !String(value).trim()) throw new Error(`A valid ${label} is required.`);
  return encodeURIComponent(String(value).trim());
};
const pad = value => String(value).padStart(2, '0');
const formatTime = date => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

const toUi = session => {
  const id = session.id ?? session._id ?? session.SessionId ?? session.SessionID;
  const expoId = session.expoId ?? session.ExpoId ?? session.ExpoID;
  const start = new Date(session.startTime ?? session.StartTime);
  const end = new Date(session.endTime ?? session.EndTime);
  if (id == null || !String(id).trim()) throw new Error('A session is missing its ID.');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('A session has an invalid start or end time.');
  }
  expoOfSession.set(String(id), expoId);
  const speaker = session.speaker ?? session.Speaker;
  return {
    id: String(id),
    expoId: expoId == null ? '' : String(expoId),
    title: session.title ?? session.Title ?? '',
    type: session.topic ?? session.Topic ?? session.type ?? session.Type ?? 'Session',
    speaker: typeof speaker === 'string' ? speaker : speaker?.name ?? speaker?.Name ?? '',
    location: session.location ?? session.Location ?? '',
    date: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    time: formatTime(start),
    endTime: formatTime(end),
    registered: Boolean(session.registered ?? session.Registered),
    bookmarked: Boolean(session.bookmarked ?? session.Bookmarked),
    seatsLeft: session.seatsLeft ?? session.SeatsLeft ?? null,
    capacity: session.capacity ?? session.Capacity ?? null
  };
};

const toBody = form => ({
  title: form.title,
  topic: form.type,
  speaker: { name: form.speaker },
  location: form.location,
  startTime: new Date(`${form.date}T${form.time}`).toISOString(),
  endTime: new Date(`${form.date}T${form.endTime}`).toISOString()
});

const listFrom = response => {
  const data = response?.data ?? response;
  const sessions = Array.isArray(data)
    ? data
    : data?.Sessions ?? data?.sessions ?? data?.ExpoSessions ?? data?.expoSessions;
  if (!Array.isArray(sessions)) throw new Error('The sessions response did not contain a session list.');
  return sessions.map(toUi);
};

const listAttendeeExpoSessions = async expoId => {
  const id = requiredId(expoId, 'expo ID');
  const { data } = await authRequest('GET', `/attendee/expo-sessions/${id}`);
  const sessions = listFrom(data);
  return { data: sessions.map(session => ({ ...session, expoId: session.expoId || String(expoId) })) };
};

const listAllAttendeeSessions = async () => {
  const { data: expos } = await expoApi.list();
  const lists = await Promise.all(expos.map(expo => listAttendeeExpoSessions(expo.id)));
  return { data: lists.flatMap(response => response.data) };
};

const listOrganizerSessions = async () => {
  const { data: expos } = await expoApi.listManaged();
  const lists = await Promise.all(expos.map(async expo => {
    const id = requiredId(expo.id, 'expo ID');
    const { data } = await authRequest('GET', `/organizer/get-expo-sessions/${id}`);
    return listFrom(data).map(session => {
      const expoId = session.expoId || String(expo.id);
      expoOfSession.set(session.id, expoId);
      return { ...session, expoId };
    });
  }));
  return { data: lists.flat() };
};

const attendeeResource = (resource, id) =>
  `/attendee/${resource}/${requiredId(id, 'session ID')}`;

export const scheduleApi = {
  listAttendeeExpoSessions,
  list: () => {
    const role = currentRole();
    if (role === 'organizer') return listOrganizerSessions();
    if (role === 'attendee') return listAllAttendeeSessions();
    return mockApi.request('get', 'schedules');
  },
  getBookmarks: async () => {
    const { data } = await authRequest('GET', '/attendee/bookmarked-sessions');
    return { data: listFrom(data) };
  },
  getRegistrations: async () => {
    const { data } = await authRequest('GET', '/attendee/my-session-registrations');
    const registrations = data?.Registrations;
    if (!Array.isArray(registrations)) throw new Error('The session registrations response did not contain a registration list.');
    return { data: registrations };
  },
  getSessionDetails: id => authRequest('GET', attendeeResource('expo-session-details', id)),
  bookmark: id => authRequest('POST', attendeeResource('bookmark-sessions', id)),
  removeBookmark: id => authRequest('DELETE', attendeeResource('remove-bookmark-session', id)),
  register: id => authRequest('POST', attendeeResource('register-session', id)),
  create: form => {
    const expoId = requiredId(form.expoId, 'expo ID');
    return authRequest('POST', `/organizer/expo-session/${expoId}`, toBody(form));
  },
  update: (id, form) => {
    const expoId = requiredId(form.expoId, 'expo ID');
    const sessionId = requiredId(id, 'session ID');
    return authRequest('PUT', `/organizer/update-expo-session/${expoId}/${sessionId}`, toBody(form));
  },
  remove: id => {
    const sessionId = requiredId(id, 'session ID');
    const expoId = requiredId(expoOfSession.get(String(id)), 'expo ID');
    return authRequest('DELETE', `/organizer/delete-expo-session/${expoId}/${sessionId}`);
  }
};
