import { mockApi } from './mockApi';

function updateProfilePicture(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const profilePicture = String(reader.result);
        localStorage.setItem('eventsphere_profile_picture', profilePicture);
        resolve({ data: { profilePicture } });
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(reader.error || new Error('The profile picture could not be read.'));
    reader.readAsDataURL(file);
  });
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
  deleteProfilePicture: () => {
    localStorage.removeItem('eventsphere_profile_picture');
    return Promise.resolve({ data: { profilePicture: '' } });
  },
  getActivitySummary: async () => ({
    data: {
      registrations: (await mockApi.request('get', 'bookings')).data.length
    }
  })
};
