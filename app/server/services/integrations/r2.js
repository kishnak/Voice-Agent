// server/services/integrations/r2.js — call-recording vault (AWS S3 Mumbai ap-south-1 primary, R2 fallback)
import { config, isReal } from '../../config.js';

const recordingKey = (tenantSlug, callId) => {
  const d = new Date();
  return `${tenantSlug}/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${callId}.mp3`;
};

async function getStorageBackend() {
  if (isReal('s3')) {
    const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = await import('@aws-sdk/client-s3');
    const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
    const client = new S3Client({
      region: config.s3.region || 'ap-south-1',
      credentials: { accessKeyId: config.s3.accessKeyId, secretAccessKey: config.s3.secretAccessKey },
    });
    return {
      provider: 's3-mumbai',
      bucket: config.s3.bucket,
      client,
      PutObjectCommand,
      GetObjectCommand,
      DeleteObjectCommand,
      getSignedUrl,
    };
  }
  if (isReal('r2')) {
    const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = await import('@aws-sdk/client-s3');
    const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
    const client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.r2.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: config.r2.accessKeyId, secretAccessKey: config.r2.secretAccessKey },
    });
    return {
      provider: 'r2',
      bucket: config.r2.bucket,
      client,
      PutObjectCommand,
      GetObjectCommand,
      DeleteObjectCommand,
      getSignedUrl,
    };
  }
  return null;
}

export async function putRecording({ tenantSlug, callId, buffer, contentType = 'audio/mpeg' }) {
  const key = recordingKey(tenantSlug, callId);
  try {
    const storage = await getStorageBackend();
    if (storage) {
      await storage.client.send(
        new storage.PutObjectCommand({ Bucket: storage.bucket, Key: key, Body: buffer, ContentType: contentType })
      );
      return { provider: storage.provider, key, url: await signedUrl(key) };
    }
  } catch (err) {
    if (String(err?.message).includes('Cannot find package')) {
      console.warn('[storage] @aws-sdk/client-s3 not installed — install it to enable real uploads.');
      return { provider: 'storage-uninstalled', key, url: null };
    }
    throw err;
  }
  return { provider: 'mock', key, url: `mock://recordings/${key}` };
}

/** Pull a remote recording URL (e.g. VoiceLink 30-day URL) into our Mumbai S3/R2 vault immediately. */
export async function archiveRemoteRecording({ tenantSlug, callId, sourceUrl }) {
  if (!sourceUrl || String(sourceUrl).startsWith('mock://')) {
    return { provider: 'mock', key: null, url: sourceUrl || null };
  }
  const res = await fetch(sourceUrl);
  if (!res.ok) throw new Error(`Failed to fetch recording from upstream: HTTP ${res.status}`);
  const arrBuf = await res.arrayBuffer();
  const contentType = res.headers.get('content-type') || 'audio/mpeg';
  return putRecording({ tenantSlug, callId, buffer: Buffer.from(arrBuf), contentType });
}

/** Signed URL that expires (DPDP & security: recordings via signed URLs only). */
export async function signedUrl(key, expiresIn = 3600) {
  if (!key) return null;
  try {
    const storage = await getStorageBackend();
    if (storage) {
      return await storage.getSignedUrl(
        storage.client,
        new storage.GetObjectCommand({ Bucket: storage.bucket, Key: key }),
        { expiresIn }
      );
    }
  } catch {
    return `mock://recordings/${key}`;
  }
  return `mock://recordings/${key}`;
}

/** Actual object deletion in S3/R2 when Admin approves a non-held DPDP erasure request. */
export async function deleteRecording(key) {
  if (!key) return { deleted: false, reason: 'no_key' };
  const storage = await getStorageBackend();
  if (!storage) {
    return { deleted: true, provider: 'mock', key };
  }
  await storage.client.send(new storage.DeleteObjectCommand({ Bucket: storage.bucket, Key: key }));
  return { deleted: true, provider: storage.provider, key };
}
