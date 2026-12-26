import { authRequest } from './apiClient';
import { floorApi } from './floorApi';
import { mockApi } from './mockApi';

const boothStore = 'floorBooths';
const expoBoothStore = 'booths';
const BASE = '/organizer';
const listStore = resource => mockApi.request('get', resource);
const patchStore = (resource, id, updates) => mockApi.request('patch', resource, updates, id);
const updateByBoothNumber = async (resource, boothId, updates) => {
  const booths = (await listStore(resource)).data;
  const booth = booths.find(entry => entry.id === boothId || entry.number === boothId || entry.name === boothId);
  if (!booth) throw Object.assign(new Error('Booth not found'), { status: 404 });
  return patchStore(resource, booth.id, updates);
};

const isOrganizerSession = () => {
  const role = JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase();
  return ['organizer', 'admin'].includes(role);
};

const isAttendeeSession = () =>
  JSON.parse(localStorage.getItem('eventsphere_user') || 'null')?.role?.toLowerCase() === 'attendee';

const toId = value => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value?.toHexString?.() || value?.$oid || value?._id || value?.id || '';
};

const toBooth = booth => {
  const status = String(booth.status || '').toLowerCase();
  const assigned = status === 'assigned' || Boolean(booth.exhibitorId || booth.companyName);
  const boothFields = { ...booth };
  delete boothFields.price;
  return {
    ...boothFields,
    id: toId(booth._id || booth.id),
    floorId: toId(booth.floorId),
    number: booth.boothNumber || booth.number || '',
    size: booth.size || '',
    notes: typeof booth.notes === 'string' ? booth.notes : '',
    exhibitor: booth.companyName || booth.exhibitor || '',
    status: assigned ? 'Booked' : 'Available'
  };
};

const toExpoBooth = booth => {
  const status = String(booth.status || booth.Status || '').toLowerCase();
  const exhibitorId = toId(booth.exhibitorID || booth.exhibitorId || booth.ExhibitorID || booth.ExhibitorId);
  const assigned = ['assigned', 'booked', 'reserved'].includes(status) || Boolean(exhibitorId || booth.companyName);
  return {
    ...booth,
    id: toId(booth._id || booth.id || booth.boothId || booth.boothID),
    number: booth.boothNumber || booth.number || booth.BoothNumber || '',
    size: booth.size || booth.Size || '',
    price: booth.price == null ? '' : Number(booth.price),
    exhibitorId,
    exhibitor: booth.companyName || booth.exhibitor || booth.ExhibitorName || '',
    status: assigned ? 'Booked' : status === 'unavailable' ? 'Unavailable' : 'Available'
  };
};

const expoBoothListFrom = response => {
  const data = response?.data || response;
  const booths = Array.isArray(data)
    ? data
    : data?.Booths || data?.ExpoBooths || data?.Data || data?.booths || data?.expoBooths;
  if (!Array.isArray(booths)) {
    throw new Error('The expo booths response did not contain a booth list.');
  }
  return booths.map(toExpoBooth);
};

const toExpoBoothUpdateBody = updates => {
  if (!updates || typeof updates !== 'object') {
    throw new Error('Enter at least one booth field to update.');
  }
  const body = {};
  const boothNumber = updates.boothNumber ?? updates.number;
  if (boothNumber !== undefined) {
    const normalized = String(boothNumber).trim().toUpperCase();
    if (!normalized) throw new Error('Booth number is required.');
    body.boothNumber = normalized;
  }
  if (updates.size !== undefined) {
    const normalized = String(updates.size).trim();
    if (!normalized) throw new Error('Booth size is required.');
    body.size = normalized;
  }
  if (updates.price !== undefined && updates.price !== '') {
    const amount = Number(updates.price);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error('Booth price must be a valid non-negative PKR amount.');
    }
    body.price = amount;
  }
  if (Object.keys(body).length === 0) throw new Error('At least one booth field is required.');
  return body;
};

const boothListFrom = response => {
  const data = response?.data || response;
  const booths = Array.isArray(data) ? data : data?.Booths || data?.booths;
  if (!Array.isArray(booths)) {
    throw new Error('The organizer booths response did not contain a booth list.');
  }
  return booths.map(toBooth);
};

const allocationFrom = (allocation, related = {}) => {
  const booth = related.booth || allocation.boothDetails || {};
  const expo = related.expo || {};
  const floor = related.floor || {};
  return {
    ...allocation,
    id: toId(allocation._id || allocation.id),
    expoId: toId(allocation.expoId || expo._id || expo.id),
    expoTitle: allocation.expoTitle || expo.title || '',
    boothId: toId(allocation.boothId || booth._id || booth.id),
    boothNumber: allocation.boothNumber || booth.boothNumber || booth.number || '',
    boothSize: booth.size || allocation.boothSize || '',
    floorId: toId(allocation.floorId || booth.floorId || floor._id || floor.id),
    floorName: allocation.floorName || floor.floorName || '',
    status: allocation.status || 'Available',
    notes: allocation.notes || ''
  };
};

const allocationListFrom = response => {
  const data = response?.data || response;
  const allocations = Array.isArray(data)
    ? data
    : data?.AllocatedBooths || data?.allocatedBooths || data?.allocations;
  if (!Array.isArray(allocations)) {
    throw new Error('The allocated booths response did not contain an allocation list.');
  }
  return allocations.map(allocation => allocationFrom(allocation));
};

const allocationDetailFrom = response => {
  const data = response?.data || response;
  const allocation = data?.Allocation || data?.allocation;
  if (!allocation) throw new Error('The allocated booth response did not contain its allocation.');
  return allocationFrom(allocation, {
    expo: data?.Expo || data?.expo,
    booth: data?.Booth || data?.booth,
    floor: data?.Floor || data?.floor
  });
};

const toAllocationUpdateBody = updates => {
  if (!updates || typeof updates !== 'object') {
    throw new Error('Enter allocation details to update.');
  }
  const body = {};
  if (updates.notes !== undefined) {
    if (typeof updates.notes !== 'string' || updates.notes.length > 500) {
      throw new Error('Allocation notes must be 500 characters or fewer.');
    }
    body.notes = updates.notes.trim();
  }
  if (updates.status !== undefined) {
    if (!['Available', 'Assigned'].includes(updates.status)) {
      throw new Error('Choose a valid allocation status.');
    }
    body.status = updates.status;
  }
  if (Object.keys(body).length === 0) {
    throw new Error('At least one allocation field is required.');
  }
  return body;
};

const assertOwnedFloor = async floorId => {
  if (!floorId) throw new Error('A floor must be selected.');
  const { data: floor } = await floorApi.get(floorId);
  if (!floor?.id) throw new Error('This floor is not available to the signed-in organizer.');
  return floor;
};

const toApiBooth = booth => {
  const boothNumber = String(booth.number ?? booth.boothNumber ?? '').trim().toUpperCase();
  const size = String(booth.size ?? '').trim();
  const notes = String(booth.notes ?? '').trim();
  if (!boothNumber) throw new Error('Booth number is required.');
  if (!size) throw new Error('Booth size is required.');
  return { boothNumber, size, notes };
};

const toAllocationPrice = price => {
  const amount = Number(price);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Booth allocation price must be a valid non-negative PKR amount.');
  }
  return amount;
};

const createOnServer = async (floorId, booth) => {
  const { data: response } = await authRequest(
    'POST',
    `${BASE}/create-booth/${encodeURIComponent(floorId)}`,
    toApiBooth(booth)
  );
  const created = response?.Booth || response?.booth;
  if (!created) throw new Error('The booth creation response did not contain the created booth.');
  return { data: { ...toBooth(created), floorId: toId(created.floorId) || toId(floorId) } };
};

const getBoothOnServer = async (floorId, boothId) => {
  const { data: response } = await authRequest(
    'GET',
    `${BASE}/get-booth/${encodeURIComponent(floorId)}/${encodeURIComponent(boothId)}`
  );
  const booth = response?.Booth || response?.booth;
  if (!booth) throw new Error('The booth details response did not contain a booth.');
  return { data: { ...toBooth(booth), floorId: toId(booth.floorId) || toId(floorId) } };
};

const updateOnServer = async (floorId, boothId, updates) => {
  const { data: response } = await authRequest(
    'PUT',
    `${BASE}/update-booth/${encodeURIComponent(floorId)}/${encodeURIComponent(boothId)}`,
    toApiBooth(updates)
  );
  const booth = response?.Booth || response?.booth;
  if (!booth) throw new Error('The booth update response did not contain the updated booth.');
  return { data: { ...toBooth(booth), floorId: toId(booth.floorId) || toId(floorId) } };
};

export const boothApi = {
  list: () => listStore(expoBoothStore),
  getAll: async () => {
    if (!isOrganizerSession()) return listStore(boothStore);
    const { data } = await authRequest('GET', `${BASE}/get-all-booths`);
    return { data: boothListFrom(data) };
  },
  getForFloor: async floorId => {
    if (!isOrganizerSession()) {
      return { data: (await listStore(boothStore)).data.filter(booth => booth.floorId === floorId) };
    }
    await assertOwnedFloor(floorId);
    const { data } = await authRequest('GET', `${BASE}/get-booths/${encodeURIComponent(floorId)}`);
    return { data: boothListFrom(data) };
  },
  getBoothFromFloor: async (floorId, boothId) => {
    if (isOrganizerSession()) {
      await assertOwnedFloor(floorId);
      return getBoothOnServer(floorId, boothId);
    }
    const booths = (await listStore(boothStore)).data;
    const booth = booths.find(entry => entry.id === boothId && entry.floorId === floorId);
    if (!booth) throw Object.assign(new Error('Booth not found'), { status: 404 });
    return { data: booth };
  },
  createInFloor: async (floorId, booth) => {
    if (!isOrganizerSession()) return mockApi.request('post', boothStore, { ...booth, floorId });
    await assertOwnedFloor(floorId);
    return createOnServer(floorId, booth);
  },
  createMultipleInFloor: async (floorId, booths) => {
    if (!isOrganizerSession()) {
      return mockApi.request('post-many', boothStore, booths.map(booth => ({ ...booth, floorId })));
    }
    await assertOwnedFloor(floorId);
    const created = [];
    for (const booth of booths) {
      try {
        const response = await createOnServer(floorId, booth);
        created.push(response.data);
      } catch (error) {
        if (created.length) error.createdBooths = created;
        throw error;
      }
    }
    return { data: created };
  },
  beginDemoBooking: (floorId, boothId) => mockApi.request(
    'begin',
    'boothPayments',
    { floorId, boothId }
  ),
  payDemoBooking: (bookingId, payment) => mockApi.request('pay', 'boothPayments', payment, bookingId),
  cancelDemoBooking: bookingId => mockApi.request('cancel', 'boothPayments', null, bookingId),
  refundDemoBooking: (bookingId, walletTransactionId) => mockApi.request(
    'refund',
    'boothPayments',
    { walletTransactionId },
    bookingId
  ),
  getDemoPaymentHistory: () => mockApi.request('get', 'boothPayments'),
  updateBooth: async (floorId, boothId, data) => {
    if (!isOrganizerSession()) return updateByBoothNumber(boothStore, boothId, { ...data, floorId });
    await assertOwnedFloor(floorId);
    return updateOnServer(floorId, boothId, data);
  },
  deleteBooth: async (floorId, boothId) => {
    if (!isOrganizerSession()) return mockApi.request('delete', boothStore, null, boothId);
    await assertOwnedFloor(floorId);
    return authRequest(
      'DELETE',
      `${BASE}/delete-booth/${encodeURIComponent(floorId)}/${encodeURIComponent(boothId)}`
    );
  },
  getForExpo: async expoId => {
    if (!expoId || !String(expoId).trim()) throw new Error('An expo must be selected.');
    const id = String(expoId).trim();
    if (isOrganizerSession()) {
      const { data } = await authRequest(
        'GET',
        `${BASE}/expos/${encodeURIComponent(id)}/booths-list`
      );
      return { data: expoBoothListFrom(data) };
    }
    if (isAttendeeSession()) {
      const { data } = await authRequest(
        'GET',
        `/attendee/expo-booths/${encodeURIComponent(id)}`
      );
      return { data: expoBoothListFrom(data) };
    }
    return {
      data: (await listStore(expoBoothStore)).data.filter(booth => booth.expoId === expoId)
    };
  },
  updateInExpo: async (expoId, boothId, data) => {
    if (!expoId || !boothId) throw new Error('An expo and booth must be selected.');
    if (!isOrganizerSession()) return updateByBoothNumber(boothStore, boothId, data);
    return authRequest(
      'PUT',
      `${BASE}/expos/${encodeURIComponent(expoId)}/update-booths/${encodeURIComponent(boothId)}`,
      toExpoBoothUpdateBody(data)
    );
  },
  deleteInExpo: async (expoId, boothId) => {
    if (!expoId || !boothId) throw new Error('An expo and booth must be selected.');
    if (isOrganizerSession()) {
      return authRequest(
        'DELETE',
        `${BASE}/expos/${encodeURIComponent(expoId)}/delete-booths/${encodeURIComponent(boothId)}`
      );
    }
    const booths = (await listStore(boothStore)).data;
    const booth = booths.find(entry => entry.id === boothId || entry.number === boothId || entry.name === boothId);
    if (!booth) throw Object.assign(new Error('Booth not found'), { status: 404 });
    return mockApi.request('delete', boothStore, null, booth.id);
  },
  assignInExpo: (expoId, boothId, data) => {
    if (!expoId || !boothId) throw new Error('An expo and booth must be selected.');
    const exhibitorID = data?.exhibitorID || data?.exhibitorId;
    if (typeof exhibitorID !== 'string' || !exhibitorID.trim()) {
      throw new Error('Select an exhibitor to assign this booth.');
    }
    if (!isOrganizerSession()) {
      return updateByBoothNumber(expoBoothStore, boothId, {
        exhibitorId: exhibitorID.trim(),
        status: 'Booked'
      });
    }
    return authRequest(
      'PUT',
      `${BASE}/expos/${encodeURIComponent(expoId)}/assign-booths/${encodeURIComponent(boothId)}`,
      { exhibitorID: exhibitorID.trim() }
    );
  },
  allocate: async (expoId, boothId, price) => {
    if (!expoId || !boothId) throw new Error('An expo and booth must be selected.');
    const amount = toAllocationPrice(price);
    if (!isOrganizerSession()) {
      return updateByBoothNumber(expoBoothStore, boothId, {
        status: 'Allocated',
        expoId,
        price: amount
      });
    }
    return authRequest(
      'POST',
      `${BASE}/allocate-booth/${encodeURIComponent(expoId)}/${encodeURIComponent(boothId)}`,
      { price: amount }
    );
  },
  allocateMultiple: async (expoId, boothIds, prices) => {
    if (!expoId) throw new Error('An expo must be selected.');
    if (!Array.isArray(boothIds) || boothIds.length === 0) {
      throw new Error('Select at least one booth to allocate.');
    }
    if (!Array.isArray(prices) || prices.length !== boothIds.length) {
      throw new Error('Enter a PKR price for every selected booth.');
    }
    const amounts = prices.map(toAllocationPrice);
    if (!isOrganizerSession()) {
      return {
        data: await Promise.all(boothIds.map((boothId, index) => (
          boothApi.allocate(expoId, boothId, amounts[index])
        )))
      };
    }
    return authRequest(
      'POST',
      `${BASE}/allocate-multiple-booths/${encodeURIComponent(expoId)}/`,
      { boothIds, prices: amounts }
    );
  },
  getAllocated: async () => {
    if (!isOrganizerSession()) {
      return { data: (await listStore(expoBoothStore)).data.filter(booth => booth.status === 'Allocated') };
    }
    const { data } = await authRequest('GET', `${BASE}/get-all-allocated-booths`);
    return { data: allocationListFrom(data) };
  },
  getAllocatedForExpo: async expoId => {
    if (!expoId) throw new Error('An expo must be selected.');
    if (!isOrganizerSession()) {
      return {
        data: (await listStore(expoBoothStore)).data
          .filter(booth => booth.expoId === expoId && booth.status === 'Allocated')
      };
    }
    const { data } = await authRequest(
      'GET',
      `${BASE}/get-allocated-booths/${encodeURIComponent(expoId)}`
    );
    return { data: allocationListFrom(data) };
  },
  getAllocatedBooth: async (expoId, boothId) => {
    if (!expoId || !boothId) throw new Error('An expo and booth must be selected.');
    if (isOrganizerSession()) {
      const { data } = await authRequest(
        'GET',
        `${BASE}/get-allocated-booth/${encodeURIComponent(expoId)}/${encodeURIComponent(boothId)}`
      );
      return { data: allocationDetailFrom(data) };
    }
    const booths = (await boothApi.getAllocatedForExpo(expoId)).data;
    const booth = booths.find(entry => entry.id === boothId);
    if (!booth) throw Object.assign(new Error('Allocated booth not found'), { status: 404 });
    return { data: booth };
  },
  updateAllocatedBooth: async (expoId, boothId, updates) => {
    if (!expoId || !boothId) throw new Error('An expo and booth must be selected.');
    const body = toAllocationUpdateBody(updates);
    if (isOrganizerSession()) {
      const { data } = await authRequest(
        'PUT',
        `${BASE}/update-allocated-booth/${encodeURIComponent(expoId)}/${encodeURIComponent(boothId)}`,
        body
      );
      return { data: allocationDetailFrom(data) };
    }
    return updateByBoothNumber(expoBoothStore, boothId, body);
  },
  deleteAllocatedBooth: async (expoId, boothId) => {
    if (!expoId || !boothId) throw new Error('An expo and booth must be selected.');
    if (isOrganizerSession()) {
      return authRequest(
        'DELETE',
        `${BASE}/delete-allocated-booth/${encodeURIComponent(expoId)}/${encodeURIComponent(boothId)}`
      );
    }
    const booths = (await listStore(expoBoothStore)).data;
    const booth = booths.find(entry => (
      (entry.id === boothId || entry.number === boothId || entry.name === boothId)
      && entry.expoId === expoId
    ));
    if (!booth) throw Object.assign(new Error('Booth not found'), { status: 404 });
    return mockApi.request('delete', expoBoothStore, null, booth.id);
  }
};
