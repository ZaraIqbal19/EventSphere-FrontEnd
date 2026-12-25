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
    id: expo._id || expo.id,
    status: toUiStatus[String(expo.status).toLowerCase()] || expo.status,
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
  [
    'ticketPrice',
    'ticketCapacity',
    'standardTicketPrice',
    'standardTicketCapacity',
    'vipTicketPrice',
    'vipTicketCapacity',
    'premiumTicketPrice',
    'premiumTicketCapacity',
    'currency',
    'ticketTypes'
  ].forEach(key => {
    if (form[key] !== undefined) body[key] = form[key];
  });
  if (form.date) body.startDate = toIso(form.date, form.startTime || '09:00');
  if (form.endDate) body.endDate = toIso(form.endDate, form.endTime || '18:00');
  return body;
};

const listManagedFrom = async endpoint => {
  const all = [];
  let total = 0;
  let page = 1;
  do {
    const { data: response } = await authRequest('GET', `${BASE}${endpoint}?page=${page}&limit=50`);
    const data = response?.data || response;
    const expos = Array.isArray(data) ? data : data?.Expos || data?.expos;
    if (!Array.isArray(expos)) throw new Error('The organizer expos response did not contain an expo list.');
    all.push(...expos);
    total = Number(data?.Total ?? data?.total ?? all.length);
    if (!expos.length || all.length >= total) break;
    page += 1;
  } while (Number.isFinite(total) && all.length < total);
  return { data: all.map(expo => toExpo(expo)) };
};

const listManaged = () => listManagedFrom('/expos');
const listDraft = () => listManagedFrom('/draft-expos');
const listPublishedManaged = () => listManagedFrom('/published-expos');

const getExpoFromResponse = response => {
  const data = response?.data || response;
  return data?.Expo || data?.expo || data;
};

const getManaged = async id => {
  const { data } = await authRequest('GET', `${BASE}/expos/${id}`);
  const response = data?.data || data;
  return { data: toExpo(getExpoFromResponse(response), { exhibitors: response.BoothsAssigned }) };
};

const createManaged = async form => {
  const { data } = await authRequest('POST', `${BASE}/create-expos`, toBody(form));
  return { data: toExpo(getExpoFromResponse(data)) };
};

const putExpo = async (id, body) => {
  const { data } = await authRequest('PUT', `${BASE}/update-expo/${id}`, body);
  const expo = getExpoFromResponse(data);
  return { data: expo?.startDate || expo?.endDate ? toExpo(expo) : expo };
};

const updateManaged = (id, form) => putExpo(id, {
  ...toBody(form),
  ...(toApiStatus[form.status] && { status: toApiStatus[form.status] })
});

const archiveManaged = async id => {
  const { data } = await authRequest('DELETE', `${BASE}/delete-expo/${id}`);
  const response = data?.data || data;
  return { data: { archived: response.Action !== 'deleted' } };
};

const publishManaged = id => authRequest('PUT', `${BASE}/publish-expo/${id}/`);

const isAttendee = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase() === 'attendee';

const fromAttendee = expo => {
  const id = expo?._id ?? expo?.id ?? expo?.expoId ?? expo?.ExpoId ?? expo?.ExpoID ?? expo?.expoID;
  if (id == null || !String(id).trim()) {
    throw new Error('The attendee expo response did not contain a valid expo ID.');
  }
  return toExpo(expo, { id: String(id).trim() });
};

const listAttendeeExpos = async endpoint => {
  const { data: response } = await authRequest('GET', endpoint);
  const data = response?.data || response;
  const expos = Array.isArray(data)
    ? data
    : data?.Expos || data?.expos || data?.UpcomingExpos || data?.upcomingExpos;
  if (!Array.isArray(expos)) {
    throw new Error('The attendee expos response did not contain an expo list.');
  }
  return { data: expos.map(fromAttendee) };
};

const listEvents = async () => {
  const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase();
  if (role === 'organizer') return listManaged();
  return listAttendeeExpos('/attendee/expos');
};

const listUpcomingEvents = () => listAttendeeExpos('/attendee/upcoming-expos');

const getEvent = async id => {
  if (!isAttendee()) return mockApi.request('get', 'expos', null, id);
  if (id == null || !String(id).trim()) throw new Error('A valid expo ID is required.');
  const { data } = await authRequest('GET', `/attendee/expos/${encodeURIComponent(id)}`);
  const response = data?.data || data;
  const expo = response?.Expo || response?.expo || response;
  return {
    data: {
      ...fromAttendee(expo),
      registered: response?.Registered ?? response?.registered
    }
  };
};


export const expoApi = {
  ...createService('expos'),
  list: listEvents,
  listUpcoming: listUpcomingEvents,
  get: getEvent, // public/exhibitor screens are still on mock data
  register: id => authRequest('POST', `/attendee/register-expo/${encodeURIComponent(id)}`),
  unregister: id => authRequest('DELETE', `/attendee/cancel-expo-registration/${encodeURIComponent(id)}`),
  listManaged,
  listDraft,
  listPublishedManaged,
  getManaged,
  createManaged,
  create: createManaged,
  publishManaged,
  updateManaged,
  archiveManaged
};