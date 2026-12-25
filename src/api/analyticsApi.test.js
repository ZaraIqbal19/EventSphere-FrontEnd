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
