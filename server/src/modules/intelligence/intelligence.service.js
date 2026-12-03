import { db } from '../../config/database.js';

export function getOwnedAssessment(userId, complaintId) {
  const row = db.prepare(`
    SELECT a.*
    FROM complaint_ai_assessments a
    JOIN complaints c ON c.id = a.complaint_id
    WHERE c.id = ? AND c.user_id = ?
    ORDER BY a.created_at DESC, a.id DESC
    LIMIT 1
  `).get(complaintId, userId);
  if (!row) return null;
  const result = { status: row.status, createdAt: row.created_at, updatedAt: row.updated_at };
  if (row.status === 'SUCCEEDED') {
    let riskFactors = [];
    if (row.risk_factors) {
      try {
        const parsed = JSON.parse(row.risk_factors);
        riskFactors = Array.isArray(parsed) ? parsed : [];
      } catch {
        riskFactors = [];
      }
    }
    Object.assign(result, {
      category: row.category,
      department: row.department,
      severity: row.severity,
      severity_reason: row.severity_reason,
      risk_factors: riskFactors,
      confidence: row.confidence,
      human_review_required: Boolean(row.human_review_required),
      human_review_reason: row.human_review_reason
    });
  }
  if (row.status === 'FAILED') {
    result.errorCode = row.error_code;
    result.message = row.error_code === 'PROVIDER_UNCONFIGURED'
      ? 'AI assessment is unavailable because the provider is not configured.'
      : row.error_code === 'PROVIDER_RATE_LIMITED'
        ? 'The AI provider is temporarily rate limited. Please try again later.'
        : row.error_code === 'PROVIDER_TIMEOUT'
          ? 'The AI provider timed out. Please try again.'
          : 'AI assessment could not be completed.';
  }
  return result;
}


const findOwnedComplaintForRefresh = db.prepare(`
  SELECT id
  FROM complaints
  WHERE id = ? AND user_id = ?
`);

const findLatestAssessmentForRefresh = db.prepare(`
  SELECT id, status
  FROM complaint_ai_assessments
  WHERE complaint_id = ?
  ORDER BY created_at DESC, id DESC
  LIMIT 1
`);

const insertRefreshedAssessment = db.prepare(`
  INSERT INTO complaint_ai_assessments (complaint_id, status)
  VALUES (?, 'PENDING')
`);

const findAssessmentById = db.prepare(`
  SELECT id, status, created_at, updated_at
  FROM complaint_ai_assessments
  WHERE id = ?
`);

const refreshAssessmentTransaction = db.transaction((userId, complaintId) => {
  const complaint = findOwnedComplaintForRefresh.get(complaintId, userId);

  if (!complaint) return null;

  const latest = findLatestAssessmentForRefresh.get(complaintId);

  if (latest && ['PENDING', 'PROCESSING'].includes(latest.status)) {
    const error = new Error('An AI assessment is already pending or processing.');
    error.status = 409;
    error.code = 'ASSESSMENT_ALREADY_IN_PROGRESS';
    throw error;
  }

  const result = insertRefreshedAssessment.run(complaintId);

  const assessment = findAssessmentById.get(Number(result.lastInsertRowid));

  return {
    id: assessment.id,
    status: assessment.status,
    createdAt: assessment.created_at,
    updatedAt: assessment.updated_at
  };
});

export function refreshOwnedAssessment(userId, complaintId) {
  return refreshAssessmentTransaction.immediate(
    userId,
    Number(complaintId)
  );
}
