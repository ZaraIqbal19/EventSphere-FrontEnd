import { mockApi } from './mockApi';
import { authRequest } from './apiClient';

const testRequest = () => mockApi.request('get-dashboard-summary', 'auth');
const getAdminDashboard = () => authRequest('GET', '/organizer/dashboard');
const getDashboardSummary = () => authRequest('GET', '/organizer/dashboard/summary');

export const analyticsApi = {
  getAdminDashboard,
  getDashboardSummary,
  getDashboard: testRequest,
  getExpoPerformance: getAdminDashboard
};
