import { feedbackApi } from './feedbackApi';

const jsonResponse = data => ({
  ok: true,
  status: 200,
  json: async () => data
});

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
});

test('loads and normalizes organizer feedback from the organizer endpoint', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({
    Feedback: [{
      _id: 'feedback-1',
      name: 'Amina',
      email: 'amina@example.com',
      message: 'Great event.',
      rating: 5,
      createdAt: '2027-01-10T10:00:00.000Z'
    }]
  }));

  const result = await feedbackApi.list();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/organizer/feedback',
    expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer organizer-token' } })
  );
  expect(result.data[0]).toMatchObject({
    id: 'feedback-1',
    type: 'Amina',
    message: 'Great event.',
    rating: 5
  });
});

test('loads attendee messages for the feedback and support history', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({
    Messages: [{
      _id: 'message-1',
      subject: 'EventSphere support',
      body: 'Please help with my registration.',
      status: 'Received',
      createdAt: '2026-12-25T10:00:00.000Z'
    }]
  }));

  const result = await feedbackApi.list();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/get-messages',
    expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer attendee-token' } })
  );
  expect(result.data[0]).toMatchObject({
    id: 'message-1',
    type: 'EventSphere support',
    message: 'Please help with my registration.',
    status: 'Received'
  });
});

test('submits attendee feedback using the deployed strict request contract', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
    jsonResponse({ Message: 'Feedback submitted successfully' })
  );

  const response = await feedbackApi.create({
    type: 'Suggestion',
    expoId: 'expo-1',
    rating: 4,
    message: 'The event was well organized.'
  });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/submit-feedback',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        expoId: 'expo-1',
        rating: 4,
        comment: 'The event was well organized.'
      })
    })
  );
  expect(response.data).toMatchObject({ type: 'Feedback', rating: 4, status: 'Feedback submitted successfully' });
});

test('sends support requests as attendee messages', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ MessageId: 'message-1' }));

  await feedbackApi.create({ type: 'Support', message: 'Please help with my registration.' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/send-message',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        subject: 'EventSphere support',
        body: 'Please help with my registration.'
      })
    })
  );
});

test('reports an invalid organizer feedback response', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ Feedback: {} }));

  await expect(feedbackApi.list()).rejects.toThrow(
    'The organizer feedback response did not contain a feedback list.'
  );
});
