import { mockApi } from './mockApi';
import { authRequest } from './apiClient';

const testRequest = () => mockApi.request('get-dashboard-summary', 'auth');
const getAdminDashboard = () => authRequest('GET', '/organizer/dashboard');

export const analyticsApi = {
  getAdminDashboard,
  getDashboard: testRequest,
  getExpoPerformance: getAdminDashboard
};
