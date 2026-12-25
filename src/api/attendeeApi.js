import { authRequest } from './apiClient';
import { mockApi } from './mockApi';

const PROFILE_PICTURE_UPDATE_PATH = '/attendee/update-profile-picture';
const PROFILE_PICTURE_DELETE_PATH = '/attendee/delete-profile-picture';
const attendeeResourcePath = (resource, id) => {
  if (id == null || !String(id).trim()) throw new Error('A valid ID is required.');
  return `/attendee/${resource}/${encodeURIComponent(String(id).trim())}`;
};

async function updateProfilePicture(file) {
  const formData = new FormData();
  formData.append('profilePicture', file);
  const { data } = await authRequest('PUT', PROFILE_PICTURE_UPDATE_PATH, formData);
  const response = data?.data || data;
  const profilePicture = typeof response === 'string'
    ? response
    : response?.profilePicture
      || response?.ProfilePicture
      || response?.url
      || response?.Url
      || response?.user?.profilePicture
      || response?.User?.ProfilePicture;

  if (typeof profilePicture !== 'string' || !profilePicture) {
    throw new Error('The upload response did not include the profile picture URL.');
  }
  return { data: { profilePicture } };
}

export const attendeeApi = {
  list: () => mockApi.request('get', 'attendees'),
  getPending: async () => ({ data: (await mockApi.request('get', 'attendees')).data.filter(entry => entry.status === 'Pending') }),
  getActive: () => mockApi.request('get', 'attendees'),
  getById: id => mockApi.request('get', 'attendees', null, id),
  updateProfile: (id, data) => mockApi.request('put', 'attendees', data, id),
  patch: (id, data) => mockApi.request('patch', 'attendees', data, id),
  deleteProfile: id => mockApi.request('delete', 'attendees', null, id),
  suspend: (id, reason) => mockApi.request('patch', 'attendees', { status: 'Suspended', reason }, id),
  getSuspended: async () => ({ data: (await mockApi.request('get', 'attendees')).data.filter(entry => entry.status === 'Suspended') }),
  getSuspendedById: id => mockApi.request('get', 'attendees', null, id),
  reactivate: id => mockApi.request('patch', 'attendees', { status: 'Registered' }, id),
  getReactivated: async () => ({ data: (await mockApi.request('get', 'attendees')).data.filter(entry => entry.status === 'Registered') }),
  getReactivatedById: id => mockApi.request('get', 'attendees', null, id),
  getActiveAccountList: () => mockApi.request('get', 'attendees'),
  getDeactivatedAccountList: async () => ({ data: (await mockApi.request('get', 'attendees')).data.filter(entry => entry.status === 'Deactivated') }),
  getSummary: async () => ({ data: { total: (await mockApi.request('get', 'attendees')).data.length } }),
  uploadProfilePicture: updateProfilePicture,
  updateProfilePicture,
  deleteProfilePicture: () => authRequest('DELETE', PROFILE_PICTURE_DELETE_PATH),
  getActivitySummary: () => authRequest('GET', '/attendee/activity-summary'),
  getMyExpoRegistrations: () => authRequest('GET', '/attendee/my-expo-registrations'),
  getExpoExhibitors: expoId => authRequest('GET', attendeeResourcePath('expo-exhibitors', expoId)),
  getExhibitorProfile: exhibitorId => authRequest('GET', attendeeResourcePath('exhibitor-profile', exhibitorId)),
  getBoothDetails: boothId => authRequest('GET', attendeeResourcePath('booths', boothId))
};
