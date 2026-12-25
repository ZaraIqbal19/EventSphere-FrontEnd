import { floorApi } from './floorApi';

const savedFloor = {
  _id: 'floor-1',
  floorName: 'Ground Floor',
  description: 'Main hall',
  maxBooths: 24,
  boothCount: 3,
  createdBy: 'organizer-1',
  createdAt: '2026-12-20T08:30:00.000Z',
  updatedAt: '2026-12-21T09:45:00.000Z'
};

const jsonResponse = (data, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => data
});

beforeEach(() => {
  localStorage.setItem('eventsphere_token', 'test-token');
  localStorage.removeItem('floorExtras');
});

afterEach(() => {
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('floorExtras');
  jest.restoreAllMocks();
});

test('uses organizer floor CRUD routes and maps API floor fields', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = String(url).slice(String(url).indexOf('/organizer'));
    if (path === '/organizer/get-floors') return jsonResponse({ Floors: [savedFloor], Total: 1 });
    if (path === '/organizer/get-floor/floor-1') return jsonResponse({ Floor: savedFloor });
    if (path === '/organizer/create-floor') {
      return jsonResponse({ Floor: { ...savedFloor, _id: 'floor-2', floorName: 'Upper Floor' } });
    }
    if (path === '/organizer/update-floor/floor-1') return jsonResponse({ Message: 'Updated' });
    if (path === '/organizer/delete-floor/floor-1') return jsonResponse({ Message: 'Deleted' });
    throw new Error(`Unexpected request: ${path}`);
  });

  const list = await floorApi.list();
  expect(list.data[0]).toMatchObject({
    id: 'floor-1',
    name: 'Ground Floor',
    number: 0,
    expoId: '',
    maxBooths: 24,
    boothCount: 3,
    createdBy: 'organizer-1',
    createdAt: '2026-12-20T08:30:00.000Z',
    updatedAt: '2026-12-21T09:45:00.000Z'
  });
  await floorApi.get('floor-1');
  const created = await floorApi.create({ name: 'Upper Floor', description: 'Exhibitor area' });
  await floorApi.update('floor-1', {
    name: 'Ground Level',
    description: 'Updated',
    number: 0,
    expoId: 'expo-1',
    maxBooths: 20
  });
  await floorApi.remove('floor-1');

  expect(created.data).toMatchObject({ id: 'floor-2', name: 'Upper Floor', number: 0, expoId: '' });
  const calls = fetchMock.mock.calls.map(([url, options]) => ({
    path: String(url).slice(String(url).indexOf('/organizer')),
    method: options.method,
    body: options.body && JSON.parse(options.body)
  }));
  expect(calls.map(({ method, path }) => [method, path])).toEqual([
    ['GET', '/organizer/get-floors'],
    ['GET', '/organizer/get-floor/floor-1'],
    ['POST', '/organizer/create-floor'],
    ['PUT', '/organizer/update-floor/floor-1'],
    ['GET', '/organizer/get-floor/floor-1'],
    ['DELETE', '/organizer/delete-floor/floor-1']
  ]);
  expect(calls[2].body).toEqual({ floorName: 'Upper Floor', description: 'Exhibitor area' });
  expect(calls[3].body).toEqual({ floorName: 'Ground Level', description: 'Updated', maxBooths: 20 });
});

test('surfaces backend floor deletion errors', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(
    jsonResponse({ Message: 'Delete booths before deleting this floor.' }, false, 409)
  );

  await expect(floorApi.remove('floor-1')).rejects.toMatchObject({
    message: 'Delete booths before deleting this floor.',
    status: 409
  });
});
