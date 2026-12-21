import { get, post } from './client.js';

export function listAnnouncements(params = {}) {
  return get('/announcements', params);
}

export function getAnnouncement(id) {
  return get(`/announcements/${id}`);
}

export function listAdminAnnouncements(params = {}) {
  return get('/admin/announcements', params);
}

export function publishAnnouncement(payload) {
  return post('/admin/announcements', payload);
}
