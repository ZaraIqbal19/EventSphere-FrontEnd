import { boothApi } from './boothApi';

const savedFloor = { _id: 'floor-1', floorName: 'Ground Floor' };
const savedBooth = {
  _id: 'booth-1',
  floorId: 'floor-1',
  boothNumber: 'A01',
  size: '3m x 3m',
  price: 1200,
  notes: 'Corner booth',
  status: 'available'
};

const jsonResponse = (data, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => data
});

const requestPath = url => String(url).slice(String(url).indexOf('/organizer'));

beforeEach(() => {
  localStorage.setItem('eventsphere_token', 'test-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
});

afterEach(() => {
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
  jest.restoreAllMocks();
});

test('uses organizer booth routes, owner-checks floors, and normalizes booth data', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = requestPath(url);
    if (path === '/organizer/get-floor/floor-1') return jsonResponse({ Floor: savedFloor });
    if (path === '/organizer/get-all-booths') return jsonResponse({ Booths: [savedBooth] });
    if (path === '/organizer/get-booths/floor-1') return jsonResponse({ Booths: [savedBooth] });
    if (path === '/organizer/get-booth/floor-1/booth-1') return jsonResponse({ Booth: savedBooth });
    if (path === '/organizer/create-booth/floor-1') {
      return jsonResponse({ Booth: { ...savedBooth, _id: 'booth-2', boothNumber: 'A02' } });
    }
    if (path === '/organizer/update-booth/floor-1/booth-1') {
      return jsonResponse({ Booth: { ...savedBooth, notes: 'Updated' } });
    }
    if (path === '/organizer/delete-booth/floor-1/booth-1') return jsonResponse({ Message: 'Deleted' });
    if (path === '/organizer/allocate-booth/expo-1/booth-1') return jsonResponse({ Message: 'Allocated' });
    if (path === '/organizer/allocate-multiple-booths/expo-1/') return jsonResponse({ Message: 'Allocated' });
    throw new Error(`Unexpected request: ${path} (${options.method})`);
  });

  const listedBooth = (await boothApi.getAll()).data[0];
  expect(listedBooth).toMatchObject({
    id: 'booth-1',
    floorId: 'floor-1',
    number: 'A01',
    status: 'Available',
    notes: 'Corner booth'
  });
  expect(listedBooth).not.toHaveProperty('price');
  await boothApi.getForFloor('floor-1');
  await boothApi.getBoothFromFloor('floor-1', 'booth-1');
  await boothApi.createInFloor('floor-1', {
    number: ' a02 ',
    size: ' 3m x 3m ',
    price: 1400,
    notes: '  near entrance  ',
    status: 'Unavailable'
  });
  await boothApi.updateBooth('floor-1', 'booth-1', {
    number: 'A01',
    size: '3m x 3m',
    price: 1200,
    notes: ' Updated '
  });
  await boothApi.deleteBooth('floor-1', 'booth-1');
  await boothApi.allocate('expo-1', 'booth-1', 12500);
  await boothApi.allocateMultiple('expo-1', ['booth-1', 'booth-2'], [12500, 22500]);

  const calls = fetchMock.mock.calls.map(([url, options]) => ({
    path: requestPath(url),
    method: options.method,
    body: options.body && JSON.parse(options.body)
  }));
  expect(calls.map(({ method, path }) => [method, path])).toEqual([
    ['GET', '/organizer/get-all-booths'],
    ['GET', '/organizer/get-floor/floor-1'],
    ['GET', '/organizer/get-booths/floor-1'],
    ['GET', '/organizer/get-floor/floor-1'],
    ['GET', '/organizer/get-booth/floor-1/booth-1'],
    ['GET', '/organizer/get-floor/floor-1'],
    ['POST', '/organizer/create-booth/floor-1'],
    ['GET', '/organizer/get-floor/floor-1'],
    ['PUT', '/organizer/update-booth/floor-1/booth-1'],
    ['GET', '/organizer/get-floor/floor-1'],
    ['DELETE', '/organizer/delete-booth/floor-1/booth-1'],
    ['POST', '/organizer/allocate-booth/expo-1/booth-1'],
    ['POST', '/organizer/allocate-multiple-booths/expo-1/']
  ]);
  expect(calls[6].body).toEqual({
    boothNumber: 'A02',
    size: '3m x 3m',
    notes: 'near entrance'
  });
  expect(calls[8].body).toEqual({
    boothNumber: 'A01',
    size: '3m x 3m',
    notes: 'Updated'
  });
  expect(calls[11].body).toEqual({ price: 12500 });
  expect(calls[12].body).toEqual({
    boothIds: ['booth-1', 'booth-2'],
    prices: [12500, 22500]
  });
});

test('uses organizer allocated-booth list, detail, update, and delete routes', async () => {
  const allocation = {
    _id: 'allocation-1',
    expoId: 'expo-1',
    boothId: 'booth-1',
    floorId: 'floor-1',
    boothNumber: 'A01',
    price: 25000,
    status: 'Available',
    notes: 'Corner booth',
    allocatedAt: '2026-12-20T08:30:00.000Z',
    updatedAt: '2026-12-20T08:30:00.000Z',
    expoTitle: 'Tech Expo',
    floorName: 'Ground Floor',
    boothDetails: { _id: 'booth-1', boothNumber: 'A01', size: '3m x 3m' }
  };
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = requestPath(url);
    if (path === '/organizer/get-all-allocated-booths') {
      return jsonResponse({ AllocatedBooths: [allocation] });
    }
    if (path === '/organizer/get-allocated-booths/expo-1') {
      return jsonResponse({ AllocatedBooths: [allocation] });
    }
    if (path === '/organizer/get-allocated-booth/expo-1/booth-1') {
      return jsonResponse({
        Expo: { _id: 'expo-1', title: 'Tech Expo' },
        Allocation: allocation,
        Booth: { _id: 'booth-1', boothNumber: 'A01', size: '3m x 3m', floorId: 'floor-1' },
        Floor: { _id: 'floor-1', floorName: 'Ground Floor' }
      });
    }
    if (path === '/organizer/update-allocated-booth/expo-1/booth-1') {
      return jsonResponse({ Allocation: { ...allocation, notes: 'Updated note' } });
    }
    if (path === '/organizer/delete-allocated-booth/expo-1/booth-1') {
      return jsonResponse({ Message: 'Booth allocation removed successfully' });
    }
    throw new Error(`Unexpected request: ${path} (${options.method})`);
  });

  const listed = await boothApi.getAllocated();
  const expoAllocations = await boothApi.getAllocatedForExpo('expo-1');
  const details = await boothApi.getAllocatedBooth('expo-1', 'booth-1');
  await boothApi.updateAllocatedBooth('expo-1', 'booth-1', { notes: ' Updated note ' });
  await boothApi.deleteAllocatedBooth('expo-1', 'booth-1');

  expect(listed.data[0]).toMatchObject({
    id: 'allocation-1',
    expoId: 'expo-1',
    expoTitle: 'Tech Expo',
    boothId: 'booth-1',
    boothNumber: 'A01',
    boothSize: '3m x 3m',
    floorName: 'Ground Floor',
    price: 25000,
    status: 'Available'
  });
  expect(expoAllocations.data).toHaveLength(1);
  expect(details.data).toMatchObject({
    expoTitle: 'Tech Expo',
    boothNumber: 'A01',
    boothSize: '3m x 3m',
    floorName: 'Ground Floor'
  });
  expect(fetchMock.mock.calls.map(([url, options]) => [
    options.method,
    requestPath(url)
  ])).toEqual([
    ['GET', '/organizer/get-all-allocated-booths'],
    ['GET', '/organizer/get-allocated-booths/expo-1'],
    ['GET', '/organizer/get-allocated-booth/expo-1/booth-1'],
    ['PUT', '/organizer/update-allocated-booth/expo-1/booth-1'],
    ['DELETE', '/organizer/delete-allocated-booth/expo-1/booth-1']
  ]);
  expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ notes: 'Updated note' });
});

test('uses expo-scoped organizer booth routes and sends PKR price and exhibitor assignment', async () => {
  const booth = {
    _id: 'booth-1',
    boothNumber: 'A01',
    size: '3m x 3m',
    price: 25000,
    status: 'Available'
  };
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = requestPath(url);
    if (path === '/organizer/expos/expo-1/booths-list') return jsonResponse({ Booths: [booth] });
    if (path === '/organizer/expos/expo-1/update-booths/booth-1') {
      return jsonResponse({ Booth: { ...booth, price: 30000 } });
    }
    if (path === '/organizer/expos/expo-1/assign-booths/booth-1') return jsonResponse({ Message: 'Assigned' });
    if (path === '/organizer/expos/expo-1/delete-booths/booth-1') return jsonResponse({ Message: 'Deleted' });
    throw new Error(`Unexpected request: ${path} (${options.method})`);
  });

  const listed = await boothApi.getForExpo('expo-1');
  await boothApi.updateInExpo('expo-1', 'booth-1', { number: ' A01 ', size: ' 3m x 3m ', price: '30000' });
  await boothApi.assignInExpo('expo-1', 'booth-1', { exhibitorID: 'exhibitor-1' });
  await boothApi.deleteInExpo('expo-1', 'booth-1');

  expect(listed.data[0]).toMatchObject({ id: 'booth-1', number: 'A01', price: 25000, status: 'Available' });
  expect(fetchMock.mock.calls.map(([url, options]) => [options.method, requestPath(url)])).toEqual([
    ['GET', '/organizer/expos/expo-1/booths-list'],
    ['PUT', '/organizer/expos/expo-1/update-booths/booth-1'],
    ['PUT', '/organizer/expos/expo-1/assign-booths/booth-1'],
    ['DELETE', '/organizer/expos/expo-1/delete-booths/booth-1']
  ]);
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    boothNumber: 'A01',
    size: '3m x 3m',
    price: 30000
  });
  expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ exhibitorID: 'exhibitor-1' });
});

test('loads attendee expo booths from the attendee expo-booths endpoint', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({
    Booths: [{
      _id: 'booth-1',
      boothNumber: 'A01',
      size: '3m x 3m',
      price: 25000,
      status: 'assigned',
      exhibitorID: 'exhibitor-1'
    }]
  }));

  const result = await boothApi.getForExpo(' expo/1 ');

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/expo-booths/expo%2F1',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer test-token' }
    })
  );
  expect(result.data[0]).toMatchObject({
    id: 'booth-1',
    number: 'A01',
    size: '3m x 3m',
    price: 25000,
    status: 'Booked',
    exhibitorId: 'exhibitor-1'
  });
});

test('rejects a booth operation when the floor is not owned', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
    jsonResponse({ Message: 'Floor not found.' }, false, 404)
  );

  await expect(boothApi.createInFloor('other-floor', {
    number: 'A02',
    size: '3m x 3m',
    price: 1000
  })).rejects.toMatchObject({ message: 'Floor not found.', status: 404 });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(requestPath(fetchMock.mock.calls[0][0])).toBe('/organizer/get-floor/other-floor');
});

test('retains successful results when a bulk booth create partially fails', async () => {
  let createCount = 0;
  jest.spyOn(global, 'fetch').mockImplementation(async url => {
    const path = requestPath(url);
    if (path === '/organizer/get-floor/floor-1') return jsonResponse({ Floor: savedFloor });
    if (path === '/organizer/create-booth/floor-1') {
      createCount += 1;
      if (createCount === 2) return jsonResponse({ Message: 'Capacity reached.' }, false, 409);
      return jsonResponse({ Booth: { ...savedBooth, _id: 'booth-created' } });
    }
    throw new Error(`Unexpected request: ${path}`);
  });

  await expect(boothApi.createMultipleInFloor('floor-1', [
    { number: 'A02', size: '3m x 3m', price: 1200 },
    { number: 'A03', size: '3m x 3m', price: 1200 }
  ])).rejects.toMatchObject({
    message: 'Capacity reached.',
    createdBooths: [expect.objectContaining({ id: 'booth-created', status: 'Available' })]
  });
});
