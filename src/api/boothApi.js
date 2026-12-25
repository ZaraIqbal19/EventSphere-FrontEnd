import { mockApi } from './mockApi';

const boothStore = 'floorBooths';
const expoBoothStore = 'booths';
const listStore = resource => mockApi.request('get', resource);
const patchStore = (resource, id, updates) => mockApi.request('patch', resource, updates, id);
const updateByBoothNumber = async (resource, boothId, updates) => {
  const booths = (await listStore(resource)).data;
  const booth = booths.find(entry => entry.id === boothId || entry.number === boothId || entry.name === boothId);
  if (!booth) throw Object.assign(new Error('Booth not found'), { status: 404 });
  return patchStore(resource, booth.id, updates);
};

export const boothApi = {
  list: () => listStore(expoBoothStore),
  getAll: () => listStore(boothStore),
  getForFloor: async floorId => ({
    data: (await listStore(boothStore)).data.filter(booth => booth.floorId === floorId)
  }),
  getBoothFromFloor: async (floorId, boothId) => {
    const booths = (await listStore(boothStore)).data;
    const booth = booths.find(entry => entry.id === boothId && entry.floorId === floorId);
    if (!booth) throw Object.assign(new Error('Booth not found'), { status: 404 });
    return { data: booth };
  },
  createInFloor: (floorId, data) => mockApi.request('post', boothStore, { ...data, floorId }),
  createMultipleInFloor: (floorId, booths) => mockApi.request(
    'post-many',
    boothStore,
    booths.map(booth => ({ ...booth, floorId }))
  ),
  beginDemoBooking: (floorId, boothId) => mockApi.request(
    'begin',
    'boothPayments',
    { floorId, boothId }
  ),
  payDemoBooking: (bookingId, payment) => mockApi.request('pay', 'boothPayments', payment, bookingId),
  cancelDemoBooking: bookingId => mockApi.request('cancel', 'boothPayments', null, bookingId),
  getDemoPaymentHistory: () => mockApi.request('get', 'boothPayments'),
  updateBooth: (floorId, boothId, data) => updateByBoothNumber(boothStore, boothId, { ...data, floorId }),
  deleteBooth: (_floorId, boothId) => mockApi.request('delete', boothStore, null, boothId),
  getForExpo: async expoId => ({
    data: (await listStore(expoBoothStore)).data.filter(booth => booth.expoId === expoId)
  }),
  updateInExpo: (_expoId, boothId, data) => updateByBoothNumber(boothStore, boothId, data),
  deleteInExpo: async (_expoId, boothId) => {
    const booths = (await listStore(boothStore)).data;
    const booth = booths.find(entry => entry.id === boothId || entry.number === boothId || entry.name === boothId);
    if (!booth) throw Object.assign(new Error('Booth not found'), { status: 404 });
    return mockApi.request('delete', boothStore, null, booth.id);
  },
  assignInExpo: (_expoId, boothId, data) => updateByBoothNumber(boothStore, boothId, { ...data, status: 'Booked' }),
  allocate: (_expoId, boothId) => updateByBoothNumber(expoBoothStore, boothId, { status: 'Allocated' }),
  allocateMultiple: async (expoId, boothIds) => ({
    data: await Promise.all(boothIds.map(boothId => boothApi.allocate(expoId, boothId)))
  }),
  getAllocated: async () => ({
    data: (await listStore(expoBoothStore)).data.filter(booth => booth.status === 'Allocated')
  }),
  getAllocatedForExpo: async expoId => ({
    data: (await listStore(expoBoothStore)).data.filter(booth => booth.expoId === expoId && booth.status === 'Allocated')
  }),
  getAllocatedBooth: async (expoId, boothId) => {
    const booths = (await boothApi.getAllocatedForExpo(expoId)).data;
    const booth = booths.find(entry => entry.id === boothId);
    if (!booth) throw Object.assign(new Error('Allocated booth not found'), { status: 404 });
    return { data: booth };
  },
  updateAllocatedBooth: (_expoId, boothId, data) => updateByBoothNumber(expoBoothStore, boothId, data),
  deleteAllocatedBooth: async (_expoId, boothId) => {
    const booths = (await listStore(expoBoothStore)).data;
    const booth = booths.find(entry => entry.id === boothId || entry.number === boothId || entry.name === boothId);
    if (!booth) throw Object.assign(new Error('Booth not found'), { status: 404 });
    return mockApi.request('delete', expoBoothStore, null, booth.id);
  }
};
