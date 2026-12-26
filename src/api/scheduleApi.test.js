import { scheduleApi } from './scheduleApi';
import { expoApi } from './expoApi';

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
        expoId: 'expo-1',
        title: 'Opening keynote',
        topic: 'Keynote',
        speaker: { name: 'Jordan Lee' },
        location: 'Main stage',
        startTime: '2027-03-15T09:00:00.000Z',
        endTime: '2027-03-15T10:00:00.000Z',
        registered: true,
        bookmarked: true,
        seatsLeft: 12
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
    endTime: expect.any(String),
    registered: true,
    bookmarked: true,
    seatsLeft: 12,
    capacity: null
  }]);
});

<<<<<<< HEAD
test('uses authenticated attendee endpoints for bookmarks and session registration', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => ({
    ok: true,
    json: async () => url.endsWith('/attendee/bookmarked-sessions')
      ? { Sessions: [{
        id: 'session-1',
        expoId: 'expo-1',
        title: 'Opening keynote',
        startTime: '2027-03-15T09:00:00.000Z',
        endTime: '2027-03-15T10:00:00.000Z'
      }] }
      : { Message: 'ok' }
  }));

  await scheduleApi.bookmark('session-1');
  await scheduleApi.register('session-1');
  const bookmarks = await scheduleApi.getBookmarks();
  await scheduleApi.removeBookmark('session-1');

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/attendee/bookmark-sessions/session-1', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/attendee/register-session/session-1', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/attendee/bookmarked-sessions', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/attendee/remove-bookmark-session/session-1', 'DELETE']
  ]);
  expect(bookmarks.data).toEqual([expect.objectContaining({
    id: 'session-1',
    expoId: 'expo-1',
    title: 'Opening keynote'
  })]);
});

test('uses the deployed organizer session routes and methods', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  jest.spyOn(expoApi, 'listManaged').mockResolvedValue({ data: [{ id: 'expo-1' }] });
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async () => ({
    ok: true,
    json: async () => ({
      Sessions: [{
        _id: 'session-1',
        expoId: 'expo-1',
        title: 'Opening keynote',
        topic: 'Keynote',
        speaker: { name: 'Jordan Lee' },
        location: 'Main stage',
        startTime: '2027-03-15T09:00:00.000Z',
        endTime: '2027-03-15T10:00:00.000Z'
      }]
    })
  }));
=======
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
>>>>>>> 1b6abf1340cdb93b999e8df0f0c91b2e84e108cb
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

<<<<<<< HEAD
  await scheduleApi.list();
  await scheduleApi.create(session);
  await scheduleApi.update('session-1', session);
  await scheduleApi.remove('session-1');

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/get-expo-sessions/expo-1', 'GET'],
=======
  await scheduleApi.create(session);
  await scheduleApi.update('session-1', session);
  await scheduleApi.remove('session-1', 'expo-1');

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
>>>>>>> 1b6abf1340cdb93b999e8df0f0c91b2e84e108cb
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expo-session/expo-1', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/update-expo-session/expo-1/session-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/delete-expo-session/expo-1/session-1', 'DELETE']
  ]);
<<<<<<< HEAD
=======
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
>>>>>>> 1b6abf1340cdb93b999e8df0f0c91b2e84e108cb
});
