import { authRequest } from './apiClient';

const BASE = '/organizer';
// The backend does not store floor number or expo, so keep them in this browser.
const KEY = 'floorExtras';
const readExtras = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};
const saveExtras = (id, extras) => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readExtras(), [id]: extras })); } catch { /* storage unavailable */ }
};

const toFloor = floor => ({
  ...floor,
  number: 0,
  expoId: '',
  ...readExtras()[floor._id || floor.id],
  id: floor._id || floor.id,
  name: floor.floorName || floor.name,
  description: floor.description || '',
  maxBooths: floor.maxBooths ?? 30,
  boothCount: floor.boothCount ?? floor.currentlyAllocatedBoothCount ?? 0,
  createdBy: floor.createdBy ?? floor.organizerId ?? null,
  createdAt: floor.createdAt ?? null,
  updatedAt: floor.updatedAt ?? null
});

const get = async id => {
  const { data } = await authRequest('GET', `${BASE}/get-floor/${id}`);
  return { data: toFloor(data.Floor) };
};

const update = async (id, { name, description, maxBooths = 30, number, expoId }) => {
  await authRequest('PUT', `${BASE}/update-floor/${id}`, { floorName: name, description, maxBooths });
  saveExtras(id, { number, expoId });
  return get(id);
};

export const floorApi = {
  list: async () => {
    const { data } = await authRequest('GET', `${BASE}/get-floors`);
    return { data: data.Floors.map(toFloor) };
  },
  get,
  create: async ({ name, description }) => {
    const { data } = await authRequest('POST', `${BASE}/create-floor`, { floorName: name, description });
    return { data: toFloor(data.Floor) };
  },
  update,
  remove: id => authRequest('DELETE', `${BASE}/delete-floor/${id}`)
};