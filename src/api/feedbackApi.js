import { mockApi } from './mockApi';
import { authRequest } from './apiClient';

const isAttendee = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role === 'attendee';

export const feedbackApi = {
  list: async () => {
    const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role;
    if (role === 'attendee') return { data: [] };
    if (role !== 'organizer') return mockApi.request('get', 'feedback');

    const { data: response } = await authRequest('GET', '/organizer/feedback');
    const data = response?.data || response;
    const feedback = Array.isArray(data)
      ? data
      : data?.Feedback || data?.Data || data?.feedback || data?.data;
    if (!Array.isArray(feedback)) throw new Error('The organizer feedback response did not contain a feedback list.');
    return {
      data: feedback.map(item => ({
        ...item,
        id: item._id || item.id || '',
        type: item.name || item.Name || item.email || item.Email || 'User',
        message: item.message || item.Message || '',
        status: item.role || item.Role || item.status || item.Status || 'Received',
        date: item.createdAt || item.CreatedAt
          ? new Date(item.createdAt || item.CreatedAt).toLocaleDateString()
          : '—'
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