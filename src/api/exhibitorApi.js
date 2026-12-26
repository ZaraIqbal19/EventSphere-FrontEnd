import { authRequest } from './apiClient';
import { createService } from './serviceFactory';
import { mockApi } from './mockApi';

const BASE = '/organizer';
const COMPANY_DETAILS_PATH = '/exhibitor/company-details';
const service = createService('exhibitors');
const testRequest = (method, data, id) => mockApi.request(method, 'auth', data, id);
const toUiStatus = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };
const isOrganizerSession = () => {
  const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase();
  return ['organizer', 'admin'].includes(role);
};
const toId = value => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value?.toHexString?.() || value?.$oid || value?._id || value?.id || '';
};
const responseData = response => response?.data || response;
const listFrom = (response, fields, message) => {
  const data = responseData(response);
  const items = Array.isArray(data)
    ? data
    : fields.map(field => data?.[field]).find(Array.isArray);
  if (!Array.isArray(items)) throw new Error(message);
  return items;
};

const getCompanyDetails = () => authRequest('GET', COMPANY_DETAILS_PATH);
const updateCompanyDetails = details => authRequest('PUT', COMPANY_DETAILS_PATH, details);

const toApplication = app => {
  const status = String(app.status || '').toLowerCase();
  return {
    ...app,
    id: toId(app._id || app.id),
    userId: toId(app.userId),
    company: app.companyName || app.company || 'Unnamed company',
    contact: app.name || app.contact || 'Unknown',
    email: app.email || '',
    category: app.category || 'General',
    status: toUiStatus[status] || app.status || 'Pending'
  };
};

const toExhibitor = (exhibitor, statusOverride) => {
  const user = exhibitor?.Exhibitor || exhibitor?.User || exhibitor?.user || exhibitor;
  const suspended = Boolean(user.isSuspended);
  return {
    ...user,
    id: toId(user._id || user.id || user.userId),
    userId: toId(user._id || user.id || user.userId),
    company: user.companyName || user.company || 'Unnamed company',
    contact: user.name || user.contact || 'Unknown',
    email: user.email || '',
    category: user.category || 'General',
    walletBalance: user.walletBalance ?? user.WalletBalance ?? null,
    status: statusOverride || (suspended ? 'Suspended' : 'Active'),
    suspensionReason: user.suspensionReason || ''
  };
};

const getApplications = async () => {
  const all = [];
  let total = 0;
  let page = 1;
  do {
    const { data: response } = await authRequest(
      'GET',
      `${BASE}/exhibitor-applications?page=${page}&limit=50`
    );
    const data = responseData(response);
    const applications = data?.Applications || data?.applications;
    if (!Array.isArray(applications)) {
      throw new Error('The exhibitor applications response did not contain an application list.');
    }
    all.push(...applications);
    total = Number(data.Total ?? data.total ?? all.length);
    if (!applications.length || all.length >= total) break;
    page += 1;
  } while (all.length < total);
  return { data: all.map(toApplication) };
};

const getRequestList = endpoint => async () => {
  const { data } = await authRequest('GET', `${BASE}/${endpoint}`);
  return {
    data: listFrom(
      data,
      ['Data', 'Applications', 'data', 'applications'],
      'The exhibitor requests response did not contain a request list.'
    ).map(toApplication)
  };
};

const getRegistered = async () => {
  if (!isOrganizerSession()) return mockApi.request('get', 'exhibitors');
  const { data } = await authRequest('GET', `${BASE}/exhibitors`);
  return {
    data: listFrom(
      data,
      ['Exhibitors', 'Data', 'exhibitors', 'data'],
      'The exhibitors response did not contain an exhibitor list.'
    ).map(exhibitor => toExhibitor(exhibitor))
  };
};

const getRegisteredById = async userId => {
  if (!userId) throw new Error('A valid exhibitor user ID is required.');
  if (!isOrganizerSession()) {
    const app = (await getApplications()).data.find(item => item.userId === userId);
    if (!app) throw new Error('Exhibitor application not found.');
    return { data: app };
  }
  const { data } = await authRequest(
    'GET',
    `${BASE}/exhibitor-profile/${encodeURIComponent(userId)}`
  );
  const profile = responseData(data)?.Exhibitor
    || responseData(data)?.Data
    || responseData(data)?.Profile
    || responseData(data);
  if (!profile || typeof profile !== 'object') {
    throw new Error('The exhibitor profile response was invalid.');
  }
  return { data: toExhibitor(profile) };
};

const getAttendeesForPromotion = async () => {
  const { data } = await authRequest('GET', `${BASE}/attendees`);
  return {
    data: listFrom(data, ['Data', 'Attendees', 'data', 'attendees'], 'The attendees response did not contain an attendee list.')
      .map(attendee => ({
        ...attendee,
        id: toId(attendee._id || attendee.id),
        name: attendee.name || attendee.email || 'Attendee',
        email: attendee.email || ''
      }))
  };
};

const getSuspended = async () => {
  const { data } = await authRequest('GET', `${BASE}/suspended-exhibitors`);
  return {
    data: listFrom(data, ['Data', 'Exhibitors', 'data', 'exhibitors'], 'The suspended exhibitors response did not contain an exhibitor list.')
      .map(exhibitor => toExhibitor(exhibitor, 'Suspended'))
  };
};

const getReactivated = async () => {
  const { data } = await authRequest('GET', `${BASE}/reactivated-exhibitors`);
  return {
    data: listFrom(data, ['Data', 'Exhibitors', 'data', 'exhibitors'], 'The reactivated exhibitors response did not contain an exhibitor list.')
      .map(exhibitor => toExhibitor(exhibitor, 'Reactivated'))
  };
};

export const exhibitorApi = {
  ...service,
  list: () => mockApi.request('get', 'exhibitors'),
  getMyApplication: () => testRequest('get-my-exhibitor-application'),
  getCompanyDetails,
  updateCompanyDetails,
  getApplications,
  approveApplication: requestId => authRequest(
    'PUT',
    `${BASE}/approve-exhibitor/${encodeURIComponent(requestId)}`
  ),
  rejectApplication: requestId => authRequest(
    'PUT',
    `${BASE}/reject-exhibitor/${encodeURIComponent(requestId)}`
  ),
  patch: (id, data) => (data?.status === 'Rejected'
    ? exhibitorApi.rejectApplication(id)
    : service.patch(id, data)),
  getRegistered,
  getRegisteredById,
  getAttendeesForPromotion,
  getPendingRequests: getRequestList('pending-exhibitor-requests'),
  getApprovedRequests: getRequestList('approved-exhibitor-requests'),
  getRejectedRequests: getRequestList('rejected-exhibitor-requests'),
  exhibitorToAttendee: userId => authRequest(
    'PUT',
    `${BASE}/exhibitor-to-attendee/${encodeURIComponent(userId)}`
  ),
  attendeeToExhibitor: (userId, data) => {
    const companyName = String(data?.companyName || data?.company || '').trim();
    if (!companyName) throw new Error('Company name is required to promote an attendee.');
    return authRequest(
      'PUT',
      `${BASE}/attendee-to-exhibitor/${encodeURIComponent(userId)}`,
      { companyName }
    );
  },
  deleteExhibitor: userId => authRequest(
    'DELETE',
    `${BASE}/delete-exhibitor/${encodeURIComponent(userId)}`
  ),
  suspend: (userId, reason) => {
    if (typeof reason !== 'string' || !reason.trim()) {
      throw new Error('A suspension reason is required.');
    }
    return authRequest(
      'PUT',
      `${BASE}/suspend-exhibitor/${encodeURIComponent(userId)}`,
      { reason: reason.trim() }
    );
  },
  getSuspended,
  reactivate: userId => authRequest(
    'PUT',
    `${BASE}/reactivate-exhibitor/${encodeURIComponent(userId)}`
  ),
  getReactivated
};