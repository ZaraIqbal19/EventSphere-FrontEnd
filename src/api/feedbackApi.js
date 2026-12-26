import { authRequest } from './apiClient';

const isAttendee = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role === 'attendee';
const currentRole = () => JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role;

const getAttendeeMessages = async () => {
  const { data: response } = await authRequest('GET', '/attendee/get-messages');
  const payload = response?.data || response;
  const data = payload?.data || payload;
  const messages = Array.isArray(data)
    ? data
    : data?.Messages || data?.Data || data?.messages || data?.data;
  if (!Array.isArray(messages)) {
    throw new Error('The attendee messages response did not contain a message list.');
  }
  return {
    data: messages.map(item => {
      const id = item.messageId || item.MessageId || item._id || item.id;
      if (id == null || !String(id).trim()) {
        throw new Error('An attendee message is missing its ID.');
      }
      const createdAt = item.createdAt || item.CreatedAt || item.date || item.Date;
      return {
        ...item,
        id: String(id),
        type: item.subject || item.Subject || item.type || item.Type || 'Support',
        message: item.message || item.Message || item.body || item.Body || item.content || item.Content || '',
        status: item.status || item.Status || 'Received',
        date: createdAt ? new Date(createdAt).toLocaleDateString() : '—'
      };
    })
  };
};

export const feedbackApi = {
  list: async () => {
    const role = currentRole();
    if (role === 'attendee') return getAttendeeMessages();
    if (role !== 'organizer') throw new Error('Feedback is not available for this account role.');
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
        rating: item.rating ?? item.Rating,
        status: item.status || item.Status || 'Received',
        date: item.createdAt || item.CreatedAt
          ? new Date(item.createdAt || item.CreatedAt).toLocaleDateString()
          : '—'
      }))
    };
  },

  getMessages: getAttendeeMessages,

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