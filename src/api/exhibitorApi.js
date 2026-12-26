import { authRequest } from './apiClient';
import { mockApi } from './mockApi';

const BASE = '/organizer';
const COMPANY_PROFILE_PATH = '/exhibitor/company-profile';
const toUiStatus = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

const getCompanyDetails = () => authRequest('GET', COMPANY_PROFILE_PATH);
const updateCompanyDetails = details => authRequest('PUT', '/exhibitor/company-profile-update', details);
const addCompanyDetails = details => authRequest('POST', '/exhibitor/company-details', details);
const uploadCompanyLogo = file => {
  if (typeof File === 'undefined' || !(file instanceof File)) throw new Error('Choose a company logo file.');
  const form = new FormData();
  form.append('logo', file);
  return authRequest('POST', '/exhibitor/add-company-logo', form);
};
const deleteCompanyLogo = () => authRequest('DELETE', '/exhibitor/delete-company-logo');

const getMyApplication = async () => {
  const { data } = await authRequest('GET', '/auth/auth-status');
  if (data?.Authenticated !== true || typeof data.Role !== 'string') {
    throw new Error('The authentication status response was invalid.');
  }
  return { data: { status: data.Role.toLowerCase() === 'exhibitor' ? 'Approved' : 'Pending' } };
};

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

const exhibitorItemId = value => {
  if (value == null || !String(value).trim()) throw new Error('A valid item ID is required.');
  return encodeURIComponent(String(value).trim());
};

const getProducts = async () => {
  const { data } = await authRequest('GET', '/exhibitor/get-products');
  if (!Array.isArray(data?.Products)) throw new Error('The products response did not contain a product list.');
  return { data: data.Products.map(product => ({ ...product, id: String(product._id) })) };
};

const getStaff = async () => {
  const { data } = await authRequest('GET', '/exhibitor/get-staff');
  if (!Array.isArray(data?.Staff)) throw new Error('The staff response did not contain a staff list.');
  return { data: data.Staff.map(member => ({ ...member, id: String(member._id) })) };
};

const review = (requestId, action) => {
  if (!requestId || !String(requestId).trim()) throw new Error('A valid exhibitor application ID is required.');
  return authRequest('PUT', `${BASE}/${action}-exhibitor/${encodeURIComponent(String(requestId).trim())}`);
};

const getRegisteredById = async requestId => {
  const app = (await getApplications()).data.find(item => item.id === requestId);
  if (!app) throw new Error('Exhibitor application not found');
  if (app.status !== 'Approved') return { data: app };
  const { data } = await authRequest('GET', `${BASE}/exhibitors`);
  if (!Array.isArray(data?.Exhibitors)) throw new Error('The organizer exhibitors response did not contain an exhibitor list.');
  const registered = data.Exhibitors.find(exhibitor => String(exhibitor._id) === String(app.userId));
  return {
    data: {
      ...app,
      ...(registered && {
        company: registered.companyName || app.company,
        contact: registered.name || app.contact,
        email: registered.email || app.email
      })
    }
  };
};

const byStatus = status => async () => ({
  data: (await getApplications()).data.filter(item => item.status === status)
});

export const exhibitorApi = {
  list: async () => {
    const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase();
    if (role !== 'organizer') return mockApi.request('get', 'exhibitors');
    const { data } = await authRequest('GET', `${BASE}/exhibitors`);
    if (!Array.isArray(data?.Exhibitors)) throw new Error('The organizer exhibitors response did not contain an exhibitor list.');
    return {
      data: data.Exhibitors.map(exhibitor => ({
        id: String(exhibitor._id),
        userId: String(exhibitor._id),
        company: exhibitor.companyName || 'Unnamed company',
        contact: exhibitor.name || 'Unknown',
        email: exhibitor.email || '',
        status: 'Approved'
      }))
    };
  },
  getMyApplication,
  getCompanyDetails,
  updateCompanyDetails,
  addCompanyDetails,
  uploadCompanyLogo,
  deleteCompanyLogo,
  getApplications,
  getProducts,
  addProduct: product => authRequest('POST', '/exhibitor/add-products', product),
  updateProduct: (id, product) => authRequest('PUT', `/exhibitor/update-products/${exhibitorItemId(id)}`, product),
  deleteProduct: id => authRequest('DELETE', `/exhibitor/delete-product/${exhibitorItemId(id)}`),
  getStaff,
  addStaff: member => authRequest('POST', '/exhibitor/add-staff', member),
  updateStaff: (id, member) => authRequest('PUT', `/exhibitor/update-staff/${exhibitorItemId(id)}`, member),
  deleteStaff: id => authRequest('DELETE', `/exhibitor/delete-staff/${exhibitorItemId(id)}`),
  approveApplication: requestId => review(requestId, 'approve'),
  rejectApplication: requestId => review(requestId, 'reject'),
  patch: (id, data) => {
    if (data?.status === 'Approved') return review(id, 'approve');
    if (data?.status === 'Rejected') return review(id, 'reject');
    throw new Error('Only pending exhibitor applications can be approved or rejected.');
  },
  getRegistered: async () => exhibitorApi.list(),
  getRegisteredById,
  getPendingRequests: byStatus('Pending'),
  getApprovedRequests: byStatus('Approved'),
  getRejectedRequests: byStatus('Rejected'),
  exhibitorToAttendee: userId => authRequest('PUT', `${BASE}/exhibitor-to-attendee/${exhibitorItemId(userId)}`),
  attendeeToExhibitor: (userId, data) => {
    if (!data?.companyName || !data.companyName.trim()) throw new Error('Company name is required.');
    return authRequest('PUT', `${BASE}/attendee-to-exhibitor/${exhibitorItemId(userId)}`, { companyName: data.companyName.trim() });
  },
  deleteExhibitor: userId => authRequest('DELETE', `${BASE}/delete-exhibitor/${exhibitorItemId(userId)}`),
  suspend: (userId, reason) => {
    if (!reason || !reason.trim()) throw new Error('A suspension reason is required.');
    return authRequest('PUT', `${BASE}/suspend-exhibitor/${exhibitorItemId(userId)}`, { reason: reason.trim() });
  },
  getSuspended: () => authRequest('GET', `${BASE}/suspended-exhibitors`),
  reactivate: userId => authRequest('PUT', `${BASE}/reactivate-exhibitor/${exhibitorItemId(userId)}`),
  getReactivated: () => authRequest('GET', `${BASE}/reactivated-exhibitors`)
};