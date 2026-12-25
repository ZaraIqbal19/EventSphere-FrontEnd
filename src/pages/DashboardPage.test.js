import { getDashboardModule } from './DashboardPage';

test.each([
  '/organizer/dashboard',
  '/organizer/dashboard/summary',
  '/organizer/dashboard/summary/'
])('opens the organizer overview for %s', pathname => {
  expect(getDashboardModule(pathname)).toBe('overview');
});
