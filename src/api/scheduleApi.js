import { authRequest } from './apiClient';
import { expoApi } from './expoApi';
import { mockApi } from './mockApi';

<<<<<<< HEAD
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
=======
const isOrganizer = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase() === 'organizer';

const organizerSessionPath = (expoId, sessionId) => {
  if (expoId == null || !String(expoId).trim()) throw new Error('A valid expo ID is required.');
  const base = String(expoId).trim();
  if (sessionId == null) return `/organizer/get-expo-sessions/${encodeURIComponent(base)}`;
  if (!String(sessionId).trim()) throw new Error('A valid session ID is required.');
  return `/organizer/get-single-expo-session/${encodeURIComponent(base)}/${encodeURIComponent(String(sessionId).trim())}`;
};
const organizerWritePath = (action, expoId, sessionId) => {
  if (expoId == null || !String(expoId).trim()) throw new Error('A valid expo ID is required.');
  const base = encodeURIComponent(String(expoId).trim());
  if (sessionId == null || !String(sessionId).trim()) {
    throw new Error('A valid session ID is required.');
  }
  const id = encodeURIComponent(String(sessionId).trim());
  if (action === 'update') return `/organizer/update-expo-session/${base}/${id}`;
  return `/organizer/delete-expo-session/${base}/${id}`;
};
const pad = n => String(n).padStart(2, '0');
const time = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const expoOfSession = new Map();

const toUi = s => {
  const id = s._id ?? s.id ?? s.sessionId ?? s.SessionId ?? s.SessionID;
  if (id == null || !String(id).trim()) throw new Error('An expo session is missing its ID.');
  const expoId = s.expoId ?? s.ExpoId ?? s.ExpoID ?? '';
  const start = new Date(s.startTime ?? s.StartTime ?? s.date ?? s.Date);
  const end = new Date(s.endTime ?? s.EndTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('An expo session has an invalid start or end time.');
  }
  expoOfSession.set(String(id), String(expoId));
  return {
    id: String(id),
    expoId: String(expoId),
    title: s.title || s.Title || '',
    type: s.topic || s.Topic || s.type || s.Type || 'Session',
    speaker: typeof s.speaker === 'string' ? s.speaker : s.speaker?.name || s.Speaker?.name || s.Speaker || '',
    location: s.location || s.Location || '',
    date: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    time: time(start),
    endTime: time(end)
  };
};

const toBody = form => {
  const startTime = new Date(`${form.date}T${form.time}`);
  const endTime = new Date(`${form.date}T${form.endTime}`);
  if (!form.title?.trim() || !form.type?.trim() || !form.speaker?.trim() || !form.location?.trim()) {
    throw new Error('Complete all required session fields.');
  }
  if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || endTime <= startTime) {
    throw new Error('Enter a valid session date and time range.');
  }
  return {
    title: form.title.trim(),
    topic: form.type.trim(),
    speaker: { name: form.speaker.trim() },
    location: form.location.trim(),
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString()
  };
};
>>>>>>> 1b6abf1340cdb93b999e8df0f0c91b2e84e108cb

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

<<<<<<< HEAD
const listAllAttendeeSessions = async () => {
  const { data: expos } = await expoApi.list();
  const lists = await Promise.all(expos.map(expo => listAttendeeExpoSessions(expo.id)));
  return { data: lists.flatMap(response => response.data) };
=======
const listForOrganizerExpo = async expoId => {
  const { data: response } = await authRequest('GET', organizerSessionPath(expoId));
  const data = response?.data || response;
  const sessions = Array.isArray(data)
    ? data
    : data?.Sessions || data?.ExpoSessions || data?.Data || data?.sessions || data?.expoSessions;
  if (!Array.isArray(sessions)) {
    throw new Error('The organizer expo sessions response did not contain a session list.');
  }
  return { data: sessions.map(session => toUi({ ...session, expoId: session.expoId || session.ExpoId || expoId })) };
>>>>>>> 1b6abf1340cdb93b999e8df0f0c91b2e84e108cb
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
<<<<<<< HEAD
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
=======
  listForExpo: listForOrganizerExpo,
  list: async () => {
    if (!isOrganizer()) return mockApi.request('get', 'schedules');
    const { data: expos } = await expoApi.listManaged();
    if (!Array.isArray(expos)) throw new Error('The organizer expo response did not contain an expo list.');
    const results = await Promise.all(expos.map(expo => listForOrganizerExpo(expo.id)));
    return { data: results.flatMap(result => result.data) };
  },
  get: async (expoId, sessionId) => {
    if (!isOrganizer()) return mockApi.request('get', 'schedules', null, sessionId);
    const { data: response } = await authRequest('GET', organizerSessionPath(expoId, sessionId));
    const data = response?.data || response;
    const session = data?.Session || data?.ExpoSession || data?.Data || data?.session || data;
    if (!session || typeof session !== 'object') throw new Error('The expo session details response was invalid.');
    return { data: toUi({ ...session, expoId: session.expoId || session.ExpoId || expoId }) };
  },
  create: async data => {
    if (!isOrganizer()) return mockApi.request('post', 'schedules', data);
    if (data?.expoId == null || !String(data.expoId).trim()) throw new Error('A valid expo ID is required.');
    return authRequest(
      'POST',
      `/organizer/expo-session/${encodeURIComponent(String(data.expoId).trim())}`,
      toBody(data)
    );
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
>>>>>>> 1b6abf1340cdb93b999e8df0f0c91b2e84e108cb
