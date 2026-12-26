import { authRequest } from './apiClient';
import { expoApi } from './expoApi';
import { mockApi } from './mockApi';

const currentRole = () => JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role;
const isOrganizer = () => currentRole()?.toLowerCase() === 'organizer';
const expoOfSession = new Map();
const requiredId = (value, label) => {
  if (value == null || !String(value).trim()) throw new Error(`A valid ${label} is required.`);
  return encodeURIComponent(String(value).trim());
};
const pad = value => String(value).padStart(2, '0');
const formatTime = date => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
const withDate = (value, date) => {
  if (!value) return '';
  return date && /^\d{1,2}:\d{2}(?::\d{2})?$/.test(String(value))
    ? `${date}T${value}`
    : value;
};

const toUi = session => {
  const id = session.id ?? session._id ?? session.sessionId ?? session.SessionId ?? session.SessionID;
  const expoId = session.expoId ?? session.ExpoId ?? session.ExpoID ?? '';
  const date = session.date ?? session.Date;
  const startValue = session.startTime ?? session.StartTime ?? session.time ?? session.Time ?? date;
  const endValue = session.endTime ?? session.EndTime;
  const start = new Date(withDate(startValue, date));
  const end = new Date(withDate(endValue, date));
  if (id == null || !String(id).trim()) throw new Error('A session is missing its ID.');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('A session has an invalid start or end time.');
  }
  expoOfSession.set(String(id), String(expoId));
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

const toBody = form => {
  const title = String(form?.title || '').trim();
  const type = String(form?.type || '').trim();
  const speaker = String(form?.speaker || '').trim();
  const location = String(form?.location || '').trim();
  if (!title || !type || !speaker || !location) {
    throw new Error('Complete all required session fields.');
  }
  const startTime = new Date(`${form.date}T${form.time}`);
  const endTime = new Date(`${form.date}T${form.endTime}`);
  if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || endTime <= startTime) {
    throw new Error('Enter a valid session date and time range.');
  }
  return {
    title,
    topic: type,
    speaker: { name: speaker },
    location,
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString()
  };
};

const getListData = response => response?.data?.data ?? response?.data ?? response;
const listFrom = response => {
  const data = getListData(response);
  const sessions = Array.isArray(data)
    ? data
    : data?.Sessions ?? data?.sessions ?? data?.ExpoSessions ?? data?.expoSessions ?? data?.Data;
  if (!Array.isArray(sessions)) throw new Error('The sessions response did not contain a session list.');
  return sessions.map(toUi);
};

const organizerSessionPath = (expoId, sessionId) => {
  const expo = requiredId(expoId, 'expo ID');
  if (sessionId == null) return `/organizer/get-expo-sessions/${expo}`;
  const session = requiredId(sessionId, 'session ID');
  return `/organizer/get-single-expo-session/${expo}/${session}`;
};

const organizerWritePath = (action, expoId, sessionId) => {
  const expo = requiredId(expoId, 'expo ID');
  const session = requiredId(sessionId, 'session ID');
  return action === 'update'
    ? `/organizer/update-expo-session/${expo}/${session}`
    : `/organizer/delete-expo-session/${expo}/${session}`;
};

const listAttendeeExpoSessions = async expoId => {
  const id = requiredId(expoId, 'expo ID');
  const { data } = await authRequest('GET', `/attendee/expo-sessions/${id}`);
  const sessions = listFrom(data).map(session => ({
    ...session,
    expoId: session.expoId || String(expoId)
  }));
  return { data: sessions };
};

const listAllAttendeeSessions = async () => {
  const { data: expos } = await expoApi.list();
  if (!Array.isArray(expos)) throw new Error('The attendee expo response did not contain an expo list.');
  const lists = await Promise.all(expos.map(expo => listAttendeeExpoSessions(expo.id)));
  return { data: lists.flatMap(response => response.data) };
};

const listForOrganizerExpo = async expoId => {
  const { data: response } = await authRequest('GET', organizerSessionPath(expoId));
  const sessions = listFrom(response).map(session => ({
    ...session,
    expoId: session.expoId || String(expoId)
  }));
  return { data: sessions };
};

const listOrganizerSessions = async () => {
  const { data: expos } = await expoApi.listManaged();
  if (!Array.isArray(expos)) throw new Error('The organizer expo response did not contain an expo list.');
  const lists = await Promise.all(expos.map(expo => listForOrganizerExpo(expo.id)));
  return { data: lists.flatMap(response => response.data) };
};

const attendeeResource = (resource, id) =>
  `/attendee/${resource}/${requiredId(id, 'session ID')}`;

export const scheduleApi = {
  listAttendeeExpoSessions,
  listForExpo: listForOrganizerExpo,
  list: () => {
    const role = currentRole()?.toLowerCase();
    if (role === 'organizer') return listOrganizerSessions();
    if (role === 'attendee') return listAllAttendeeSessions();
    return mockApi.request('get', 'schedules');
  },
  get: async (expoId, sessionId) => {
    if (!isOrganizer()) return mockApi.request('get', 'schedules', null, sessionId);
    const { data: response } = await authRequest('GET', organizerSessionPath(expoId, sessionId));
    const data = getListData(response);
    const session = data?.Session || data?.ExpoSession || data?.Data || data?.session || data;
    if (!session || typeof session !== 'object' || Array.isArray(session)) {
      throw new Error('The expo session details response was invalid.');
    }
    return { data: toUi({ ...session, expoId: session.expoId || session.ExpoId || expoId }) };
  },
  getBookmarks: async () => {
    const { data } = await authRequest('GET', '/attendee/bookmarked-sessions');
    return { data: listFrom(data) };
  },
  getRegistrations: async () => {
    const { data } = await authRequest('GET', '/attendee/my-session-registrations');
    const registrations = getListData(data)?.Registrations;
    if (!Array.isArray(registrations)) {
      throw new Error('The session registrations response did not contain a registration list.');
    }
    return { data: registrations };
  },
  getSessionDetails: async id => {
    const { data: response } = await authRequest('GET', attendeeResource('attendee-sessions', id));
    const data = getListData(response);
    const session = data?.Session
      || data?.AttendeeSession
      || data?.ExpoSession
      || data?.session
      || data?.attendeeSession
      || data;
    if (!session || typeof session !== 'object' || Array.isArray(session)) {
      throw new Error('The attendee session details response was invalid.');
    }
    return { data: toUi(session) };
  },
  bookmark: id => authRequest('POST', attendeeResource('bookmark-sessions', id)),
  removeBookmark: id => authRequest('DELETE', attendeeResource('remove-bookmark-session', id)),
  register: id => authRequest('POST', attendeeResource('register-session', id)),
  create: async data => {
    if (!isOrganizer()) return mockApi.request('post', 'schedules', data);
    const expoId = requiredId(data?.expoId, 'expo ID');
    return authRequest('POST', `/organizer/expo-session/${expoId}`, toBody(data));
  },
  update: async (id, data) => {
    if (!isOrganizer()) return mockApi.request('put', 'schedules', data, id);
    const expoId = data?.expoId || expoOfSession.get(String(id));
    return authRequest('PUT', organizerWritePath('update', expoId, id), toBody(data));
  },
  remove: async (id, expoId) => {
    if (!isOrganizer()) return mockApi.request('delete', 'schedules', null, id);
    return authRequest(
      'DELETE',
      organizerWritePath('delete', expoId || expoOfSession.get(String(id)), id)
    );
  }
};
