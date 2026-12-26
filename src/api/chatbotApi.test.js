import { chatbotApi } from './chatbotApi';

const response = data => ({ ok: true, json: async () => data });

beforeEach(() => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
});

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
});

test('sends chatbot questions to the authenticated API and returns its answer', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    data: { answer: 'Your question was answered.' }
  }));

  await expect(chatbotApi.ask({ message: '  When is the event?  ' })).resolves.toEqual({
    answer: 'Your question was answered.',
    data: { data: { answer: 'Your question was answered.' } }
  });
  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/chatbot/send-message',
    expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer attendee-token' }),
      body: JSON.stringify({ message: 'When is the event?' })
    })
  );
});

test('connects chatbot action, conversation, and history endpoints', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({ Message: 'OK' }));

  await chatbotApi.confirmAction('action 1');
  await chatbotApi.cancelAction('action 2');
  await chatbotApi.getHistory();
  await chatbotApi.getConversation('conversation 1');
  await chatbotApi.deleteConversation('conversation 2');
  await chatbotApi.clearHistory();

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/chatbot/confirm-action/action%201', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/chatbot/cancel-action/action%202', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/chatbot/history', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/chatbot/conversation/conversation%201', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/chatbot/conversation/conversation%202', 'DELETE'],
    ['https://event-sphere-backend-mauve.vercel.app/chatbot/clear-history', 'DELETE']
  ]);
  fetchMock.mock.calls.forEach(([, options]) => {
    expect(options.headers.Authorization).toBe('Bearer attendee-token');
  });
});

test('rejects empty messages and missing action or conversation IDs', async () => {
  expect(() => chatbotApi.sendMessage('  ')).toThrow('Enter a message for the chatbot.');
  expect(() => chatbotApi.confirmAction(' ')).toThrow('A valid action ID is required.');
  expect(() => chatbotApi.cancelAction(null)).toThrow('A valid action ID is required.');
  expect(() => chatbotApi.getConversation('')).toThrow('A valid conversation ID is required.');
  expect(() => chatbotApi.deleteConversation(null)).toThrow('A valid conversation ID is required.');
});

test('reports an invalid chatbot answer instead of displaying an empty response', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(response({ status: 'ok' }));

  await expect(chatbotApi.ask({ message: 'Hello' }))
    .rejects.toThrow('The chatbot response did not contain an answer.');
});
