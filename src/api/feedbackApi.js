import { mockApi } from './mockApi';
import { authRequest } from './apiClient';

const isAttendee = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role === 'attendee';

export const feedbackApi = {
   list: async () => {
    const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role;
    if (role === 'attendee') return { data: [] };
    if (role !== 'organizer') return mockApi.request('get', 'feedback');

    const { data } = await authRequest('GET', '/organizer/feedback?limit=50');
    return {
      data: data.Feedback.map(item => ({
        id: item._id,
        type: item.name || item.email || 'User',
        message: item.message,
        status: item.role || 'Received',
        date: new Date(item.createdAt).toLocaleDateString()
      }))
    };
  },

  create: async data => {
    if (!isAttendee()) return mockApi.request('post', 'feedback', data);

    try {
      if (data.type === 'Support') {
        await authRequest('POST', '/attendee/support-requests', { subject: 'Support', message: data.message });
      } else {
        await authRequest('POST', '/attendee/feedback', { message: data.message });
      }
    } catch (error) {
      alert(error.message);
      throw error;
    }
    return { data: { ...data, id: Date.now() } };
  }
};