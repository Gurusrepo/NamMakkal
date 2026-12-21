import { get, post } from './client.js';
const issuePath = (id) => `/officer/civic-issues/${id}`;

export function getOfficerDashboard() { return get('/officer/dashboard'); }
export function getOfficerProfile() { return get('/officer/profile'); }
export function listCivicIssues(params = {}) { return get('/officer/civic-issues', params); }
export function getCivicIssue(id) { return get(issuePath(id)); }
export function getCivicIssueTimeline(id) { return get(`${issuePath(id)}/timeline`); }
export function recordInspection(id, findings) {
  return post(`${issuePath(id)}/inspections`, { findings });
}
export function submitActionPlan(id, { description, steps }) {
  return post(`${issuePath(id)}/action-plans`, { description, steps });
}
export function recordProgressUpdate(id, message) {
  return post(`${issuePath(id)}/progress-updates`, { message });
}
export function startWork(id) { return post(`${issuePath(id)}/start`); }
export function listRepairEvidence(id) { return get(`${issuePath(id)}/repair-evidence`); }
export function uploadRepairEvidence(id, { photo, stage }) {
  const form = new FormData();
  form.append('photo', photo);
  form.append('stage', stage);
  return post(`${issuePath(id)}/repair-evidence`, form);
}
export function completeWork(id, summary) {
  return post(`${issuePath(id)}/complete`, { summary });
}
