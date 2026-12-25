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
