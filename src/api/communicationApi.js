import { authRequest } from './apiClient';

const itemPath = (resource, id, label) => {
  if (id == null || !String(id).trim()) throw new Error(`A valid ${label} is required.`);
  return `/communication/${resource}/${encodeURIComponent(String(id).trim())}`;
};

export const communicationApi = {
  getConversations: () => authRequest('GET', '/communication/get-conversations'),
  getConversationMessages: userId => authRequest(
    'GET',
    itemPath('get-conversation-messages', userId, 'user ID')
  ),
  markMessageRead: messageId => authRequest(
    'PUT',
    itemPath('mark-message-read', messageId, 'message ID')
  ),
  getUnreadMessageCount: () => authRequest('GET', '/communication/get-unread-message-count'),
  requestAppointment: payload => authRequest('POST', '/communication/request-appointment', payload),
  getAppointments: () => authRequest('GET', '/communication/get-appointments'),
  respondAppointment: (appointmentId, payload) => authRequest(
    'PUT',
    itemPath('respond-appointment', appointmentId, 'appointment ID'),
    payload
  ),
  cancelAppointment: appointmentId => authRequest(
    'PUT',
    itemPath('cancel-appointment', appointmentId, 'appointment ID')
  )
};
