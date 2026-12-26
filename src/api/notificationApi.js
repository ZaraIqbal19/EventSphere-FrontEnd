import { authRequest } from './apiClient';
import { mockApi } from './mockApi';

const toNotification = notification => {
  const id = notification?._id ?? notification?.id;
  if (id == null || !String(id).trim()) {
    throw new Error('A notification is missing its ID.');
  }
  const createdAt = notification.createdAt ?? notification.CreatedAt;
  const date = createdAt ? new Date(createdAt) : null;
  return {
    id: String(id),
    title: notification.title || notification.Title || 'EventSphere update',
    message: notification.message || notification.Message || '',
    unread: !(notification.readAt || notification.ReadAt),
    time: date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : ''
  };
};

const getNotifications = async path => {
  const pageSize = 100;
  const firstPage = await authRequest('GET', `${path}?page=1&limit=${pageSize}`);
  const notifications = firstPage.data?.Notifications;
  const total = Number(firstPage.data?.Total);
  if (!Array.isArray(notifications) || !Number.isInteger(total) || total < notifications.length) {
    throw new Error('The notifications response did not contain a valid notification list.');
  }
  const allNotifications = [...notifications];
  const pages = Math.ceil(total / pageSize);
  for (let page = 2; page <= pages; page += 1) {
    const { data } = await authRequest('GET', `${path}?page=${page}&limit=${pageSize}`);
    if (!Array.isArray(data?.Notifications)) {
      throw new Error('The notifications response did not contain a valid notification list.');
    }
    allNotifications.push(...data.Notifications);
  }
  return { data: allNotifications.map(toNotification) };
};

const markRead = id => {
  if (id == null || !String(id).trim()) throw new Error('A valid notification ID is required.');
  return authRequest('PUT', `/notifications/mark-notification-read/${encodeURIComponent(String(id).trim())}`);
};

export const notificationApi = {
  list: () => getNotifications('/notifications/get-notifications'),
  listUnread: () => getNotifications('/notifications/get-unread-notifications'),
  create: data => mockApi.request('post', 'notifications', data),
  patch: (id, data) => {
    if (data?.unread !== false) throw new Error('Only marking a notification as read is supported.');
    return markRead(id);
  },
  markAllRead: () => authRequest('PUT', '/notifications/mark-all-notifications-read'),
  openStream: () => authRequest('GET', '/notifications/stream', undefined, 'stream'),
  remove: id => {
    if (id == null || !String(id).trim()) throw new Error('A valid notification ID is required.');
    return authRequest('DELETE', `/notifications/delete-notification/${encodeURIComponent(String(id).trim())}`);
  }
};
