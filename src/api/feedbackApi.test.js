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
