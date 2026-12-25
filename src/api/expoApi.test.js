import { expoApi } from './expoApi';

const expo = {
  _id: 'expo-1',
  title: 'Technology Expo',
  theme: 'Technology',
  location: 'Karachi',
  description: 'A technology event',
  startDate: '2027-03-15T09:00:00.000Z',
  endDate: '2027-03-15T18:00:00.000Z',
  status: 'draft'
};

const response = body => ({
  ok: true,
  json: async () => body
});

beforeEach(() => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
});

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
});

test('loads all, draft, and published expos from their organizer endpoints', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Page: 1,
    Limit: 50,
    Total: 1,
    Expos: [expo]
  }));

  await Promise.all([
    expoApi.listManaged(),
    expoApi.listDraft(),
    expoApi.listPublishedManaged()
  ]);

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method]).sort()).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/draft-expos?page=1&limit=50', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expos?page=1&limit=50', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/published-expos?page=1&limit=50', 'GET']
  ]);
});

test('normalizes organizer status casing before presenting expo status', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Page: 1,
    Limit: 50,
    Total: 1,
    Expos: [{ ...expo, status: 'PUBLISHED' }]
  }));

  const result = await expoApi.listManaged();

  expect(result.data[0].status).toBe('Published');
});

test('uses organizer detail, create, publish, update, and delete endpoints', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation((url, options) => {
    if (url.includes('/publish-expo/')) return Promise.resolve(response({ Message: 'Published' }));
    if (url.includes('/delete-expo/')) return Promise.resolve(response({ Action: 'deleted' }));
    if (url.includes('/update-expos/')) return Promise.resolve(response({ Message: 'Expo updated' }));
    return Promise.resolve(response({ Expo: expo, BoothsAssigned: 2 }));
  });

  await expoApi.getManaged('expo-1');
  await expoApi.createManaged({
    title: expo.title,
    theme: expo.theme,
    location: expo.location,
    description: expo.description,
    date: '2027-03-15',
    endDate: '2027-03-15'
  });
  await expoApi.publishManaged('expo-1');
  const update = await expoApi.updateManaged('expo-1', { title: 'Updated Expo', status: 'Planning' });
  const deletion = await expoApi.archiveManaged('expo-1');
  await expoApi.updateManaged('expo-1', { title: 'Completed Expo', status: 'Completed' });

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expos/expo-1', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/create-expos', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/publish-expo/expo-1/', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/update-expos/expo-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/delete-expo/expo-1', 'DELETE'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/update-expos/expo-1', 'PUT']
  ]);
  expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toMatchObject({
    title: 'Updated Expo',
    status: 'draft'
  });
  expect(update.data).toEqual({ Message: 'Expo updated' });
  expect(fetchMock.mock.calls[5][0]).toBe('https://event-sphere-backend-mauve.vercel.app/organizer/update-expos/expo-1');
  expect(JSON.parse(fetchMock.mock.calls[5][1].body)).toMatchObject({
    title: 'Completed Expo',
    status: 'completed'
  });
  expect(deletion.data.archived).toBe(false);
});
