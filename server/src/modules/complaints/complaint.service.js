import { db } from '../../config/database.js';
import { createReadUrl, deleteObject, uploadComplaintImage } from '../../services/objectStorage.js';
import { generateCandidatesForComplaint } from '../admin/duplicate.service.js';

// ==========================================
// DATABASE STATEMENTS
// ==========================================

const insertCivicIssue = db.prepare('INSERT INTO civic_issues DEFAULT VALUES');
const insertComplaint = db.prepare(`
  INSERT INTO complaints (user_id, civic_issue_id, title, description, address, latitude, longitude, location_accuracy_meters)
  VALUES (@userId, @civicIssueId, @title, @description, @address, @latitude, @longitude, @locationAccuracyMeters)
`);
const insertMedia = db.prepare(`
  INSERT INTO complaint_media (complaint_id, uploader_id, object_key, media_type, mime_type, byte_size)
  VALUES (@complaintId, @uploaderId, @objectKey, 'IMAGE', @mimeType, @byteSize)
`);
const insertAiAssessment = db.prepare(`
  INSERT INTO complaint_ai_assessments (complaint_id, status)
  VALUES (?, 'PENDING')
`);
const findOwnedComplaint = db.prepare(`
  SELECT c.id, c.user_id, c.civic_issue_id, c.title, c.description, c.address, c.latitude, c.longitude,
         c.location_accuracy_meters, c.status, c.created_at, c.updated_at,
         i.status AS civic_issue_status,
         (SELECT COUNT(*) FROM complaints linked WHERE linked.civic_issue_id = c.civic_issue_id) AS issue_report_count
  FROM complaints c
  LEFT JOIN civic_issues i ON i.id = c.civic_issue_id
  WHERE c.id = ? AND c.user_id = ?
`);
const findMediaById = db.prepare(`
  SELECT id, media_type, mime_type, byte_size, created_at
  FROM complaint_media WHERE id = ?
`);

// ==========================================
// COMPLAINT CREATION
// ==========================================

/**
 * Writes the civic issue, complaint, media, and pending assessment in one transaction.
 *
 * @param {Object} data - Complaint, file, and uploaded object-key data.
 * @returns {{ complaint: Object, media: Object }} Created database rows.
 *
 * @sideeffect Writes complaint records to SQLite.
 */
export const createComplaintTransaction = db.transaction((data) => {
  const civicIssueId = Number(insertCivicIssue.run().lastInsertRowid);
  const result = insertComplaint.run({
    userId: data.userId,
    civicIssueId,
    title: data.fields.title,
    description: data.fields.description,
    address: data.fields.address,
    latitude: data.fields.latitude,
    longitude: data.fields.longitude,
    locationAccuracyMeters: data.fields.location_accuracy_meters ?? null
  });
  const complaintId = Number(result.lastInsertRowid);
  const mediaResult = insertMedia.run({
    complaintId,
    uploaderId: data.userId,
    objectKey: data.objectKey,
    mimeType: data.file.verifiedMimeType,
    byteSize: data.file.size
  });
  insertAiAssessment.run(complaintId);
  return {
    complaint: findOwnedComplaint.get(complaintId, data.userId),
    media: findMediaById.get(Number(mediaResult.lastInsertRowid))
  };
});

/**
 * Maps a database complaint row to the public API shape.
 *
 * @param {Object} row - Complaint database row.
 * @returns {Object} Public complaint fields.
 */
function mapComplaint(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    address: row.address ?? null,
    latitude: row.latitude,
    longitude: row.longitude,
    locationAccuracyMeters: row.location_accuracy_meters,
    civicIssueId: row.civic_issue_id,
    issueStatus: row.civic_issue_status,
    reportCount: row.issue_report_count,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Maps a database media row to the public API shape.
 *
 * @param {Object} row - Complaint media database row.
 * @returns {Object} Public media metadata.
 */
function mapMedia(row) {
  return {
    id: row.id,
    mediaType: row.media_type,
    mimeType: row.mime_type,
    byteSize: row.byte_size,
    createdAt: row.created_at
  };
}

/**
 * Creates a complaint and its media record, then starts duplicate-candidate generation.
 *
 * @param {number} userId - Authenticated citizen identifier.
 * @param {Object} fields - Validated complaint fields.
 * @param {Object} file - Verified uploaded complaint image.
 * @returns {Promise<Object>} The created complaint and media metadata.
 * @throws {Error} If upload or database creation fails.
 *
 * @sideeffect Uploads an image to Supabase and writes complaint records to SQLite.
 */
export async function createComplaint(userId, fields, file) {
  let objectKey;
  try {
    objectKey = await uploadComplaintImage({
      buffer: file.buffer,
      size: file.size,
      mimeType: file.verifiedMimeType
    });
    const { complaint: row, media: mediaRow } = createComplaintTransaction({
      userId,
      fields,
      file,
      objectKey
    });
    try { generateCandidatesForComplaint(row.id); }
    catch (error) { console.error('Duplicate candidate generation failed:', error?.code ?? error?.name ?? 'Error'); }
    return {
      ...mapComplaint(row),
      media: [mapMedia(mediaRow)]
    };
  } catch (error) {
    if (objectKey) {
      try {
        await deleteObject(objectKey);
      } catch {
        console.error('Complaint media rollback cleanup failed');
      }
    }
    // The database transaction rolls back both records when either insert fails.
    throw error;
  }
}

// ==========================================
// COMPLAINT READS
// ==========================================

/**
 * Lists complaints owned by a citizen with pagination.
 *
 * @param {number} userId - Authenticated citizen identifier.
 * @param {{ limit: number, offset: number }} pagination - Pagination values.
 * @returns {{ items: Object[], pagination: Object }} Complaint list and pagination metadata.
 */
export function listComplaints(userId, { limit, offset }) {
  const rows = db.prepare(`
    SELECT c.id, c.title, c.description, c.address, c.latitude, c.longitude, c.location_accuracy_meters,
           c.civic_issue_id, c.status, c.created_at, c.updated_at,
           i.status AS civic_issue_status,
           (SELECT COUNT(*) FROM complaints linked WHERE linked.civic_issue_id = c.civic_issue_id) AS issue_report_count,
           (SELECT COUNT(*) FROM complaint_media m WHERE m.complaint_id = c.id) AS media_count
    FROM complaints c
    LEFT JOIN civic_issues i ON i.id = c.civic_issue_id
    WHERE c.user_id = ?
    ORDER BY c.created_at DESC, c.id DESC
    LIMIT ? OFFSET ?
  `).all(userId, limit + 1, offset);
  const hasMore = rows.length > limit;
  return {
    items: rows.slice(0, limit).map((row) => ({
      ...mapComplaint(row),
      reportCount: row.issue_report_count,
      mediaCount: row.media_count
    })),
    pagination: { limit, offset, hasMore }
  };
}

/**
 * Calculates complaint status totals for a citizen.
 *
 * @param {number} userId - Authenticated citizen identifier.
 * @returns {{ total: number, open: number, inProgress: number, resolved: number }} Status totals.
 */
export function getComplaintSummary(userId) {
  const row = db.prepare(`
    SELECT COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN i.status = 'OPEN' THEN 1 ELSE 0 END), 0) AS open,
      COALESCE(SUM(CASE WHEN i.status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0) AS in_progress,
      COALESCE(SUM(CASE WHEN i.status = 'RESOLVED' THEN 1 ELSE 0 END), 0) AS resolved
    FROM complaints c
    LEFT JOIN civic_issues i ON i.id = c.civic_issue_id
    WHERE c.user_id = ?
  `).get(userId);
  return {
    total: row.total,
    open: row.open,
    inProgress: row.in_progress,
    resolved: row.resolved
  };
}

/**
 * Retrieves one owned complaint and creates signed URLs for its media.
 *
 * @param {number} userId - Authenticated citizen identifier.
 * @param {number} complaintId - Complaint identifier.
 * @returns {Promise<Object|null>} Complaint details, or null when it is not owned by the citizen.
 *
 * @sideeffect Creates short-lived Supabase signed URLs.
 */
export async function getComplaint(userId, complaintId) {
  const row = findOwnedComplaint.get(complaintId, userId);
  if (!row) return null;
  const mediaRows = db.prepare(`
    SELECT id, object_key, media_type, mime_type, byte_size, created_at
    FROM complaint_media WHERE complaint_id = ? ORDER BY created_at, id
  `).all(row.id);
  const media = await Promise.all(mediaRows.map(async (item) => ({
    ...mapMedia(item),
    url: await createReadUrl(item.object_key, item.mime_type)
  })));
  return { ...mapComplaint(row), media };
}

/**
 * Builds the citizen-visible timeline for one owned complaint.
 *
 * @param {number} userId - Authenticated citizen identifier.
 * @param {number} complaintId - Complaint identifier.
 * @returns {{ items: Object[] }|null} Timeline events, or null when the complaint is not owned.
 */
export function getComplaintTimeline(userId, complaintId) {
  const complaint = db.prepare(`SELECT id,civic_issue_id,created_at
    FROM complaints WHERE id=? AND user_id=?`).get(complaintId, userId);
  if (!complaint) return null;

  const events = [{
    id: `complaint-${complaint.id}`,
    eventType: 'REPORT_SUBMITTED',
    createdAt: complaint.created_at,
    order: 0
  }];

  const workEvents = db.prepare(`SELECT id,event_type,status_after,created_at
    FROM civic_issue_work_events
    WHERE civic_issue_id=? AND event_type IN ('STARTED','COMPLETED')
    ORDER BY created_at,id`).all(complaint.civic_issue_id);
  for (const event of workEvents) {
    events.push({
      id: `work-${event.id}`,
      eventType: event.event_type === 'STARTED' ? 'WORK_STARTED' : 'ISSUE_RESOLVED',
      status: event.status_after,
      createdAt: event.created_at,
      order: 1
    });
  }

  const verification = db.prepare(`SELECT id,decision,created_at
    FROM civic_issue_resolution_verifications
    WHERE civic_issue_id=? AND citizen_user_id=?`).get(complaint.civic_issue_id, userId);
  if (verification) {
    events.push({
      id: `verification-${verification.id}`,
      eventType: verification.decision === 'CONFIRM' ? 'RESOLUTION_CONFIRMED' : 'RESOLUTION_DISPUTED',
      createdAt: verification.created_at,
      order: 2
    });
  }

  const review = db.prepare(`SELECT id,decision,status_after,reviewed_at
    FROM civic_issue_dispute_reviews WHERE civic_issue_id=?`).get(complaint.civic_issue_id);
  if (review) {
    events.push({
      id: `review-${review.id}`,
      eventType: 'DISPUTE_REVIEWED',
      decision: review.decision,
      status: review.status_after,
      createdAt: review.reviewed_at,
      order: 3
    });
  }

  events.sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt) ||
    left.order - right.order || left.id.localeCompare(right.id));
  return { items: events.map(({ order, ...event }) => event) };
}
