import { scheduleApi } from './scheduleApi';
import { expoApi } from './expoApi';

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

test('loads attendee expo sessions with registration and bookmark details', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({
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
  }));

  const response = await scheduleApi.listAttendeeExpoSessions('expo-1');

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/expo-sessions/expo-1',
    expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer attendee-token' } })
  );
  expect(response.data[0]).toMatchObject({
    id: 'session-1',
    expoId: 'expo-1',
    title: 'Opening keynote',
    speaker: 'Jordan Lee',
    registered: true,
    bookmarked: true,
    seatsLeft: 12
  });
});

test('loads and normalizes attendee session details by session ID', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({
    Session: {
      _id: 'session-1',
      expoId: 'expo-1',
      title: 'Opening keynote',
      topic: 'Keynote',
      speaker: { name: 'Jordan Lee' },
      location: 'Main stage',
      startTime: '2027-03-15T09:00:00.000Z',
      endTime: '2027-03-15T10:00:00.000Z',
      registered: true
    }
  }));

  const response = await scheduleApi.getSessionDetails('session/1');

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/attendee-sessions/session%2F1',
    expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer attendee-token' } })
  );
  expect(response.data).toMatchObject({
    id: 'session-1',
    expoId: 'expo-1',
    title: 'Opening keynote',
    speaker: 'Jordan Lee',
    registered: true
  });
});

test('uses authenticated attendee endpoints for bookmarks and session registration', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => jsonResponse(
    url.endsWith('/attendee/bookmarked-sessions')
      ? { Sessions: [{
        id: 'session-1',
        expoId: 'expo-1',
        title: 'Opening keynote',
        startTime: '2027-03-15T09:00:00.000Z',
        endTime: '2027-03-15T10:00:00.000Z'
      }] }
      : { Message: 'ok' }
  ));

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

test('lists sessions for all expos for attendee bookmarks', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  jest.spyOn(expoApi, 'list').mockResolvedValue({
    data: [{ id: 'expo-1' }, { id: 'expo-2' }]
  });
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => {
    const expoId = String(url).endsWith('/expo-1') ? 'expo-1' : 'expo-2';
    return jsonResponse({
      Sessions: [{
        id: `session-${expoId}`,
        title: `Session ${expoId}`,
        date: '2027-03-15',
        time: '09:00',
        endTime: '10:00'
      }]
    });
  });

  const response = await scheduleApi.list();

  expect(response.data.map(session => session.expoId)).toEqual(['expo-1', 'expo-2']);
  expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
    'https://event-sphere-backend-mauve.vercel.app/attendee/expo-sessions/expo-1',
    'https://event-sphere-backend-mauve.vercel.app/attendee/expo-sessions/expo-2'
  ]);
});

test('organizer can list, view, create, update and delete expo sessions', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  jest.spyOn(expoApi, 'listManaged').mockResolvedValue({ data: [{ id: 'expo-1' }] });
  const session = {
    _id: 'session-1',
    expoId: 'expo-1',
    title: 'Opening keynote',
    topic: 'Keynote',
    speaker: { name: 'Jordan Lee' },
    location: 'Main stage',
    startTime: '2027-03-15T09:00:00.000Z',
    endTime: '2027-03-15T10:00:00.000Z'
  };
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    if (String(url).endsWith('/organizer/get-expo-sessions/expo-1')) {
      return jsonResponse({ Sessions: [session] });
    }
    if (String(url).endsWith('/organizer/get-single-expo-session/expo-1/session-1')) {
      return jsonResponse({ Session: session });
    }
    return jsonResponse({ Message: 'Success' });
  });

  const list = await scheduleApi.list();
  const detail = await scheduleApi.get('expo-1', 'session-1');
  const form = {
    expoId: 'expo-1',
    title: 'Opening keynote',
    type: 'Keynote',
    speaker: 'Jordan Lee',
    location: 'Main stage',
    date: '2027-03-15',
    time: '09:00',
    endTime: '10:00'
  };
  await scheduleApi.create(form);
  await scheduleApi.update('session-1', form);
  await scheduleApi.remove('session-1');

  expect(list.data[0]).toMatchObject({ id: 'session-1', expoId: 'expo-1', title: 'Opening keynote' });
  expect(detail.data).toMatchObject({ id: 'session-1', expoId: 'expo-1', title: 'Opening keynote' });
  expect(fetchMock.mock.calls.map(([url, options]) => [String(url), options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/get-expo-sessions/expo-1', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/get-single-expo-session/expo-1/session-1', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expo-session/expo-1', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/update-expo-session/expo-1/session-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/delete-expo-session/expo-1/session-1', 'DELETE']
  ]);
  expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toMatchObject({
    title: 'Opening keynote',
    topic: 'Keynote',
    speaker: { name: 'Jordan Lee' }
  });
});

test('rejects organizer session mutations with missing IDs before requesting', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  const fetchMock = jest.spyOn(global, 'fetch');

  await expect(scheduleApi.create({ title: 'Session' })).rejects.toThrow('A valid expo ID is required.');
  await expect(scheduleApi.update('', { expoId: 'expo-1' })).rejects.toThrow('A valid session ID is required.');
  await expect(scheduleApi.remove('unknown-session')).rejects.toThrow('A valid expo ID is required.');
  expect(fetchMock).not.toHaveBeenCalled();
});
