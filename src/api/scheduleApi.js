import { mockApi } from './mockApi';
import { authRequest } from './apiClient';
import { expoApi } from './expoApi';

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

const toSessionDateTime = (value, date) => {
  if (!value) return '';
  return date && /^\d{1,2}:\d{2}(?::\d{2})?$/.test(String(value))
    ? `${date}T${value}`
    : value;
};

const listAttendeeExpoSessions = async expoId => {
  if (expoId == null || !String(expoId).trim()) throw new Error('A valid expo ID is required.');
  const { data: response } = await authRequest(
    'GET',
    `/attendee/expo-sessions/${encodeURIComponent(String(expoId).trim())}`
  );
  const data = response?.data || response;
  const sessions = Array.isArray(data)
    ? data
    : data?.Sessions || data?.sessions || data?.ExpoSessions || data?.expoSessions;
  if (!Array.isArray(sessions)) {
    throw new Error('The attendee expo sessions response did not contain a session list.');
  }

  return {
    data: sessions.map(session => {
      const date = session.date ?? session.Date;
      const startTime = toSessionDateTime(
        session.startTime ?? session.StartTime ?? session.time ?? session.Time,
        date
      );
      const endTime = toSessionDateTime(session.endTime ?? session.EndTime, date);
      const id = session._id ?? session.id ?? session.SessionId ?? session.SessionID;
      if (id == null || !String(id).trim()) throw new Error('An attendee session is missing its ID.');
      if (!startTime || !endTime || Number.isNaN(new Date(startTime).getTime()) || Number.isNaN(new Date(endTime).getTime())) {
        throw new Error('An attendee session has an invalid start or end time.');
      }
      const speaker = session.speaker ?? session.Speaker;
      return toUi({
        ...session,
        _id: String(id),
        expoId: session.expoId ?? session.ExpoId ?? session.ExpoID ?? expoId,
        title: session.title ?? session.Title,
        topic: session.topic ?? session.Topic ?? session.type ?? session.Type ?? 'Session',
        speaker: typeof speaker === 'string' ? { name: speaker } : speaker,
        location: session.location ?? session.Location ?? '',
        startTime,
        endTime
      });
    })
  };
};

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
};

export const scheduleApi = {
  listAttendeeExpoSessions,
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