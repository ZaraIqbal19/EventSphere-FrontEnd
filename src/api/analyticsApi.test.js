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
