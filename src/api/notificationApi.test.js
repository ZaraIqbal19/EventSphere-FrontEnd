jest.mock('./apiClient', () => ({ authRequest: jest.fn() }));
jest.mock('./mockApi', () => ({ mockApi: { request: jest.fn() } }));

import { authRequest } from './apiClient';
import { notificationApi } from './notificationApi';

beforeEach(() => jest.clearAllMocks());

test('loads and maps notifications from the authenticated API, including additional pages', async () => {
  authRequest
    .mockResolvedValueOnce({
      data: {
        Total: 101,
        Notifications: [{
          _id: 'notification-1',
          title: 'Event update',
          message: 'The venue changed.',
          readAt: null,
          createdAt: '2025-01-01T12:00:00.000Z'
        }]
      }
    })
    .mockResolvedValueOnce({ data: { Notifications: [{ _id: 'notification-2', readAt: '2025-01-02T12:00:00.000Z' }] } });

  const response = await notificationApi.list();

  expect(authRequest).toHaveBeenNthCalledWith(1, 'GET', '/notifications/get-notifications?page=1&limit=100');
  expect(authRequest).toHaveBeenNthCalledWith(2, 'GET', '/notifications/get-notifications?page=2&limit=100');
  expect(response.data).toEqual([
    expect.objectContaining({
      id: 'notification-1',
      title: 'Event update',
      message: 'The venue changed.',
      unread: true
    }),
    expect.objectContaining({
      id: 'notification-2',
      title: 'EventSphere update',
      message: '',
      unread: false
    })
  ]);
});

test('uses live endpoints for read state and notification deletion', async () => {
  authRequest.mockResolvedValue({ data: { Message: 'ok' } });

  await notificationApi.patch('notification-1', { unread: false });
  await notificationApi.markAllRead();
  await notificationApi.remove('notification-2');

  expect(authRequest).toHaveBeenNthCalledWith(1, 'PUT', '/notifications/mark-notification-read/notification-1');
  expect(authRequest).toHaveBeenNthCalledWith(2, 'PUT', '/notifications/mark-all-notifications-read');
  expect(authRequest).toHaveBeenNthCalledWith(3, 'DELETE', '/notifications/delete-notification/notification-2');
});

test('opens the authenticated notification event stream', async () => {
  const stream = { getReader: jest.fn() };
  authRequest.mockResolvedValue({ data: stream });

  await expect(notificationApi.openStream()).resolves.toEqual({ data: stream });
  expect(authRequest).toHaveBeenCalledWith('GET', '/notifications/stream', undefined, 'stream');
});
