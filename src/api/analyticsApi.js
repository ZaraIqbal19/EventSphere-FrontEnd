import { mockApi } from './mockApi';

const testRequest = () => mockApi.request('get-dashboard-summary', 'auth');

export const analyticsApi = {
  getAdminDashboard: testRequest,
  getDashboard: testRequest,
  getExpoPerformance: testRequest
};
