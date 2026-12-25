import { authRequest } from './apiClient';
import { createService } from './serviceFactory';
import { mockApi } from './mockApi';

const BASE = '/organizer';
const COMPANY_DETAILS_PATH = '/exhibitor/company-details';
const service = createService('exhibitors');
const testRequest = (method, data, id) => mockApi.request(method, 'auth', data, id);
const toUiStatus = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

const getCompanyDetails = () => authRequest('GET', COMPANY_DETAILS_PATH);
const updateCompanyDetails = details => authRequest('PUT', COMPANY_DETAILS_PATH, details);

const toApplication = app => ({
  id: app._id,
  userId: app.userId,
  company: app.companyName || 'Unnamed company',
  contact: app.name || 'Unknown',
  email: app.email || '',
  category: 'General',
  status: toUiStatus[app.status] || app.status
});

const getApplications = async () => {
  const all = [];
  let total = 0;
  let page = 1;
  do {
    const { data } = await authRequest('GET', `${BASE}/exhibitor-applications?page=${page}&limit=50`);
    all.push(...data.Applications);
    total = data.Total;
    if (!data.Applications.length) break;
    page += 1;
  } while (all.length < total);
  return { data: all.map(toApplication) };
};

const review = (requestId, action) => authRequest('PATCH', `${BASE}/exhibitor-applications/${requestId}/${action}`);

// The screen passes an application id. Only approved users have an exhibitor profile.
const getRegisteredById = async requestId => {
  const app = (await getApplications()).data.find(item => item.id === requestId);
  if (!app) throw new Error('Exhibitor application not found');
  if (app.status !== 'Approved') return { data: app };
  const { data } = await authRequest('GET', `${BASE}/exhibitors/${app.userId}`);
  return { data: { ...app, booth: data.Booths.map(b => b.boothNumber).join(', ') } };
};

const byStatus = status => async () => ({
  data: (await getApplications()).data.filter(item => item.status === status)
});

export const exhibitorApi = {
  ...service,
  list: () => mockApi.request('get', 'exhibitors'),
  getMyApplication: () => testRequest('get-my-exhibitor-application'),
  getCompanyDetails,
  updateCompanyDetails,
  getApplications,
  approveApplication: requestId => review(requestId, 'approve'),
  rejectApplication: requestId => review(requestId, 'reject'),
  patch: (id, data) => (data?.status === 'Rejected' ? review(id, 'reject') : service.patch(id, data)),
  getRegistered: () => mockApi.request('get', 'exhibitors'),
  getRegisteredById,
  getPendingRequests: byStatus('Pending'),
  getApprovedRequests: byStatus('Approved'),
  getRejectedRequests: byStatus('Rejected'),
  // Not in the backend code yet, so these stay on mock data.
  exhibitorToAttendee: userId => mockApi.request('patch', 'exhibitors', { role: 'attendee' }, userId),
  attendeeToExhibitor: (userId, data) => mockApi.request('patch', 'exhibitors', { ...data, role: 'exhibitor' }, userId),
  deleteExhibitor: userId => mockApi.request('delete', 'exhibitors', null, userId),
  suspend: (userId, reason) => mockApi.request('patch', 'exhibitors', { status: 'Suspended', reason }, userId),
  getSuspended: async () => ({ data: (await testRequest('get-organizer-exhibitors')).data.filter(e => e.status === 'Suspended') }),
  reactivate: userId => mockApi.request('patch', 'exhibitors', { status: 'Approved' }, userId),
  getReactivated: async () => ({ data: (await testRequest('get-organizer-exhibitors')).data.filter(e => e.status === 'Approved') })
};