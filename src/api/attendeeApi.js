import { authRequest } from './apiClient';
import { mockApi } from './mockApi';

const PROFILE_PICTURE_UPDATE_PATH = '/attendee/update-profile-picture';
const PROFILE_PICTURE_DELETE_PATH = '/attendee/delete-profile-picture';
const attendeeResourcePath = (resource, id) => {
  if (id == null || !String(id).trim()) throw new Error('A valid ID is required.');
  return `/attendee/${resource}/${encodeURIComponent(String(id).trim())}`;
};

const toId = value => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  const id = value?.toHexString?.()
    || value?.$oid
    || value?._id
    || value?.id
    || value?.userId
    || value?.UserId;
  return id == null || id === value ? '' : toId(id);
};

const organizerId = value => toId(value);

const organizerAttendee = (attendee, statusOverride) => {
  const item = attendee?.Attendee || attendee?.attendee || attendee?.User || attendee?.user || attendee;
  return {
    ...item,
    id: organizerId(item._id || item.id || item.userId || item.UserId),
    name: item.name || item.fullName || item.Name || item.FullName || '',
    email: item.email || item.Email || '',
    phone: item.phone || item.phoneNumber || item.Phone || item.PhoneNumber || '',
    city: item.city || item.City || '',
    address: item.address || item.Address || '',
    bio: item.bio || item.Bio || '',
    walletBalance: item.walletBalance ?? item.WalletBalance ?? null,
    profilePicture: item.profilePicture || item.ProfilePicture || item.profileImage || item.ProfileImage || '',
    status: statusOverride || item.status || item.Status || item.accountStatus || item.AccountStatus || 'Unknown'
  };
};

const organizerList = async (path, statusOverride) => {
  const { data: response } = await authRequest('GET', `/organizer/${path}`);
  const data = response?.data || response;
  const attendees = Array.isArray(data)
    ? data
    : ['Data', 'Attendees', 'attendees', 'PendingAttendees', 'ActiveAttendees', 'SuspendedAttendees', 'ReactivatedAttendees', 'DeactivatedAttendees']
      .map(key => data?.[key])
      .find(Array.isArray);
  if (!Array.isArray(attendees)) {
    throw new Error('The organizer attendees response did not contain an attendee list.');
  }
  return { data: attendees.map(item => organizerAttendee(item, statusOverride)) };
};

const organizerAttendeePath = (resource, id) => {
  if (id == null || !String(id).trim()) throw new Error('A valid attendee ID is required.');
  return `/organizer/${resource}/${encodeURIComponent(String(id).trim())}`;
};

const getOrganizerAttendeeDetails = async (resource, id, statusOverride) => {
  const { data: response } = await authRequest('GET', organizerAttendeePath(resource, id));
  const data = response?.data || response;
  const result = data?.Attendee || data?.attendee || data?.Data || data?.data || data;
  const attendee = Array.isArray(result) ? result[0] : result;
  if (!attendee || typeof attendee !== 'object' || Array.isArray(attendee)) {
    throw new Error('The attendee details response was invalid.');
  }
  return { data: organizerAttendee(attendee, statusOverride) };
};

const toExpoExhibitor = entry => {
  const exhibitor = entry?.Exhibitor || entry?.exhibitor || entry?.User || entry?.user || entry;
  const id = toId(
    entry?.exhibitorId
    || entry?.exhibitorID
    || entry?.ExhibitorId
    || entry?.ExhibitorID
    || entry?.userId
    || entry?.UserId
    || exhibitor?.userId
    || exhibitor?.UserId
    || exhibitor?._id
    || exhibitor?.id
  );
  if (!id) throw new Error('An expo exhibitor record is missing its account ID.');
  const boothData = entry?.Booths || entry?.booths || [entry?.Booth || entry?.booth].filter(Boolean);
  const booths = (Array.isArray(boothData) ? boothData : [boothData]).map(booth => ({
    id: toId(booth?.boothId || booth?.BoothId || booth?.boothID || booth?.BoothID || booth?._id || booth?.id),
    number: String(booth?.boothNumber || booth?.BoothNumber || booth?.number || booth?.name || ''),
    floorName: String(booth?.floorName || booth?.FloorName || '')
  })).filter(booth => booth.id || booth.number);
  const company = String(
    entry?.companyName
    || entry?.CompanyName
    || exhibitor?.companyName
    || exhibitor?.CompanyName
    || exhibitor?.company
    || exhibitor?.name
    || exhibitor?.Name
    || 'Exhibitor'
  );
  return {
    ...exhibitor,
    ...entry,
    id,
    userId: id,
    company,
    name: String(exhibitor?.name || exhibitor?.Name || company),
    role: 'exhibitor',
    walletBalance: exhibitor?.walletBalance ?? exhibitor?.WalletBalance ?? entry?.walletBalance ?? entry?.WalletBalance,
    booths
  };
};

const getExpoExhibitors = async expoId => {
  const { data: response } = await authRequest('GET', attendeeResourcePath('expo-exhibitors', expoId));
  const data = response?.data || response;
  const exhibitors = Array.isArray(data)
    ? data
    : ['Exhibitors', 'Data', 'exhibitors', 'data']
      .map(key => data?.[key])
      .find(Array.isArray);
  if (!Array.isArray(exhibitors)) {
    throw new Error('The expo exhibitors response did not contain an exhibitor list.');
  }
  return { data: exhibitors.map(toExpoExhibitor) };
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
  getExpoExhibitors,
  getExhibitorProfile: exhibitorId => authRequest('GET', attendeeResourcePath('exhibitor-profile', exhibitorId)),
  getBoothDetails: boothId => authRequest('GET', attendeeResourcePath('booths', boothId)),
  getOrganizerPendingAttendees: () => organizerList('pending-attendees', 'Pending'),
  getOrganizerAttendees: () => organizerList('attendees', 'Active'),
  getOrganizerAttendee: id => getOrganizerAttendeeDetails('attendee-profile', id),
  updateOrganizerAttendee: (id, formData) => authRequest(
    'PUT',
    organizerAttendeePath('update-attendee', id),
    formData
  ),
  deleteOrganizerAttendee: id => authRequest(
    'DELETE',
    organizerAttendeePath('delete-attendee', id)
  ),
  suspendOrganizerAttendee: (id, reason) => {
    if (typeof reason !== 'string' || !reason.trim()) {
      throw new Error('A suspension reason is required.');
    }
    return authRequest(
      'PUT',
      organizerAttendeePath('suspend-attendee', id),
      { reason: reason.trim() }
    );
  },
  getOrganizerSuspendedAttendees: () => organizerList('suspended-attendees', 'Suspended'),
  getOrganizerSuspendedAttendee: id => getOrganizerAttendeeDetails('suspended-attendee-profile', id, 'Suspended'),
  reactivateOrganizerAttendee: id => authRequest(
    'PUT',
    organizerAttendeePath('reactivate-attendee', id)
  ),
  getOrganizerReactivatedAttendees: () => organizerList('reactivated-attendees', 'Reactivated'),
  getOrganizerReactivatedAttendee: id => getOrganizerAttendeeDetails('reactivated-attendee-profile', id, 'Reactivated'),
  getOrganizerActiveAccounts: () => organizerList('activate-attendee-account-list', 'Active'),
  getOrganizerDeactivatedAccounts: () => organizerList('deactivate-attendee-account-list', 'Deactivated'),
  getOrganizerAttendeeSummary: () => authRequest('GET', '/organizer/attendee-summary')
};
