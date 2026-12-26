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
