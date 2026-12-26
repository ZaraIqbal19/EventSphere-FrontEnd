import { organizerOperationsApi } from './organizerOperationsApi';

const jsonResponse = (data, ok = true) => ({
  ok,
  status: ok ? 200 : 400,
  json: async () => data
});

beforeEach(() => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
});

afterEach(() => {
  localStorage.removeItem('eventsphere_token');
  jest.restoreAllMocks();
});

test('loads and normalizes organizer inbox messages', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({
    Messages: [{
      _id: 'message-1',
      name: 'Amina',
      email: 'amina@example.com',
      subject: 'Expo details',
      message: 'Please share the schedule.',
      createdAt: '2027-01-10T10:00:00.000Z'
    }]
  }));

  const result = await organizerOperationsApi.getInbox();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/organizer/inbox',
    expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer organizer-token' } })
  );
  expect(result.data[0]).toMatchObject({
    id: 'message-1',
    sender: 'Amina',
    email: 'amina@example.com',
    subject: 'Expo details',
    message: 'Please share the schedule.'
  });
});

test('loads support requests and updates a request with a confirmed status', async () => {
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(jsonResponse({
      SupportRequests: [{ _id: 'support-1', name: 'Sara', subject: 'Ticket issue', status: 'Open' }]
    }))
    .mockResolvedValueOnce(jsonResponse({ Message: 'Status updated' }));

  const result = await organizerOperationsApi.getSupportRequests();
  await organizerOperationsApi.updateSupportRequestStatus('support-1', 'In Progress');

  expect(result.data[0]).toMatchObject({ id: 'support-1', name: 'Sara', status: 'Open' });
  expect(fetchMock.mock.calls[0][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/organizer/support-requests'
  );
  expect(fetchMock.mock.calls[1][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/organizer/support-request-status/support-1'
  );
  expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ status: 'In Progress' });
});

test('updates an attendee or exhibitor wallet using the new PKR balance', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ Message: 'Wallet updated' }));

  await organizerOperationsApi.updateWalletBalance('user-1', 1575.5);

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/organizer/update-wallet/user-1',
    expect.objectContaining({
      method: 'PUT',
      headers: { Authorization: 'Bearer organizer-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ walletBalance: 1575.5 })
    })
  );
});

test('rejects invalid support status and malformed inbox responses', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ Messages: 'not a list' }));

  await expect(organizerOperationsApi.updateSupportRequestStatus('support-1', 'Pending'))
    .rejects.toThrow('Choose a valid support request status.');
  await expect(organizerOperationsApi.getInbox())
    .rejects.toThrow('The organizer inbox response did not contain a message list.');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('rejects invalid wallet values before making a request', async () => {
  const fetchMock = jest.spyOn(global, 'fetch');

  await expect(organizerOperationsApi.updateWalletBalance('', 10)).rejects.toThrow('A valid user ID is required.');
  await expect(organizerOperationsApi.updateWalletBalance('user-1', -1))
    .rejects.toThrow('Wallet balance must be a valid non-negative amount in PKR.');
  expect(fetchMock).not.toHaveBeenCalled();
});
