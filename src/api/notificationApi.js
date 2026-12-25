import { mockApi } from './mockApi';

export const notificationApi = {
  list: () => mockApi.request('get', 'notifications'),
  create: data => mockApi.request('post', 'notifications', data),
  patch: (id, data) => mockApi.request('patch', 'notifications', data, id)
};
