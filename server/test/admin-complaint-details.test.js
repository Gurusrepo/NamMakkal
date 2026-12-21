import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';

const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'civicpulse-admin-media-test-'));
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_PATH: path.join(tempDirectory, 'admin-media.sqlite'),
  JWT_SECRET: 'admin-media-test-secret-long-enough',
  CORS_ORIGINS: 'http://localhost:3000',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SECRET_KEY: 'test-key',
  GEMINI_API_KEY: 'test-key',
  GEMINI_MODEL: 'gemini-3.5-flash-lite'
});

const { db, closeDatabase } = await import('../src/config/database.js');
const { migrateDatabase } = await import('../src/database/migrate.js');
migrateDatabase(db);
const { createAdminRouter } = await import('../src/modules/admin/admin.routes.js');
const { errorHandler } = await import('../src/middleware/errorHandler.js');

const complaintSignedKeys = [];
const repairSignedKeys = [];
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/admin', createAdminRouter({
  createComplaintReadUrl: async (key) => {
    complaintSignedKeys.push(key);
    return `signed:${key}`;
  },
  createRepairEvidenceReadUrl: async (key) => {
    repairSignedKeys.push(key);
    return `signed:${key}`;
  },
  createSupportAttachmentReadUrl: async (key) => `signed:${key}`
}));
app.use(errorHandler);

let server;
let baseUrl;
let issueId;
let assignmentEventId;
let beforeEvidenceId;
let afterEvidenceId;
let progressUpdateId;

function tokenFor(userId) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(userId),
    issuer: 'civicpulse-api',
    audience: 'civicpulse-client'
  });
}

async function request(pathname, userId) {
  return fetch(`${baseUrl}${pathname}`, {
    headers: { cookie: `civicpulse_token=${tokenFor(userId)}` }
  });
}

before(async () => {
  db.prepare(`INSERT INTO users(id,display_name,email,password_hash,role,email_verified)
    VALUES(1,'Admin','admin@example.test','hash','ADMIN',1),(2,'Citizen','citizen@example.test','hash','CITIZEN',1)`).run();
  issueId = Number(db.prepare('INSERT INTO civic_issues DEFAULT VALUES').run().lastInsertRowid);
  const complaintId = Number(db.prepare(`INSERT INTO complaints
    (user_id,civic_issue_id,title,description,address,latitude,longitude)
    VALUES(2,?,'Broken streetlight','A streetlight has been broken for several days.','North Street',12.1,77.2)`)
    .run(issueId).lastInsertRowid);
  db.prepare(`INSERT INTO complaint_media
    (complaint_id,uploader_id,object_key,media_type,mime_type,byte_size)
    VALUES(?,2,'complaints/private-photo.jpg','IMAGE','image/jpeg',128)`).run(complaintId);
  db.prepare(`INSERT INTO users(id,display_name,email,password_hash,role,email_verified,account_status)
    VALUES(3,'Officer','officer@example.test','hash','OFFICER',1,'ACTIVE')`).run();
  const wardId = Number(db.prepare(`INSERT INTO wards(code,name) VALUES('TEST-WARD','Test Ward')`).run().lastInsertRowid);
  const teamId = Number(db.prepare(`INSERT INTO ward_teams(ward_id,name,department)
    VALUES(?,'Test Team','Roads & Infrastructure')`).run(wardId).lastInsertRowid);
  db.prepare(`INSERT INTO ward_team_memberships(team_id,officer_user_id,added_by_admin_id)
    VALUES(?,3,1)`).run(teamId);
  db.prepare(`UPDATE civic_issues SET assigned_team_id=?,routing_department=? WHERE id=?`)
    .run(teamId, 'Roads & Infrastructure', issueId);
  assignmentEventId = Number(db.prepare(`INSERT INTO civic_issue_team_assignment_events
    (civic_issue_id,event_type,previous_team_id,team_id,approved_department,admin_user_id)
    VALUES(?,'ASSIGNED',NULL,?,?,'1')`).run(issueId, teamId, 'Roads & Infrastructure').lastInsertRowid);
  beforeEvidenceId = Number(db.prepare(`INSERT INTO civic_issue_repair_evidence
    (civic_issue_id,team_id,assignment_event_id,uploaded_by_officer_id,stage,object_key,mime_type,byte_size)
    VALUES(?,?,?,?,?,?,?,?)`).run(issueId, teamId, assignmentEventId, 3, 'BEFORE',
    'repair-evidence/before-photo.jpg', 'image/jpeg', 256).lastInsertRowid);
  db.prepare(`UPDATE civic_issues SET status='IN_PROGRESS' WHERE id=?`).run(issueId);
  db.prepare(`INSERT INTO civic_issue_work_events
    (civic_issue_id,event_type,team_id,assignment_event_id,officer_user_id,evidence_id,status_before,status_after)
    VALUES(?, 'STARTED', ?, ?, 3, NULL, 'OPEN', 'IN_PROGRESS')`).run(issueId, teamId, assignmentEventId);
  progressUpdateId = Number(db.prepare(`INSERT INTO civic_issue_progress_updates
    (civic_issue_id,team_id,assignment_event_id,officer_user_id,message)
    VALUES(?,?,?,?,?)`).run(issueId, teamId, assignmentEventId, 3,
    'Cleared debris and inspected the drain inlet.').lastInsertRowid);
  afterEvidenceId = Number(db.prepare(`INSERT INTO civic_issue_repair_evidence
    (civic_issue_id,team_id,assignment_event_id,uploaded_by_officer_id,stage,object_key,mime_type,byte_size)
    VALUES(?,?,?,?,?,?,?,?)`).run(issueId, teamId, assignmentEventId, 3, 'AFTER',
    'repair-evidence/after-photo.jpg', 'image/jpeg', 512).lastInsertRowid);
  db.prepare(`UPDATE civic_issues SET status='RESOLVED' WHERE id=?`).run(issueId);
  const completionEventId = Number(db.prepare(`INSERT INTO civic_issue_work_events
    (civic_issue_id,event_type,team_id,assignment_event_id,officer_user_id,evidence_id,status_before,status_after)
    VALUES(?, 'COMPLETED', ?, ?, 3, NULL, 'IN_PROGRESS', 'RESOLVED')`)
    .run(issueId, teamId, assignmentEventId).lastInsertRowid);
  db.prepare(`INSERT INTO civic_issue_resolutions
    (civic_issue_id,team_id,assignment_event_id,officer_user_id,completion_event_id,
      before_evidence_id,after_evidence_id,summary)
    VALUES(?,?,?,?,?,?,?,?)`).run(issueId, teamId, assignmentEventId, 3, completionEventId,
    beforeEvidenceId, afterEvidenceId, 'Cleared the drain and restored normal water flow.');
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  closeDatabase();
  fs.rmSync(tempDirectory, { recursive: true, force: true });
});

test('Admin issue detail returns linked report location and short-lived media URLs without citizen identity', async () => {
  const response = await request(`/api/admin/civic-issues/${issueId}`, 1);
  assert.equal(response.status, 200);
  const { issue } = await response.json();
  assert.equal(issue.linkedComplaints.length, 1);
  const [complaint] = issue.linkedComplaints;
  assert.equal(complaint.title, 'Broken streetlight');
  assert.equal(complaint.address, 'North Street');
  assert.deepEqual(complaint.location, { latitude: 12.1, longitude: 77.2, accuracyMeters: null });
  assert.deepEqual(complaint.media.map(({ url }) => url), ['signed:complaints/private-photo.jpg']);
  assert.doesNotMatch(JSON.stringify(complaint), /citizen@example\.test|user_id|uploader_id/);
  assert.deepEqual(complaintSignedKeys, ['complaints/private-photo.jpg']);
});

test('citizens cannot use the Admin issue detail endpoint to obtain media URLs', async () => {
  complaintSignedKeys.length = 0;
  repairSignedKeys.length = 0;
  const response = await request(`/api/admin/civic-issues/${issueId}`, 2);
  assert.equal(response.status, 403);
  assert.deepEqual(complaintSignedKeys, []);
  assert.deepEqual(repairSignedKeys, []);
});

test('Admin detail returns the AFTER resolution photo, completion details, and officer progress', async () => {
  complaintSignedKeys.length = 0;
  repairSignedKeys.length = 0;
  const response = await request(`/api/admin/civic-issues/${issueId}`, 1);
  assert.equal(response.status, 200);
  const { issue } = await response.json();

  assert.deepEqual(issue.linkedComplaints[0].media.map(({ url }) => url), [
    'signed:complaints/private-photo.jpg'
  ]);
  assert.equal(issue.resolutions.length, 1);
  const [resolution] = issue.resolutions;
  assert.equal(resolution.summary, 'Cleared the drain and restored normal water flow.');
  assert.equal(resolution.officer.name, 'Officer');
  assert.equal(resolution.beforeEvidence.id, beforeEvidenceId);
  assert.equal(resolution.afterEvidence.id, afterEvidenceId);
  assert.equal(resolution.afterEvidence.stage, 'AFTER');
  assert.equal(resolution.afterEvidence.url, 'signed:repair-evidence/after-photo.jpg');
  assert.equal(resolution.completion.statusBefore, 'IN_PROGRESS');
  assert.equal(resolution.completion.statusAfter, 'RESOLVED');

  assert.equal(issue.progressUpdates.length, 1);
  assert.equal(issue.progressUpdates[0].id, progressUpdateId);
  assert.equal(issue.progressUpdates[0].officerName, 'Officer');
  assert.equal(issue.progressUpdates[0].message, 'Cleared debris and inspected the drain inlet.');

  assert.equal(issue.currentTeamAssignment.teamName, 'Test Team');
  assert.deepEqual(issue.teamAssignmentHistory.map(event => event.eventType), ['ASSIGNED']);
  assert.deepEqual(complaintSignedKeys, ['complaints/private-photo.jpg']);
  assert.deepEqual(repairSignedKeys, [
    'repair-evidence/before-photo.jpg',
    'repair-evidence/after-photo.jpg'
  ]);
});
