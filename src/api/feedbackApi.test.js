<<<<<<< HEAD
jest.mock('./apiClient', () => ({ authRequest: jest.fn() }));

import { authRequest } from './apiClient';
import { feedbackApi } from './feedbackApi';

afterEach(() => {
  jest.clearAllMocks();
  localStorage.removeItem('eventsphere_user');
});

test('submits attendee feedback using the deployed strict request contract', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  authRequest.mockResolvedValue({ data: { Message: 'Feedback submitted successfully' } });

  const response = await feedbackApi.create({
    type: 'Suggestion',
    expoId: 'expo-1',
    rating: 4,
    message: 'The event was well organized.'
  });

  expect(authRequest).toHaveBeenCalledWith('POST', '/attendee/submit-feedback', {
    expoId: 'expo-1',
    rating: 4,
    comment: 'The event was well organized.'
  });
  expect(response.data).toMatchObject({ type: 'Feedback', rating: 4, status: 'Feedback submitted successfully' });
});

test('sends support requests as organizer messages instead of calling a missing route', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  authRequest.mockResolvedValue({ data: { MessageId: 'message-1' } });

  await feedbackApi.create({ type: 'Support', message: 'Please help with my registration.' });

  expect(authRequest).toHaveBeenCalledWith('POST', '/attendee/send-message', {
    subject: 'EventSphere support',
    body: 'Please help with my registration.'
  });
});
=======
import { feedbackApi } from './feedbackApi';

afterEach(() => {
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
  jest.restoreAllMocks();
});

test('loads and normalizes feedback for organizers from the organizer endpoint', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      Feedback: [{
        _id: 'feedback-1',
        name: 'Amina',
        email: 'amina@example.com',
        message: 'Great event.',
        createdAt: '2027-01-10T10:00:00.000Z'
      }]
    })
  });

  const result = await feedbackApi.list();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/organizer/feedback',
    expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer organizer-token' } })
  );
  expect(result.data[0]).toMatchObject({
    id: 'feedback-1',
    type: 'Amina',
    message: 'Great event.'
  });
});

test('reports an invalid organizer feedback response rather than hiding it', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Feedback: {} })
  });

  await expect(feedbackApi.list()).rejects.toThrow(
    'The organizer feedback response did not contain a feedback list.'
  );
});
>>>>>>> 1b6abf1340cdb93b999e8df0f0c91b2e84e108cb
