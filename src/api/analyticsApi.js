import { mockApi } from './mockApi';
import { authRequest } from './apiClient';

const testRequest = () => mockApi.request('get-dashboard-summary', 'auth');
const getAdminDashboard = () => authRequest('GET', '/organizer/dashboard');
const getDashboardSummary = () => authRequest('GET', '/organizer/dashboard/summary');
const getExpoAnalytics = async expoId => {
  if (expoId == null || !String(expoId).trim()) throw new Error('A valid expo ID is required.');
  return authRequest('GET', `/organizer/expo-analytics/${encodeURIComponent(String(expoId).trim())}`);
};

export const analyticsApi = {
  getAdminDashboard,
  getDashboardSummary,
  getDashboard: testRequest,
  getExpoPerformance: getAdminDashboard,
  getExpoAnalytics,
  getAttendeeAnalytics: () => authRequest('GET', '/organizer/attendee-analytics'),
  getBoothAnalytics: () => authRequest('GET', '/organizer/booth-analytics'),
  getSessionAnalytics: () => authRequest('GET', '/organizer/session-analytics'),
  getReports: () => authRequest('GET', '/organizer/reports')
};
