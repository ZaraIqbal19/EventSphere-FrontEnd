import { communicationApi } from './communicationApi';

const response = data => ({ ok: true, json: async () => data });
const getPath = url => new URL(url).pathname;

beforeEach(() => {
  localStorage.setItem('eventsphere_token', 'communication-token');
});

afterEach(() => {
  localStorage.removeItem('eventsphere_token');
  jest.restoreAllMocks();
});

test('connects conversation, message-read, and unread-count endpoints', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({ Message: 'OK' }));

  await communicationApi.getConversations();
  await communicationApi.getConversationMessages('user 1');
  await communicationApi.markMessageRead('message 1');
  await communicationApi.getUnreadMessageCount();

  expect(fetchMock.mock.calls.map(([url, options]) => [getPath(url), options.method])).toEqual([
    ['/communication/get-conversations', 'GET'],
    ['/communication/get-conversation-messages/user%201', 'GET'],
    ['/communication/mark-message-read/message%201', 'PUT'],
    ['/communication/get-unread-message-count', 'GET']
  ]);
  expect(fetchMock.mock.calls.every(([, options]) => (
    options.headers.Authorization === 'Bearer communication-token'
  ))).toBe(true);
});

test('connects appointment request, list, response, and cancellation endpoints', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({ Message: 'OK' }));
  const request = { exhibitorId: 'exhibitor-1', date: '2026-12-30', message: 'Discuss booth setup' };
  const decision = { status: 'accepted' };

  await communicationApi.requestAppointment(request);
  await communicationApi.getAppointments();
  await communicationApi.respondAppointment('appointment 1', decision);
  await communicationApi.cancelAppointment('appointment 2');

  expect(fetchMock.mock.calls.map(([url, options]) => [getPath(url), options.method])).toEqual([
    ['/communication/request-appointment', 'POST'],
    ['/communication/get-appointments', 'GET'],
    ['/communication/respond-appointment/appointment%201', 'PUT'],
    ['/communication/cancel-appointment/appointment%202', 'PUT']
  ]);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(request);
  expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual(decision);
  expect(fetchMock.mock.calls.every(([, options]) => (
    options.headers.Authorization === 'Bearer communication-token'
  ))).toBe(true);
});

test('rejects missing user, message, and appointment IDs before making requests', async () => {
  const fetchMock = jest.spyOn(global, 'fetch');

  expect(() => communicationApi.getConversationMessages(' ')).toThrow('A valid user ID is required.');
  expect(() => communicationApi.markMessageRead(null)).toThrow('A valid message ID is required.');
  expect(() => communicationApi.respondAppointment('', {})).toThrow('A valid appointment ID is required.');
  expect(() => communicationApi.cancelAppointment(null)).toThrow('A valid appointment ID is required.');
  expect(fetchMock).not.toHaveBeenCalled();
});
