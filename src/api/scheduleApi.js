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

const send = async (method, url, body) => {
  try {
    return await authRequest(method, url, body);
  } catch (error) {
    alert(error.message);
    throw error;
  }
};

export const scheduleApi = {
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