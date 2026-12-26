import { authRequest } from './apiClient';

const isAttendee = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role === 'attendee';
const currentRole = () => JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role;

export const feedbackApi = {
  list: async () => {
    const role = currentRole();
    if (role === 'attendee') return { data: [] };
    if (role !== 'organizer') throw new Error('Feedback is not available for this account role.');

    const { data } = await authRequest('GET', '/organizer/feedback?limit=50');
    if (!Array.isArray(data?.Feedback)) {
      throw new Error('The organizer feedback response did not contain a feedback list.');
    }
    return {
      data: data.Feedback.map(item => ({
        id: item._id,
        type: item.role || 'User',
        message: item.message || '',
        rating: item.rating,
        status: 'Received',
        date: new Date(item.createdAt).toLocaleDateString()
      }))
    };
  },

  create: async feedback => {
    if (!isAttendee()) throw new Error('Feedback submission is available to attendee accounts only.');
    if (typeof feedback.message !== 'string' || feedback.message.trim().length < 3) {
      throw new Error('Enter at least 3 characters.');
    }
    if (feedback.type === 'Support') {
      const { data } = await authRequest('POST', '/attendee/send-message', {
        subject: 'EventSphere support',
        body: feedback.message.trim()
      });
      return { data: { id: data?.MessageId || `${Date.now()}`, type: 'Support', message: feedback.message.trim(), status: 'Sent' } };
    }
    if (!feedback.expoId || !String(feedback.expoId).trim()) throw new Error('Select a completed expo.');
    if (!Number.isInteger(feedback.rating) || feedback.rating < 1 || feedback.rating > 5) {
      throw new Error('Choose a rating from 1 to 5.');
    }
    const { data } = await authRequest('POST', '/attendee/submit-feedback', {
      expoId: String(feedback.expoId).trim(),
      rating: feedback.rating,
      comment: feedback.message.trim()
    });
    return {
      data: {
        id: data?.FeedbackId || `${Date.now()}`,
        type: 'Feedback',
        message: feedback.message.trim(),
        rating: feedback.rating,
        status: data?.Message || 'Submitted'
      }
    };
  }
};