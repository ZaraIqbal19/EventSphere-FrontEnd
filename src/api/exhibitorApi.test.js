import { exhibitorApi } from './exhibitorApi';

const jsonResponse = data => ({
  ok: true,
  status: 200,
  json: async () => data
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

test('loads the company profile from the authenticated exhibitor API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ companyName: 'Northstar Events' })
  });

  const response = await exhibitorApi.getCompanyDetails();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-profile',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({ companyName: 'Northstar Events' });
});

test('updates company details through the deployed company profile endpoint', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'Company details updated.' })
  });
  const details = {
    company: 'Northstar Events',
    name: 'Alex Carter',
    description: 'Event production',
    products: 'Stage and lighting'
  };

  await exhibitorApi.updateCompanyDetails(details);

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-profile-update',
    expect.objectContaining({
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify(details)
    })
  );
});

<<<<<<< HEAD
test('approves and rejects exhibitor applications with the deployed PUT routes', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'Application reviewed' })
  });

  await exhibitorApi.approveApplication('request-1');
  await exhibitorApi.rejectApplication('request-2');

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/approve-exhibitor/request-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/reject-exhibitor/request-2', 'PUT']
  ]);
});

test('loads and manages products and booth staff through deployed exhibitor endpoints', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => ({
    ok: true,
    json: async () => url.endsWith('/exhibitor/get-products')
      ? { Products: [{ _id: 'product-1', name: 'Lighting', type: 'service' }] }
      : url.endsWith('/exhibitor/get-staff')
        ? { Staff: [{ _id: 'staff-1', name: 'Alex' }] }
        : { Message: 'ok' }
  }));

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
  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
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

test('creates a company profile and uploads a logo using multipart form data', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'ok', Logo: { url: 'https://images.example/logo.png' } })
  });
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

  expect(fetchMock.mock.calls[0][0]).toBe('https://event-sphere-backend-mauve.vercel.app/exhibitor/company-details');
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(profile);
  expect(fetchMock.mock.calls[1][0]).toBe('https://event-sphere-backend-mauve.vercel.app/exhibitor/add-company-logo');
  expect(fetchMock.mock.calls[1][1].method).toBe('POST');
  expect(fetchMock.mock.calls[1][1].body.get('logo').name).toBe('logo.png');
=======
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
    return jsonResponse({ Message: 'Operation successful.' });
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
>>>>>>> 1b6abf1340cdb93b999e8df0f0c91b2e84e108cb
});
