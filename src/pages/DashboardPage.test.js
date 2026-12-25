import { getDashboardModule, getOrganizerSummaryMetrics } from './DashboardPage';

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
