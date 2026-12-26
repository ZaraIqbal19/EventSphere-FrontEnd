import { analyticsApi } from './analyticsApi';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
});

test('loads the organizer dashboard from the authenticated backend endpoint', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  const dashboard = { summary: { totalEvents: 3 }, expoPerformance: [] };
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => dashboard
  });

  const response = await analyticsApi.getAdminDashboard();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/organizer/dashboard',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer organizer-token' }
    })
  );
  expect(response.data).toEqual(dashboard);
});

test('loads organizer dashboard summary from the authenticated summary endpoint', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  const summary = {
    Expos: { draft: 1, published: 2, completed: 0, cancelled: 0 },
    PendingExhibitorRequests: 3,
    ActiveExhibitors: 4,
    Booths: { total: 10, assigned: 6, available: 4 },
    UpcomingSessions: 5
  };
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => summary
  });

  const response = await analyticsApi.getDashboardSummary();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/organizer/dashboard/summary',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer organizer-token' }
    })
  );
  expect(response.data).toEqual(summary);
});

test('loads organizer analytics and reports from the authenticated endpoints', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ result: 4 })
  });

  await analyticsApi.getExpoAnalytics('expo-1');
  await analyticsApi.getAttendeeAnalytics();
  await analyticsApi.getBoothAnalytics();
  await analyticsApi.getSessionAnalytics();
  await analyticsApi.getReports();

  expect(fetchMock.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['https://event-sphere-backend-mauve.vercel.app/organizer/expo-analytics/expo-1', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/attendee-analytics', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/booth-analytics', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/session-analytics', 'GET'],
    ['https://event-sphere-backend-mauve.vercel.app/organizer/reports', 'GET']
  ]);
  fetchMock.mock.calls.forEach(([, options]) => {
    expect(options.headers.Authorization).toBe('Bearer organizer-token');
  });
});

test('rejects an empty expo ID before requesting expo analytics', async () => {
  const fetchMock = jest.spyOn(global, 'fetch');

  await expect(analyticsApi.getExpoAnalytics(' ')).rejects.toThrow('A valid expo ID is required.');
  expect(fetchMock).not.toHaveBeenCalled();
});
