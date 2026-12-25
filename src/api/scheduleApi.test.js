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

test('organizer schedule list and detail use expo-scoped organizer routes', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  const session = {
    _id: 'session-1',
    title: 'Opening keynote',
    topic: 'Keynote',
    speaker: { name: 'Jordan Lee' },
    location: 'Main stage',
    startTime: '2027-03-15T09:00:00.000Z',
    endTime: '2027-03-15T10:00:00.000Z'
  };
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce({ ok: true, json: async () => ({ Sessions: [session] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ Session: session }) });

  const list = await scheduleApi.listForExpo('expo-1');
  const detail = await scheduleApi.get('expo-1', 'session-1');

  expect(fetchMock.mock.calls[0][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/organizer/get-expo-sessions/expo-1'
  );
  expect(fetchMock.mock.calls[1][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/organizer/get-single-expo-session/expo-1/session-1'
  );
  expect(list.data[0]).toMatchObject({ id: 'session-1', expoId: 'expo-1', title: 'Opening keynote' });
  expect(detail.data).toMatchObject({ id: 'session-1', expoId: 'expo-1', title: 'Opening keynote' });
});

test('organizer creates, updates and deletes expo sessions at their documented routes', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'Success' })
  });
  const session = {
    expoId: 'expo-1',
    title: 'Opening keynote',
    type: 'Keynote',
    speaker: 'Jordan Lee',
    location: 'Main stage',
    date: '2027-03-15',
    time: '09:00',
    endTime: '10:00'
  };

  await scheduleApi.create(session);
  await scheduleApi.update('session-1', session);
  await scheduleApi.remove('session-1', 'expo-1');

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expo-session/expo-1', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/update-expo-session/expo-1/session-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/delete-expo-session/expo-1/session-1', 'DELETE']
  ]);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
    title: 'Opening keynote',
    topic: 'Keynote',
    speaker: { name: 'Jordan Lee' }
  });
});

test('organizer session mutations reject missing expo and session IDs before requesting', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  const fetchMock = jest.spyOn(global, 'fetch');

  await expect(scheduleApi.create({ title: 'Session' })).rejects.toThrow('A valid expo ID is required.');
  await expect(scheduleApi.update('', { expoId: 'expo-1' })).rejects.toThrow('A valid session ID is required.');
  await expect(scheduleApi.remove('unknown-session')).rejects.toThrow('A valid expo ID is required.');
  expect(fetchMock).not.toHaveBeenCalled();
});
