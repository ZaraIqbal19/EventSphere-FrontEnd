import { attendeeApi } from './attendeeApi';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
});

test('updates an attendee profile picture through authenticated multipart form data', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const file = new File(['image bytes'], 'avatar.png', { type: 'image/png' });
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ profilePicture: 'https://cdn.example.com/avatar.png' })
  });

  const response = await attendeeApi.uploadProfilePicture(file);
  const [url, options] = fetchMock.mock.calls[0];

  expect(url).toBe('https://event-sphere-backend-mauve.vercel.app/attendee/update-profile-picture');
  expect(options.method).toBe('PUT');
  expect(options.headers).toEqual({ Authorization: 'Bearer live-token' });
  expect(options.body.get('profilePicture')).toBe(file);
  expect(response.data).toEqual({ profilePicture: 'https://cdn.example.com/avatar.png' });
});

test('removes the attendee profile picture through its authenticated API route', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'Profile picture removed.' })
  });

  await attendeeApi.deleteProfilePicture();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/delete-profile-picture',
    expect.objectContaining({
      method: 'DELETE',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
});

test('loads attendee activity summary from the authenticated API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ registrations: 4, upcomingEvents: 2 })
  });

  const response = await attendeeApi.getActivitySummary();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/activity-summary',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({ registrations: 4, upcomingEvents: 2 });
});

test('loads the attendee expo registrations from the authenticated API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const registrations = {
    Expos: [{
      expoId: 'expo-123',
      title: 'Technology Expo',
      startDate: '2027-03-15T09:00:00.000Z',
      location: 'Karachi',
      registeredAt: '2026-12-25T10:00:00.000Z'
    }]
  };
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => registrations
  });

  const response = await attendeeApi.getMyExpoRegistrations();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/my-expo-registrations',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual(registrations);
});

test('loads attendee expo exhibitors, exhibitor profiles, and booth details from authenticated APIs', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const responses = [
    { Exhibitors: [{ _id: 'exhibitor-1', companyName: 'Northstar Events' }] },
    { Exhibitor: { _id: 'exhibitor-1', companyName: 'Northstar Events' } },
    { Booth: { _id: 'booth-1', boothNumber: 'A12' } }
  ];
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(() => Promise.resolve({
    ok: true,
    json: async () => responses.shift()
  }));
  const expoId = 'expo-123';
  const exhibitorId = 'exhibitor-1';
  const boothId = 'booth-1';

  await Promise.all([
    attendeeApi.getExpoExhibitors(expoId),
    attendeeApi.getExhibitorProfile(exhibitorId),
    attendeeApi.getBoothDetails(boothId)
  ]);

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method, options.headers.Authorization])).toEqual([
    [`https://event-sphere-backend-mauve.vercel.app/attendee/expo-exhibitors/${expoId}`, 'GET', 'Bearer live-token'],
    [`https://event-sphere-backend-mauve.vercel.app/attendee/exhibitor-profile/${exhibitorId}`, 'GET', 'Bearer live-token'],
    [`https://event-sphere-backend-mauve.vercel.app/attendee/booths/${boothId}`, 'GET', 'Bearer live-token']
  ]);
});

test('normalizes an expo booth owner to the wallet account and assigned booth', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      Exhibitors: [{
        Exhibitor: { _id: { $oid: 'account-1' }, companyName: 'Northstar', walletBalance: 12500 },
        Booth: { _id: { $oid: 'booth-1' }, boothNumber: 'A12', floorName: 'Hall A' }
      }]
    })
  });

  await expect(attendeeApi.getExpoExhibitors('expo-1')).resolves.toMatchObject({
    data: [{
      id: 'account-1',
      userId: 'account-1',
      company: 'Northstar',
      walletBalance: 12500,
      booths: [{ id: 'booth-1', number: 'A12', floorName: 'Hall A' }]
    }]
  });
});

test('loads organizer attendee lists, specific profiles, and summary from the requested routes', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  const attendee = { _id: 'attendee-1', name: 'Alex Carter', email: 'alex@example.com' };
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Data: [attendee], Attendee: attendee, TotalAttendees: 1 })
  });

  await Promise.all([
    attendeeApi.getOrganizerPendingAttendees(),
    attendeeApi.getOrganizerAttendees(),
    attendeeApi.getOrganizerAttendee('attendee-1'),
    attendeeApi.getOrganizerSuspendedAttendees(),
    attendeeApi.getOrganizerSuspendedAttendee('attendee-1'),
    attendeeApi.getOrganizerReactivatedAttendees(),
    attendeeApi.getOrganizerReactivatedAttendee('attendee-1'),
    attendeeApi.getOrganizerActiveAccounts(),
    attendeeApi.getOrganizerDeactivatedAccounts(),
    attendeeApi.getOrganizerAttendeeSummary()
  ]);

  expect(fetchMock.mock.calls.map(([url, options]) => `${url}|${options.method}`).sort()).toEqual([
    'https://event-sphere-backend-mauve.vercel.app/organizer/pending-attendees|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/attendees|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/attendee-profile/attendee-1|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/suspended-attendees|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/suspended-attendee-profile/attendee-1|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/reactivated-attendees|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/reactivated-attendee-profile/attendee-1|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/activate-attendee-account-list|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/deactivate-attendee-account-list|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/attendee-summary|GET'
  ].sort());
  expect(fetchMock.mock.calls.every(([, options]) => options.headers.Authorization === 'Bearer organizer-token')).toBe(true);
});

test('updates, suspends, deletes, and reactivates attendee accounts with authenticated requests', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'Updated' })
  });
  const formData = new FormData();
  formData.append('name', 'Alex Carter');
  formData.append('email', 'alex@example.com');
  formData.append('phone', '+1 555 0100');
  formData.append('city', 'Karachi');
  formData.append('address', 'Main Street');
  formData.append('bio', 'Event attendee');
  formData.append('profilePicture', new File(['image'], 'profile.png', { type: 'image/png' }));

  await attendeeApi.updateOrganizerAttendee('attendee-1', formData);
  await attendeeApi.suspendOrganizerAttendee('attendee-1', 'Policy violation');
  await attendeeApi.deleteOrganizerAttendee('attendee-1');
  await attendeeApi.reactivateOrganizerAttendee('attendee-1');

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/update-attendee/attendee-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/suspend-attendee/attendee-1', 'PUT'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/delete-attendee/attendee-1', 'DELETE'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/reactivate-attendee/attendee-1', 'PUT']
  ]);
  expect(fetchMock.mock.calls[0][1].body).toBe(formData);
  expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: 'Bearer organizer-token' });
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ reason: 'Policy violation' });
});
