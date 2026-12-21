import { get, post } from './client.js';

export function listComplaints(params = {}) { return get('/complaints', params); }
export function getComplaintSummary() { return get('/complaints/summary'); }
export function getComplaint(id) { return get(`/complaints/${id}`); }
export function getComplaintTimeline(id) { return get(`/complaints/${id}/timeline`); }
export function getAiAssessment(id) { return get(`/complaints/${id}/ai-assessment`); }

export function refreshAiAssessment(id) {
  return post(`/complaints/${id}/ai-assessment/refresh`);
}

export function getResolution(id) { return get(`/complaints/${id}/resolution`); }
export function submitResolutionVerification(id, payload) {
  return post(`/complaints/${id}/resolution-verification`, payload);
}
export function createComplaint({ photo, onUploadProgress, ...fields }) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) form.append(key, String(value));
  });
  if (photo) form.append('photo', photo);
  return post('/complaints', form, onUploadProgress ? { onUploadProgress } : undefined);
}
