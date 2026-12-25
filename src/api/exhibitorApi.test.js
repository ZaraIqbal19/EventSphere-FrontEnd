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

test('loads company details from the authenticated exhibitor API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ companyName: 'Northstar Events' })
  });

  const response = await exhibitorApi.getCompanyDetails();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-details',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({ companyName: 'Northstar Events' });
});

test('updates company details through the authenticated exhibitor API', async () => {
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
    'https://event-sphere-backend-mauve.vercel.app/exhibitor/company-details',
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
});
