import { authRequest } from './apiClient';
import { createService } from './serviceFactory';
import { mockApi } from './mockApi';

const BASE = '/organizer';
const toUiStatus = { draft: 'Planning', published: 'Published', completed: 'Completed', cancelled: 'Cancelled' };
const toApiStatus = { Planning: 'draft', Published: 'published', Completed: 'completed', Cancelled: 'cancelled' };

const pad = n => String(n).padStart(2, '0');
const splitDate = iso => {
  const d = new Date(iso);
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`
  };
};
const toIso = (date, time) => new Date(`${date}T${time}`).toISOString();

const toExpo = (expo, extra = {}) => {
  const start = splitDate(expo.startDate);
  const end = splitDate(expo.endDate);
  return {
    ...expo,
    id: expo._id,
    status: toUiStatus[expo.status] || expo.status,
    date: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
    exhibitors: 0,
    attendees: 0,
    ...extra
  };
};

// The backend schema is strict: send only the fields it knows.
const toBody = form => {
  const body = {};
  ['title', 'theme', 'location', 'description'].forEach(key => {
    if (form[key] !== undefined) body[key] = form[key];
  });
  if (form.date) body.startDate = toIso(form.date, form.startTime || '09:00');
  if (form.endDate) body.endDate = toIso(form.endDate, form.endTime || '18:00');
  return body;
};

const listManaged = async () => {
  const all = [];
  let total = 0;
  let page = 1;
  do {
    const { data } = await authRequest('GET', `${BASE}/expos?page=${page}&limit=50`);
    all.push(...data.Expos);
    total = data.Total;
    if (!data.Expos.length) break;
    page += 1;
  } while (all.length < total);
  return { data: all.map(expo => toExpo(expo)) };
};

const getManaged = async id => {
  const { data } = await authRequest('GET', `${BASE}/expo/${id}`);
  return { data: toExpo(data.Expo, { exhibitors: data.BoothsAssigned }) };
};

const createManaged = async form => {
  const { data } = await authRequest('POST', `${BASE}/create-expos`, toBody(form));
  return { data: toExpo(data.Expo) };
};

const putExpo = async (id, body) => {
  const { data } = await authRequest('PUT', `${BASE}/update-expo/${id}`, body);
  return { data: toExpo(data.Expo) };
};

const updateManaged = (id, form) => putExpo(id, {
  ...toBody(form),
  ...(toApiStatus[form.status] && { status: toApiStatus[form.status] })
});

const archiveManaged = async id => {
  const { data } = await authRequest('DELETE', `${BASE}/delete-expo/${id}`);
  return { data: { archived: data.Action !== 'deleted' } };
};

const isAttendee = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role === 'attendee';

const fromAttendee = e => toExpo(e, { id: e.id });

const listEvents = async () => {
   if (JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role === 'organizer') return listManaged();
  const { data } = await authRequest('GET', '/attendee/expos?limit=50');
  return { data: data.Expos.map(fromAttendee) };
};

const getEvent = async id => {
  if (!isAttendee()) return mockApi.request('get', 'expos', null, id);
  const { data } = await authRequest('GET', `/attendee/expos/${id}`);
  return { data: { ...fromAttendee(data.Expo), registered: data.Registered } };
};


export const expoApi = {
  ...createService('expos'),
    list: listEvents,
  get: getEvent, // public/exhibitor screens are still on mock data
    register: id => authRequest('POST', `/attendee/expos/${id}/register`),
  unregister: id => authRequest('DELETE', `/attendee/expos/${id}/register`),
  listManaged,
  listDraft: async () => ({ data: (await listManaged()).data.filter(e => e.status !== 'Published') }),
  listPublishedManaged: async () => ({ data: (await listManaged()).data.filter(e => e.status === 'Published') }),
  getManaged,
  createManaged,
  create: createManaged,
  publishManaged: id => putExpo(id, { status: 'published' }),
  updateManaged,
  archiveManaged
};