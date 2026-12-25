import { mockApi } from './mockApi';

export const isMockApi = true;
export const isDemoPaymentEnabled = process.env.NODE_ENV !== 'production';

export function createService(resource) {
  return {
    list: () => mockApi.request('get', resource),
    get: id => mockApi.request('get', resource, null, id),
    create: data => mockApi.request('post', resource, data),
    update: (id, data) => mockApi.request('put', resource, data, id),
    patch: (id, data) => mockApi.request('patch', resource, data, id),
    remove: id => mockApi.request('delete', resource, null, id)
  };
}
