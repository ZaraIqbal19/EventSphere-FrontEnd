import { scheduleApi } from './scheduleApi';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
});

test('loads and normalizes attendee expo sessions from the authenticated expo schedule endpoint', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      Sessions: [{
        _id: 'session-1',
        title: 'Opening keynote',
        topic: 'Keynote',
        speaker: { name: 'Jordan Lee' },
        location: 'Main stage',
        startTime: '2027-03-15T09:00:00.000Z',
        endTime: '2027-03-15T10:00:00.000Z'
      }]
    })
  });

  const response = await scheduleApi.listAttendeeExpoSessions('expo-1');

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/expo-sessions/expo-1',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer attendee-token' }
    })
  );
  expect(response.data).toEqual([{
    id: 'session-1',
    expoId: 'expo-1',
    title: 'Opening keynote',
    type: 'Keynote',
    speaker: 'Jordan Lee',
    location: 'Main stage',
    date: '2027-03-15',
    time: expect.any(String),
    endTime: expect.any(String)
  }]);
});
