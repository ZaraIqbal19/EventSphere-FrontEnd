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
  localStorage.removeItem('eventsphere_user');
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
    if (url.includes('/update-expo/')) return Promise.resolve(response({ Message: 'Expo updated' }));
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
    ['https://event-sphere-backend-mauve.vercel.app/organizer/update-expo/expo-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/delete-expo/expo-1', 'DELETE'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/update-expo/expo-1', 'PUT']
  ]);
  expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toMatchObject({
    title: 'Updated Expo',
    status: 'draft'
  });
  expect(update.data).toEqual({ Message: 'Expo updated' });
  expect(fetchMock.mock.calls[5][0]).toBe('https://event-sphere-backend-mauve.vercel.app/organizer/update-expo/expo-1');
  expect(JSON.parse(fetchMock.mock.calls[5][1].body)).toMatchObject({
    title: 'Completed Expo',
    status: 'completed'
  });
  expect(deletion.data.archived).toBe(false);
});

test('saves organizer-configured PKR ticket prices and capacities to the API', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({ Expo: expo }));
  const ticketTypes = [
    { id: 'general-admission', name: 'General', price: 1000, capacity: 5000, available: true },
    { id: 'standard', name: 'Standard', price: 2000, capacity: 2500, available: true },
    { id: 'vip', name: 'VIP', price: 5000, capacity: 500, available: true },
    { id: 'premium', name: 'Premium', price: 8000, capacity: 250, available: true }
  ];

  await expoApi.createManaged({
    title: expo.title,
    theme: expo.theme,
    location: expo.location,
    description: expo.description,
    date: '2027-03-15',
    endDate: '2027-03-15',
    ticketPrice: 1000,
    ticketCapacity: 5000,
    standardTicketPrice: 2000,
    standardTicketCapacity: 2500,
    vipTicketPrice: 5000,
    vipTicketCapacity: 500,
    premiumTicketPrice: 8000,
    premiumTicketCapacity: 250,
    ticketTypes,
    currency: 'PKR'
  });

  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body).toMatchObject({
    currency: 'PKR',
    ticketPrice: 1000,
    standardTicketPrice: 2000,
    vipTicketPrice: 5000,
    premiumTicketPrice: 8000,
    ticketTypes
  });
});

test('uploads expo images and ticket fields as multipart form data', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  const imageFile = new File(['banner'], 'expo-banner.png', { type: 'image/png' });
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Expo: { ...expo, _id: 'created-expo', status: 'draft', image: { url: 'https://cdn.example.com/expo.png' } }
  }));

  const result = await expoApi.createManaged({
    title: expo.title,
    theme: expo.theme,
    location: expo.location,
    description: expo.description,
    date: '2027-03-15',
    endDate: '2027-03-15',
    ticketPrice: 1000,
    ticketCapacity: 5000,
    ticketTypes: [{ id: 'general-admission', name: 'General', price: 1000, capacity: 5000 }],
    imageFile
  });

  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe('https://event-sphere-backend-mauve.vercel.app/organizer/create-expos');
  expect(options.body).toBeInstanceOf(FormData);
  expect(options.body.get('image')).toBe(imageFile);
  expect(JSON.parse(options.body.get('ticketTypes'))).toEqual([
    { id: 'general-admission', name: 'General', price: 1000, capacity: 5000 }
  ]);
  expect(options.headers).not.toHaveProperty('Content-Type');
  expect(result.data).toMatchObject({
    id: 'created-expo',
    imageUrl: 'https://cdn.example.com/expo.png'
  });

  await expoApi.updateManaged('expo-1', { title: 'Updated expo', status: 'Completed', imageFile });
  const updateOptions = fetchMock.mock.calls[1][1];
  expect(fetchMock.mock.calls[1][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/organizer/update-expo/expo-1'
  );
  expect(updateOptions.body).toBeInstanceOf(FormData);
  expect(updateOptions.body.get('image')).toBe(imageFile);
  expect(updateOptions.body.get('status')).toBe('completed');
  expect(updateOptions.headers).not.toHaveProperty('Content-Type');
});

test('loads attendee expos from the attendee list endpoint', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Expos: [{ ...expo, status: 'published' }]
  }));

  const result = await expoApi.list();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/expos',
    expect.objectContaining({ method: 'GET' })
  );
  expect(result.data[0]).toMatchObject({
    id: 'expo-1',
    title: 'Technology Expo',
    status: 'Published',
    date: '2027-03-15'
  });
});

test('loads public expos for signed-out visitors without sending an auth token', async () => {
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Expos: [{ ...expo, status: 'published', imageUrl: 'https://cdn.example.com/expo.jpg' }]
  }));

  const result = await expoApi.list();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/public/expos',
    expect.objectContaining({ method: 'GET', headers: {} })
  );
  expect(result.data[0]).toMatchObject({
    id: 'expo-1',
    title: 'Technology Expo',
    status: 'Published',
    date: '2027-03-15',
    imageUrl: 'https://cdn.example.com/expo.jpg'
  });
});

test('loads upcoming attendee expos from their dedicated endpoint', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    UpcomingExpos: [{ ...expo, status: 'published' }]
  }));

  const result = await expoApi.listUpcoming();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/upcoming-expos',
    expect.objectContaining({ method: 'GET' })
  );
  expect(result.data[0]).toMatchObject({
    id: 'expo-1',
    title: 'Technology Expo',
    status: 'Published'
  });
});

test('loads attendee expo details from the expo-id endpoint', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Expo: { ...expo, status: 'published', image: { url: 'https://cdn.example.com/expo.jpg' } },
    Registered: true
  }));

  const result = await expoApi.get('expo-1');

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/expos/expo-1',
    expect.objectContaining({ method: 'GET' })
  );
  expect(result.data).toMatchObject({
    id: 'expo-1',
    status: 'Published',
    imageUrl: 'https://cdn.example.com/expo.jpg',
    registered: true
  });
});

test('loads exhibitor expo details from the published expo endpoint', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'exhibitor' }));
  localStorage.setItem('eventsphere_token', 'exhibitor-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Expo: { ...expo, _id: 'expo-1', status: 'published', image: { url: 'https://cdn.example.com/expo.jpg' } }
  }));

  const result = await expoApi.get('expo-1');

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/expo-details/expo-1',
    expect.objectContaining({
      method: 'GET',
      headers: expect.objectContaining({ Authorization: 'Bearer exhibitor-token' })
    })
  );
  expect(result.data).toMatchObject({
    id: 'expo-1',
    imageUrl: 'https://cdn.example.com/expo.jpg'
  });
});

test('loads public expo details from the public event API instead of mock data', async () => {
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Expos: [{ ...expo, _id: 'expo-1', status: 'published', ticketTypes: [{ id: 'general-admission', name: 'General', price: 1000, capacity: 50, remaining: 42 }] }]
  }));

  const result = await expoApi.get('expo-1');

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/public/expos',
    expect.objectContaining({ method: 'GET' })
  );
  expect(result.data).toMatchObject({
    id: 'expo-1',
    ticketTypes: [{ id: 'general-admission', remaining: 42 }]
  });
});

test('normalizes a nested organizer ID for local wallet settlement', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Expo: {
      ...expo,
      organizer: { _id: { $oid: 'organizer-1' }, name: 'Event Organizer' },
      status: 'published'
    }
  }));

  const result = await expoApi.get('expo-1');

  expect(result.data).toMatchObject({
    organizerId: 'organizer-1',
    organizer: { name: 'Event Organizer' }
  });
});

test('registers an attendee for an expo through the authenticated registration endpoint', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  localStorage.setItem('eventsphere_token', 'attendee-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Message: 'Registered successfully'
  }));
  const expoId = '65f0123456789abcdef01234';

  await expoApi.register(expoId);

  expect(fetchMock).toHaveBeenCalledWith(
    `https://event-sphere-backend-mauve.vercel.app/attendee/register-expo/${expoId}`,
    expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer attendee-token' })
    })
  );
});

test('cancels an attendee expo registration through the authenticated cancellation endpoint', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'attendee' }));
  localStorage.setItem('eventsphere_token', 'attendee-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    Message: 'Registration cancelled successfully'
  }));
  const expoId = '65f0123456789abcdef01234';

  await expoApi.unregister(expoId);

  expect(fetchMock).toHaveBeenCalledWith(
    `https://event-sphere-backend-mauve.vercel.app/attendee/cancel-expo-registration/${expoId}`,
    expect.objectContaining({
      method: 'DELETE',
      headers: expect.objectContaining({ Authorization: 'Bearer attendee-token' })
    })
  );
});

test('preserves the attendee API expo ID and fetches details for an uppercase attendee role', async () => {
  const expoId = '65f0123456789abcdef01234';
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'Attendee' }));
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response({
      Expos: [{
        ExpoID: expoId,
        title: 'Technology Expo',
        startDate: expo.startDate,
        endDate: expo.endDate,
        status: 'published'
      }]
    }))
    .mockResolvedValueOnce(response({
      Expo: { ...expo, _id: expoId, status: 'published' },
      Registered: false
    }));

  const listing = await expoApi.list();
  const details = await expoApi.get(listing.data[0].id);

  expect(listing.data[0].id).toBe(expoId);
  expect(fetchMock.mock.calls[1][0]).toBe(
    `https://event-sphere-backend-mauve.vercel.app/attendee/expos/${expoId}`
  );
  expect(details.data.id).toBe(expoId);
});

test('loads expo application lists, details, documents, and JSON document URLs from organizer routes', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
  const application = {
    _id: 'application-1',
    expoId: 'expo-1',
    title: 'Technology Expo',
    status: 'Pending'
  };
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(url => Promise.resolve(response(
    url.endsWith('/expo-applications-documents/application-1')
      ? { Documents: [{ _id: 'doc-1', fileName: 'proposal.pdf' }] }
      : url.endsWith('/expo-application/application-1/doc-1')
        ? { documentUrl: 'https://files.example.com/proposal.pdf' }
        : { Applications: [application], Application: application }
  )));

  const [applications, approved, rejected, details, documents, documentUrl] = await Promise.all([
    expoApi.getExpoApplications(),
    expoApi.getApprovedExpoApplications(),
    expoApi.getRejectedExpoApplications(),
    expoApi.getExpoApplication('expo-1'),
    expoApi.getExpoApplicationDocuments('application-1'),
    expoApi.getExpoApplicationDocumentUrl('application-1', 'doc-1')
  ]);

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method]).sort()).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expo-applications', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/approved-expo-applications', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/rejected-expo-applications', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expo-applications/expo-1', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expo-applications-documents/application-1', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expo-application/application-1/doc-1', 'GET']
  ].sort());
  expect(applications.data[0]).toMatchObject({ id: 'application-1', expoId: 'expo-1', title: 'Technology Expo' });
  expect(approved.data).toHaveLength(1);
  expect(rejected.data).toHaveLength(1);
  expect(details.data._id).toBe('application-1');
  expect(documents.data[0]).toMatchObject({ id: 'doc-1', name: 'proposal.pdf' });
  expect(documentUrl.data.url).toBe('https://files.example.com/proposal.pdf');
});

test('sends the approved/rejected status in the application review request body', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({ Message: 'Updated' }));

  await expoApi.approveExpoApplication('application-1');
  await expoApi.rejectExpoApplication('application-2');

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method, JSON.parse(options.body)])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/approve-expo-application/application-1', 'PUT', { status: 'approved' }],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/reject-expo-application/application-2', 'PUT', { status: 'rejected' }]
  ]);
});

test('resolves relative document URLs against the configured backend URL', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(response({ Data: { URL: '/uploads/proposal.pdf' } }));

  const result = await expoApi.getExpoApplicationDocumentUrl('application-1', 'doc-1');

  expect(result.data.url).toBe('https://event-sphere-backend-mauve.vercel.app/uploads/proposal.pdf');
});
