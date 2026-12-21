import { get, patch } from './client.js';

export function listNotifications(params = {}) {
  return get('/notifications', params);
}

export function getUnreadNotificationCount() {
  return get('/notifications/unread-count');
}

export function markNotificationRead(id) {
  return patch(`/notifications/${id}/read`);
}

export function markAllNotificationsRead() {
  return patch('/notifications/read-all');
}
