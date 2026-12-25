import { mockApi } from './mockApi';
import { authRequest } from './apiClient';
import { expoApi } from './expoApi';

const isOrganizer = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role === 'organizer';

const path = (expoId, id = '') => `/organizer/expos/${expoId}/sessions${id && `/${id}`}`;
const pad = n => String(n).padStart(2, '0');
const time = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const expoOfSession = {};

const toUi = s => {
  const start = new Date(s.startTime);
  expoOfSession[s._id] = s.expoId;
  return {
    id: s._id,
    expoId: s.expoId,
    title: s.title,
    type: s.topic,
    speaker: s.speaker?.name || '',
    location: s.location,
    date: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    time: time(start),
    endTime: time(new Date(s.endTime))
  };
};

const toBody = f => ({
  title: f.title,
  topic: f.type,
  speaker: { name: f.speaker },
  location: f.location,
  startTime: new Date(`${f.date}T${f.time}`).toISOString(),
  endTime: new Date(`${f.date}T${f.endTime}`).toISOString()
});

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

const send = async (method, url, body) => {
  try {
    return await authRequest(method, url, body);
  } catch (error) {
    alert(error.message);
    throw error;
  }
};

export const scheduleApi = {
  listAttendeeExpoSessions,
  list: async () => {
    if (!isOrganizer()) return mockApi.request('get', 'schedules');
    const { data: expos } = await expoApi.listManaged();
    const results = await Promise.all(expos.map(e => authRequest('GET', path(e.id))));
    return { data: results.flatMap(r => r.data.Sessions.map(toUi)) };
  },
  create: data => isOrganizer()
    ? send('POST', path(data.expoId), toBody(data))
    : mockApi.request('post', 'schedules', data),
  update: (id, data) => isOrganizer()
    ? send('PATCH', path(data.expoId, id), toBody(data))
    : mockApi.request('put', 'schedules', data, id),
  remove: id => isOrganizer()
    ? send('DELETE', path(expoOfSession[id], id))
    : mockApi.request('delete', 'schedules', null, id)
};