import { authRequest } from './apiClient';

const itemPath = (resource, id, label) => {
  if (id == null || !String(id).trim()) throw new Error(`A valid ${label} is required.`);
  return `/chatbot/${resource}/${encodeURIComponent(String(id).trim())}`;
};

const getAnswer = data => {
  const candidates = [data, data?.data, data?.Data].filter(value => value && typeof value === 'object');
  const answer = [
    typeof data === 'string' ? data : null,
    ...candidates.flatMap(value => [
      value.answer,
      value.Answer,
      value.response,
      value.Response,
      value.message,
      value.Message
    ])
  ].find(value => typeof value === 'string' && value.trim());

  if (!answer) throw new Error('The chatbot response did not contain an answer.');
  return answer.trim();
};

const sendMessage = message => {
  if (typeof message !== 'string' || !message.trim()) {
    throw new Error('Enter a message for the chatbot.');
  }
  return authRequest('POST', '/chatbot/send-message', { message: message.trim() });
};

export const chatbotApi = {
  async ask({ message }) {
    const { data } = await sendMessage(message);
    return { answer: getAnswer(data), data };
  },
  sendMessage,
  confirmAction: actionId => authRequest(
    'POST',
    itemPath('confirm-action', actionId, 'action ID')
  ),
  cancelAction: actionId => authRequest(
    'POST',
    itemPath('cancel-action', actionId, 'action ID')
  ),
  getHistory: () => authRequest('GET', '/chatbot/history'),
  getConversation: id => authRequest('GET', itemPath('conversation', id, 'conversation ID')),
  deleteConversation: id => authRequest('DELETE', itemPath('conversation', id, 'conversation ID')),
  clearHistory: () => authRequest('DELETE', '/chatbot/clear-history')
};
