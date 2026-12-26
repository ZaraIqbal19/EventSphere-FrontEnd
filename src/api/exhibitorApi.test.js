import { exhibitorApi } from './exhibitorApi';

const jsonResponse = data => ({
  ok: true,
  status: 200,
  json: async () => data
});
const binaryResponse = data => ({
  ok: true,
  status: 200,
  blob: async () => data,
  headers: { get: name => name.toLowerCase() === 'content-disposition' ? 'attachment; filename="pass.pdf"' : null }
});
const getPath = url => String(url).replace('https://event-sphere-backend-mauve.vercel.app', '');

beforeEach(() => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'organizer' }));
});

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
});

test('loads and updates the company profile from the authenticated exhibitor API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(jsonResponse({ companyName: 'Northstar Events' }))
    .mockResolvedValueOnce(jsonResponse({ message: 'Company details updated.' }));
  const details = {
    company: 'Northstar Events',
    name: 'Alex Carter',
    description: 'Event production',
    products: 'Stage and lighting'
  };

  const response = await exhibitorApi.getCompanyDetails();
  await exhibitorApi.updateCompanyDetails(details);

  expect(response.data).toEqual({ companyName: 'Northstar Events' });
  expect(fetchMock.mock.calls[0][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-profile'
  );
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer live-token');
  expect(fetchMock.mock.calls[1][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-profile-update'
  );
  expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual(details);
});

test('approves and rejects exhibitor applications with the deployed PUT routes', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ Message: 'Reviewed' }));

  await exhibitorApi.approveApplication('request-1');
  await exhibitorApi.rejectApplication('request-2');

  expect(fetchMock.mock.calls.map(([url, options]) => [String(url), options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/approve-exhibitor/request-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/reject-exhibitor/request-2', 'PUT']
  ]);
});

test('loads and manages products and booth staff through deployed exhibitor endpoints', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => jsonResponse(
    String(url).endsWith('/exhibitor/get-products')
      ? { Products: [{ _id: 'product-1', name: 'Lighting', type: 'service' }] }
      : String(url).endsWith('/exhibitor/get-staff')
        ? { Staff: [{ _id: 'staff-1', name: 'Alex' }] }
        : { Message: 'ok' }
  ));

  const products = await exhibitorApi.getProducts();
  const staff = await exhibitorApi.getStaff();
  await exhibitorApi.addProduct({ name: 'Lighting', type: 'service' });
  await exhibitorApi.updateProduct('product-1', { name: 'Event lighting' });
  await exhibitorApi.deleteProduct('product-1');
  await exhibitorApi.addStaff({ name: 'Alex' });
  await exhibitorApi.updateStaff('staff-1', { name: 'Alex Carter' });
  await exhibitorApi.deleteStaff('staff-1');

  expect(products.data[0]).toMatchObject({ id: 'product-1', name: 'Lighting' });
  expect(staff.data[0]).toMatchObject({ id: 'staff-1', name: 'Alex' });
  expect(fetchMock.mock.calls.map(([url, options]) => [String(url), options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/get-products', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/get-staff', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/add-products', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/update-products/product-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/delete-product/product-1', 'DELETE'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/add-staff', 'POST'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/update-staff/staff-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/exhibitor/delete-staff/staff-1', 'DELETE']
  ]);
});

test('loads paginated exhibitor messages and sends a message to organizers', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    if (options.method === 'POST') return jsonResponse({ Message: 'Message sent', MessageId: 'message-2' });
    return jsonResponse({
      Page: 2,
      Limit: 10,
      Box: 'sent',
      Total: 12,
      Unread: 3,
      Messages: [{
        _id: 'message-1',
        subject: 'Booth information',
        body: 'Please confirm the setup time.',
        otherName: 'Organizer',
        otherRole: 'Admin',
        createdAt: '2026-10-12T10:00:00.000Z',
        readAt: null
      }]
    });
  });

  const result = await exhibitorApi.getMessages({ box: 'sent', page: 2, limit: 10 });
  await exhibitorApi.sendMessage({ subject: '  Booth help  ', body: '  Please contact me.  ' });

  expect(result.data[0]).toMatchObject({
    id: 'message-1',
    subject: 'Booth information',
    body: 'Please confirm the setup time.',
    otherName: 'Organizer'
  });
  expect(result.pagination).toEqual({ box: 'sent', page: 2, limit: 10, total: 12, unread: 3 });
  expect(fetchMock.mock.calls.map(([url, options]) => [getPath(url), options.method])).toEqual([
    ['/exhibitor/messages?box=sent&page=2&limit=10', 'GET'],
    ['/exhibitor/send-message', 'POST']
  ]);
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    subject: 'Booth help',
    body: 'Please contact me.'
  });
  expect(fetchMock.mock.calls.every(([, options]) => options.headers.Authorization === 'Bearer live-token')).toBe(true);
  await expect(exhibitorApi.getMessages({ box: 'archive' })).rejects.toThrow('Choose inbox or sent messages.');
  expect(() => exhibitorApi.sendMessage({ subject: 'x', body: 'text' })).toThrow('Message subject must be between 2 and 150 characters.');
});

test('creates a company profile and uploads a logo using multipart form data', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({
    Message: 'ok',
    Logo: { url: 'https://images.example/logo.png' }
  }));
  const profile = {
    description: 'Company description longer than ten characters.',
    category: 'Technology',
    contactEmail: 'contact@example.com',
    contactPhone: '+1 555 123 4567',
    address: '100 Market Street'
  };
  const file = new File(['logo'], 'logo.png', { type: 'image/png' });

  await exhibitorApi.addCompanyDetails(profile);
  await exhibitorApi.uploadCompanyLogo(file);

  expect(fetchMock.mock.calls[0][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-details'
  );
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(profile);
  expect(fetchMock.mock.calls[1][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/add-company-logo'
  );
  expect(fetchMock.mock.calls[1][1].method).toBe('POST');
  expect(fetchMock.mock.calls[1][1].body.get('logo').name).toBe('logo.png');
});

test('connects exhibitor expo discovery, details, booths, applications and profile completion APIs', async () => {
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'exhibitor' }));
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = getPath(url);
    if (path === '/exhibitor/expos') return jsonResponse({ Expos: [{ _id: 'expo-1', Title: 'Design Week', Status: 'Published' }] });
    if (path === '/exhibitor/published-expos') return jsonResponse({ Expos: [{ _id: 'expo-1', Title: 'Design Week', Status: 'Published' }] });
    if (path === '/exhibitor/draft-expos') return jsonResponse({ Expos: [{ _id: 'expo-2', title: 'Future Expo', status: 'Planning' }] });
    if (path === '/exhibitor/expo-details/expo-1') return jsonResponse({ Expo: { _id: 'expo-1', Title: 'Design Week', Description: 'A design trade expo.' } });
    if (path === '/exhibitor/expo-details/expo-1/available-booths') {
      return jsonResponse({ AvailableBooths: [{ _id: 'booth-1', BoothNumber: 'A12', Price: 2500 }] });
    }
    if (path === '/exhibitor/my-expos?page=1&limit=100') {
      return jsonResponse({ Applications: [{ _id: 'application-1', ExpoId: 'expo-1', Status: 'Pending' }] });
    }
    if (path === '/exhibitor/profile-completion-record') {
      return jsonResponse({ CompletionPercentage: 80, MissingFields: ['website'] });
    }
    return jsonResponse({ Message: `Operation successful: ${options.method}` });
  });

  const expos = await exhibitorApi.getExpos();
  const published = await exhibitorApi.getPublishedExpos();
  const drafts = await exhibitorApi.getDraftExpos();
  const details = await exhibitorApi.getExpoDetails('expo-1');
  const booths = await exhibitorApi.getAvailableBooths('expo-1');
  const applications = await exhibitorApi.getMyExpoApplications();
  const completion = await exhibitorApi.getProfileCompletion();
  await exhibitorApi.applyForExpo({
    expoId: ' expo-1 ',
    boothId: ' booth-1 ',
    message: '  We would like a booth.  '
  });

  expect(expos.data[0]).toMatchObject({ id: 'expo-1', title: 'Design Week' });
  expect(published.data[0].status).toBe('Published');
  expect(drafts.data[0]).toMatchObject({ id: 'expo-2', title: 'Future Expo' });
  expect(details.data.description).toBe('A design trade expo.');
  expect(booths.data[0]).toMatchObject({ id: 'booth-1', number: 'A12', price: 2500 });
  expect(applications.data[0]).toMatchObject({ id: 'application-1', expoId: 'expo-1', status: 'Pending' });
  expect(completion.data).toMatchObject({ percentage: 80, missingFields: ['website'] });

  const calls = fetchMock.mock.calls.map(([url, options]) => ({
    method: options.method,
    path: getPath(url),
    body: options.body && JSON.parse(options.body),
    authorization: options.headers.Authorization
  }));
  expect(calls.map(({ method, path }) => [method, path])).toEqual([
    ['GET', '/exhibitor/expos'],
    ['GET', '/exhibitor/published-expos'],
    ['GET', '/exhibitor/draft-expos'],
    ['GET', '/exhibitor/expo-details/expo-1'],
    ['GET', '/exhibitor/expo-details/expo-1/available-booths'],
    ['GET', '/exhibitor/my-expos?page=1&limit=100'],
    ['GET', '/exhibitor/profile-completion-record'],
    ['POST', '/exhibitor/apply-expo']
  ]);
  expect(calls.every(call => call.authorization === 'Bearer live-token')).toBe(true);
  expect(calls[7].body).toEqual({
    expoId: 'expo-1',
    boothId: 'booth-1',
    message: 'We would like a booth.'
  });
});

test('requires expo and booth IDs when submitting an expo application', () => {
  expect(() => exhibitorApi.applyForExpo({ expoId: 'expo-1' })).toThrow('A valid booth ID is required.');
});

test('connects exhibitor application status, withdrawal, document and pass endpoints', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const documentFile = new File(['%PDF sample'], 'requirements.pdf', { type: 'application/pdf' });
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = getPath(url);
    if (path === '/exhibitor/my-expos?page=1&limit=100') {
      return jsonResponse({ Total: 1, Applications: [{ _id: 'application-1', expoId: 'expo-1', expoTitle: 'Design Week', status: 'pending' }] });
    }
    if (path === '/exhibitor/my-rejected-expos') {
      return jsonResponse({ Applications: [{ _id: 'application-2', expoId: 'expo-2', expoTitle: 'Rejected Expo', status: 'rejected' }] });
    }
    if (path === '/exhibitor/my-approved-expos') {
      return jsonResponse({ Applications: [{ _id: 'application-3', expoId: 'expo-3', expoTitle: 'Approved Expo', status: 'approved' }] });
    }
    if (path === '/exhibitor/my-withdraw-expos') {
      return jsonResponse({ Applications: [{ _id: 'application-4', expoId: 'expo-4', expoTitle: 'Withdrawn Expo', status: 'withdrawn' }] });
    }
    if (path === '/exhibitor/my-expo-details/application-1') {
      return jsonResponse({
        Application: { id: 'application-1', expoId: 'expo-1', status: 'pending', message: 'Please review us.' },
        Expo: { _id: 'expo-1', title: 'Design Week', location: 'Lahore' }
      });
    }
    if (path === '/exhibitor/get-submitted-documents/application-1') {
      return jsonResponse({ Documents: [{ id: 'document-1', originalName: 'requirements.pdf', cloudinaryUrl: 'https://files.example/requirements.pdf' }] });
    }
    if (path === '/exhibitor/submit-documents/application-1') return jsonResponse({ Document: { id: 'document-2' } });
    if (path === '/exhibitor/mypass') {
      return jsonResponse({ Passes: [{ _id: 'application-3', expoTitle: 'Approved Expo', boothNumber: 'B04' }] });
    }
    if (path === '/exhibitor/download-pass/application-3?format=pdf') return binaryResponse(new Blob(['pass']));
    return jsonResponse({ Message: `Operation successful: ${options.method}` });
  });

  const applications = await exhibitorApi.getMyExpoApplications();
  const rejected = await exhibitorApi.getMyRejectedApplications();
  const approved = await exhibitorApi.getMyApprovedApplications();
  const withdrawn = await exhibitorApi.getMyWithdrawnApplications();
  const details = await exhibitorApi.getApplicationDetails('application-1');
  const documents = await exhibitorApi.getApplicationDocuments('application-1');
  await exhibitorApi.uploadApplicationDocument('application-1', documentFile);
  const passes = await exhibitorApi.getYourPasses();
  const download = await exhibitorApi.downloadPass('application-3');
  await exhibitorApi.withdrawApplication('application-1');

  expect(applications.data[0]).toMatchObject({ id: 'application-1', expoId: 'expo-1', status: 'pending' });
  expect(rejected.data[0].status).toBe('rejected');
  expect(approved.data[0].status).toBe('approved');
  expect(withdrawn.data[0].status).toBe('withdrawn');
  expect(details.data).toMatchObject({
    application: { id: 'application-1', status: 'pending' },
    expo: { id: 'expo-1', title: 'Design Week' }
  });
  expect(documents.data[0]).toMatchObject({
    id: 'document-1',
    originalName: 'requirements.pdf',
    url: 'https://files.example/requirements.pdf'
  });
  expect(passes.data[0]).toMatchObject({
    applicationId: 'application-3',
    expoTitle: 'Approved Expo',
    boothNumber: 'B04'
  });
  expect(download.data).toBeInstanceOf(Blob);

  const calls = fetchMock.mock.calls.map(([url, options]) => ({
    method: options.method,
    path: getPath(url),
    body: options.body instanceof FormData ? options.body : options.body && JSON.parse(options.body),
    authorization: options.headers.Authorization
  }));
  expect(calls.map(({ method, path }) => [method, path])).toEqual([
    ['GET', '/exhibitor/my-expos?page=1&limit=100'],
    ['GET', '/exhibitor/my-rejected-expos'],
    ['GET', '/exhibitor/my-approved-expos'],
    ['GET', '/exhibitor/my-withdraw-expos'],
    ['GET', '/exhibitor/my-expo-details/application-1'],
    ['GET', '/exhibitor/get-submitted-documents/application-1'],
    ['POST', '/exhibitor/submit-documents/application-1'],
    ['GET', '/exhibitor/mypass'],
    ['GET', '/exhibitor/download-pass/application-3?format=pdf'],
    ['PUT', '/exhibitor/withdraw-expos/application-1']
  ]);
  expect(calls[6].body.get('file').name).toBe('requirements.pdf');
  expect(calls.every(call => call.authorization === 'Bearer live-token')).toBe(true);
});

test('connects live exhibitor booth availability, selection, assigned booths and display updates', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({ role: 'exhibitor' }));
  const booth = {
    _id: 'booth-1',
    expoId: 'expo-1',
    boothNumber: 'A12',
    size: '3m x 3m',
    price: 2500,
    display: { title: 'Northstar', contactEmail: 'contact@northstar.example' }
  };
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = getPath(url);
    if (path === '/exhibitor/expos/available-booths/expo-1') {
      return jsonResponse({ Expo: { id: 'expo-1', title: 'Design Week' }, FloorPlan: { width: 500 }, Booths: [booth] });
    }
    if (path === '/exhibitor/mybooths') return jsonResponse({ Booths: [booth] });
    if (path === '/exhibitor/update-booth/booth-1') return jsonResponse({ Booth: { ...booth, display: { title: 'Northstar Events' } } });
    return jsonResponse({ Message: 'Booth reserved', Booth: booth });
  });

  const available = await exhibitorApi.getAvailableExhibitorBooths('expo-1');
  const assigned = await exhibitorApi.getMyAssignedBooths();
  await exhibitorApi.selectExhibitorBooth('booth-1');
  await exhibitorApi.updateExhibitorBooth('booth-1', {
    title: 'Northstar Events',
    contactEmail: 'Contact@Northstar.example'
  });

  expect(available.data).toMatchObject({
    expo: { title: 'Design Week' },
    floorPlan: { width: 500 },
    booths: [{ id: 'booth-1', number: 'A12', size: '3m x 3m', price: 2500 }]
  });
  expect(assigned.data[0].display.title).toBe('Northstar');
  const calls = fetchMock.mock.calls.map(([url, options]) => ({
    method: options.method,
    path: getPath(url),
    body: options.body && JSON.parse(options.body)
  }));
  expect(calls.map(({ method, path }) => [method, path])).toEqual([
    ['GET', '/exhibitor/expos/available-booths/expo-1'],
    ['GET', '/exhibitor/mybooths'],
    ['POST', '/exhibitor/select-booth/booth-1'],
    ['PUT', '/exhibitor/update-booth/booth-1']
  ]);
  expect(calls[2].body).toBeUndefined();
  expect(calls[3].body).toEqual({
    title: 'Northstar Events',
    contactEmail: 'contact@northstar.example'
  });
  expect(() => exhibitorApi.updateExhibitorBooth('booth-1', { boothNumber: 'B05' })).toThrow();
});

test('connects organizer exhibitor application, account, role, suspension, and reactivation APIs', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const application = {
    _id: 'application-1',
    userId: 'user-1',
    companyName: 'Northstar Events',
    name: 'Alex Carter',
    email: 'alex@example.com',
    status: 'pending'
  };
  const exhibitor = {
    _id: 'user-1',
    companyName: 'Northstar Events',
    name: 'Alex Carter',
    email: 'alex@example.com',
    status: 'active'
  };
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = getPath(url);
    if (path === '/organizer/exhibitor-applications?page=1&limit=50') {
      return jsonResponse({ Applications: [application], Total: 1 });
    }
    if (path === '/organizer/exhibitors') return jsonResponse({ Exhibitors: [exhibitor] });
    if (path === '/organizer/exhibitor-profile/user-1') return jsonResponse({ Exhibitor: exhibitor });
    if (path === '/organizer/pending-exhibitor-requests') return jsonResponse({ Data: [application] });
    if (path === '/organizer/approved-exhibitor-requests') {
      return jsonResponse({ Data: [{ ...application, status: 'approved' }] });
    }
    if (path === '/organizer/rejected-exhibitor-requests') {
      return jsonResponse({ Data: [{ ...application, status: 'rejected' }] });
    }
    if (path === '/organizer/attendees') {
      return jsonResponse({ Data: [{ _id: 'attendee-1', name: 'Taylor Reed', email: 'taylor@example.com' }] });
    }
    if (path === '/organizer/suspended-exhibitors') {
      return jsonResponse({ Data: [{ ...exhibitor, isSuspended: true, suspensionReason: 'Policy review' }] });
    }
    if (path === '/organizer/reactivated-exhibitors') return jsonResponse({ Data: [exhibitor] });
    return jsonResponse({ Message: `Operation successful: ${options.method}` });
  });

  const applications = await exhibitorApi.getApplications();
  const activeExhibitors = await exhibitorApi.getRegistered();
  const profile = await exhibitorApi.getRegisteredById('user-1');
  const pending = await exhibitorApi.getPendingRequests();
  const approved = await exhibitorApi.getApprovedRequests();
  const rejected = await exhibitorApi.getRejectedRequests();
  const attendees = await exhibitorApi.getAttendeesForPromotion();
  const suspended = await exhibitorApi.getSuspended();
  const reactivated = await exhibitorApi.getReactivated();
  await exhibitorApi.approveApplication('application-1');
  await exhibitorApi.rejectApplication('application-1');
  await exhibitorApi.exhibitorToAttendee('user-1');
  await exhibitorApi.attendeeToExhibitor('attendee-1', { companyName: 'New Company' });
  await exhibitorApi.deleteExhibitor('user-1');
  await exhibitorApi.suspend('user-1', '  Policy review  ');
  await exhibitorApi.reactivate('user-1');

  expect(applications.data[0]).toMatchObject({
    id: 'application-1',
    userId: 'user-1',
    company: 'Northstar Events',
    status: 'Pending'
  });
  expect(activeExhibitors.data[0]).toMatchObject({
    id: 'user-1',
    company: 'Northstar Events',
    status: 'Active'
  });
  expect(profile.data.email).toBe('alex@example.com');
  expect(pending.data[0].status).toBe('Pending');
  expect(approved.data[0].status).toBe('Approved');
  expect(rejected.data[0].status).toBe('Rejected');
  expect(attendees.data[0]).toMatchObject({ id: 'attendee-1', email: 'taylor@example.com' });
  expect(suspended.data[0]).toMatchObject({ status: 'Suspended', suspensionReason: 'Policy review' });
  expect(reactivated.data[0].status).toBe('Reactivated');

  const calls = fetchMock.mock.calls.map(([url, options]) => ({
    method: options.method,
    path: getPath(url),
    body: options.body && JSON.parse(options.body)
  }));
  expect(calls.map(({ method, path }) => [method, path])).toEqual([
    ['GET', '/organizer/exhibitor-applications?page=1&limit=50'],
    ['GET', '/organizer/exhibitors'],
    ['GET', '/organizer/exhibitor-profile/user-1'],
    ['GET', '/organizer/pending-exhibitor-requests'],
    ['GET', '/organizer/approved-exhibitor-requests'],
    ['GET', '/organizer/rejected-exhibitor-requests'],
    ['GET', '/organizer/attendees'],
    ['GET', '/organizer/suspended-exhibitors'],
    ['GET', '/organizer/reactivated-exhibitors'],
    ['PUT', '/organizer/approve-exhibitor/application-1'],
    ['PUT', '/organizer/reject-exhibitor/application-1'],
    ['PUT', '/organizer/exhibitor-to-attendee/user-1'],
    ['PUT', '/organizer/attendee-to-exhibitor/attendee-1'],
    ['DELETE', '/organizer/delete-exhibitor/user-1'],
    ['PUT', '/organizer/suspend-exhibitor/user-1'],
    ['PUT', '/organizer/reactivate-exhibitor/user-1']
  ]);
  expect(calls[12].body).toEqual({ companyName: 'New Company' });
  expect(calls[14].body).toEqual({ reason: 'Policy review' });
});

test('uses PascalCase request and user IDs from organizer exhibitor responses', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const path = getPath(url);
    if (path === '/organizer/exhibitor-applications?page=1&limit=50') {
      return jsonResponse({
        Applications: [{
          RequestId: 'application-pascal',
          UserId: 'user-pascal',
          CompanyName: 'Northstar Events',
          Name: 'Alex Carter',
          Email: 'alex@example.com',
          Status: 'pending'
        }],
        Total: 1
      });
    }
    if (path === '/organizer/exhibitors') {
      return jsonResponse({
        Exhibitors: [{
          UserId: 'user-pascal',
          CompanyName: 'Northstar Events',
          Name: 'Alex Carter',
          Email: 'alex@example.com'
        }]
      });
    }
    return jsonResponse({ Message: 'ok' });
  });

  const applications = await exhibitorApi.getApplications();
  const exhibitors = await exhibitorApi.getRegistered();
  await exhibitorApi.approveApplication(applications.data[0].id);
  await exhibitorApi.deleteExhibitor(exhibitors.data[0].userId);

  expect(applications.data[0]).toMatchObject({
    id: 'application-pascal',
    userId: 'user-pascal',
    company: 'Northstar Events',
    status: 'Pending'
  });
  expect(exhibitors.data[0]).toMatchObject({
    id: 'user-pascal',
    userId: 'user-pascal',
    company: 'Northstar Events'
  });
  expect(fetchMock.mock.calls.map(([url, options]) => [getPath(url), options.method])).toEqual([
    ['/organizer/exhibitor-applications?page=1&limit=50', 'GET'],
    ['/organizer/exhibitors', 'GET'],
    ['/organizer/approve-exhibitor/application-pascal', 'PUT'],
    ['/organizer/delete-exhibitor/user-pascal', 'DELETE']
  ]);
});
