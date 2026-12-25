import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { analyticsApi } from '../api/analyticsApi';
import { notificationApi } from '../api/notificationApi';
import { useAuth } from '../context/AuthContext';
import { getDashboardModule, getOrganizerSummaryMetrics } from './DashboardPage';
import DashboardPage from './DashboardPage';

jest.mock('../api/analyticsApi', () => ({
  analyticsApi: {
    getAdminDashboard: jest.fn(),
    getDashboardSummary: jest.fn(),
    getDashboard: jest.fn(),
    getExpoPerformance: jest.fn()
  }
}));
jest.mock('../api/notificationApi', () => ({
  notificationApi: { list: jest.fn() }
}));
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));

beforeEach(() => {
  useAuth.mockReturnValue({
    user: { role: 'organizer', name: 'Test Organizer', email: 'organizer@example.com' },
    logout: jest.fn(),
    updateUser: jest.fn(),
    applyExhibitor: jest.fn(),
    isAuthenticated: true
  });
  notificationApi.list.mockResolvedValue({ data: [] });
  analyticsApi.getAdminDashboard.mockResolvedValue({ data: { Message: 'Organizer dashboard loaded.' } });
  analyticsApi.getDashboardSummary.mockResolvedValue({
    data: {
      Expos: { draft: 1, published: 1, completed: 0, cancelled: 0 },
      PendingExhibitorRequests: 2,
      ActiveExhibitors: 3,
      Booths: { total: 8, assigned: 5, available: 3 },
      UpcomingSessions: 4
    }
  });
});

afterEach(() => {
  jest.clearAllMocks();
});

test.each([
  '/organizer/dashboard',
  '/organizer/dashboard/summary',
  '/organizer/dashboard/summary/'
])('opens the organizer overview for %s', pathname => {
  expect(getDashboardModule(pathname)).toBe('overview');
});

test('maps organizer summary API fields to dashboard metrics', () => {
  expect(getOrganizerSummaryMetrics({
    Expos: { draft: 1, published: 2, completed: 0, cancelled: 1 },
    PendingExhibitorRequests: 3,
    ActiveExhibitors: 4,
    Booths: { total: 10, assigned: 6, available: 4 },
    UpcomingSessions: 5
  })).toEqual({
    totalEvents: 4,
    activeExhibitors: 4,
    pendingApplications: 3,
    booths: { total: 10, assigned: 6, available: 4 },
    upcomingSessions: 5,
    expoStatusData: [
      { name: 'Draft', events: 1 },
      { name: 'Published', events: 2 },
      { name: 'Completed', events: 0 },
      { name: 'Cancelled', events: 1 }
    ]
  });
});

test('loads dashboard on organizer entry and summary metrics on the overview', async () => {
  render(
    <MemoryRouter
      initialEntries={['/organizer']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(analyticsApi.getAdminDashboard).toHaveBeenCalledTimes(1);
    expect(analyticsApi.getDashboardSummary).toHaveBeenCalledTimes(1);
  });

  const totalEventsCard = await screen.findByText('Total events');
  expect(within(totalEventsCard.closest('article')).getByText('2')).toBeInTheDocument();
  expect(await screen.findByRole('status')).toHaveTextContent('Organizer dashboard loaded.');
});
