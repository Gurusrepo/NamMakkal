import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

const BUCKET_NAME = 'civicpulse-media';
const SIGNED_URL_TTL_SECONDS = 300;
const extensionsByMimeType = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
});

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  }
});

// ==========================================
// IMAGE UPLOADS
// ==========================================

export async function uploadComplaintImage(file) {
  return uploadImage(file, 'complaints');
}

export async function uploadRepairEvidenceImage(file) {
  return uploadImage(file, 'repair-evidence');
}

export async function uploadProfileImage(file) {
  return uploadImage(file, 'profile-images');
}

export async function uploadSupportAttachment(file) {
  return uploadImage(file, 'support-attachments');
}

/**
 * Uploads an image to the configured Supabase bucket under the supplied object prefix.
 *
 * @param {{ buffer: Buffer, mimeType: string }} file - Verified image data.
 * @param {string} prefix - Storage object prefix.
 * @returns {Promise<string>} The newly created storage object key.
 * @throws {Error} If the MIME type is unsupported or Supabase rejects the upload.
 */
async function uploadImage(file, prefix) {
  const extension = extensionsByMimeType[file.mimeType];
  if (!extension) {
    const error = new Error('Unsupported image format');
    error.status = 415;
    throw error;
  }

  const objectKey = `${prefix}/${randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(objectKey, file.buffer, {
      contentType: file.mimeType,
      upsert: false
    });

  if (error) throw new Error('Cloud media storage operation failed');
  return objectKey;
}

// ==========================================
// SIGNED READ URLs
// ==========================================

/**
 * Creates a short-lived signed URL for an existing storage object.
 *
 * @param {string} objectKey - Storage object key.
 * @param {string} mimeType - Stored MIME type.
 * @returns {Promise<string>} A temporary signed URL.
 * @throws {Error} If the MIME type or object is invalid.
 */
export async function createReadUrl(objectKey, mimeType) {
  if (!extensionsByMimeType[mimeType]) {
    console.error('Unsupported stored media MIME type:', mimeType);
    throw new Error('Stored complaint media has an unsupported format');
  }

  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .createSignedUrl(objectKey, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    console.error('Supabase signed URL generation failed:', {
      message: error?.message,
      statusCode: error?.statusCode,
      name: error?.name,
      hasSignedUrl: Boolean(data?.signedUrl)
    });

    throw new Error('Cloud media URL generation failed');
  }

  return data.signedUrl;
}

/**
 * Creates a signed URL for citizen complaint media.
 *
 * @param {string} objectKey - Complaint media object key.
 * @param {string} mimeType - Stored MIME type.
 * @returns {Promise<string>} A temporary signed URL.
 */
export async function createComplaintReadUrl(objectKey, mimeType) {
  if (!objectKey.startsWith('complaints/')) throw new Error('Invalid complaint media object key');
  return createReadUrl(objectKey, mimeType);
}

/**
 * Creates a signed URL for officer repair evidence.
 *
 * @param {string} objectKey - Repair evidence object key.
 * @param {string} mimeType - Stored MIME type.
 * @returns {Promise<string>} A temporary signed URL.
 */
export async function createRepairEvidenceReadUrl(objectKey, mimeType) {
  if (!objectKey.startsWith('repair-evidence/')) throw new Error('Invalid repair evidence object key');
  return createReadUrl(objectKey, mimeType);
}

// ==========================================
// OBJECT CLEANUP
// ==========================================

/**
 * Deletes one or more storage objects from the configured bucket.
 *
 * @param {string} objectKey - Storage object key.
 * @returns {Promise<void>}
 * @throws {Error} If Supabase rejects deletion.
 */
export async function deleteObject(objectKey) {
  const { error } = await supabase.storage.from(BUCKET_NAME).remove([objectKey]);
  if (error) throw new Error('Cloud media cleanup failed');
}

export async function deleteRepairEvidenceObject(objectKey) {
  if (!objectKey.startsWith('repair-evidence/')) throw new Error('Invalid repair evidence object key');
  return deleteObject(objectKey);
}

export async function createProfileImageReadUrl(objectKey, mimeType) {
  if (!objectKey.startsWith('profile-images/')) throw new Error('Invalid profile image object key');
  return createReadUrl(objectKey, mimeType);
}

export async function deleteProfileImageObject(objectKey) {
  if (!objectKey.startsWith('profile-images/')) throw new Error('Invalid profile image object key');
  return deleteObject(objectKey);
}

export async function createSupportAttachmentReadUrl(objectKey, mimeType) {
  if (!objectKey.startsWith('support-attachments/')) throw new Error('Invalid support attachment object key');
  return createReadUrl(objectKey, mimeType);
}

export async function deleteSupportAttachment(objectKey) {
  if (!objectKey.startsWith('support-attachments/')) throw new Error('Invalid support attachment object key');
  return deleteObject(objectKey);
}
