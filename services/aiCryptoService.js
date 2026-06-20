const crypto = require('crypto');

const ALGO = 'aes-256-gcm';
const IV_LEN = 12;

function getEncryptionKey() {
  const raw = process.env.AI_ENCRYPTION_KEY || process.env.JWT_KEY || '';
  if (!raw || raw.length < 16) {
    throw new Error('AI_ENCRYPTION_KEY or JWT_KEY must be set (min 16 chars) for credential encryption');
  }
  return crypto.createHash('sha256').update(raw).digest();
}

function encrypt(plainText) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

function decrypt(payload) {
  if (!payload) return '';
  const parts = String(payload).split(':');
  if (parts.length !== 3) return '';
  const key = getEncryptionKey();
  const iv = Buffer.from(parts[0], 'base64');
  const tag = Buffer.from(parts[1], 'base64');
  const data = Buffer.from(parts[2], 'base64');
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

function hintFromKey(key) {
  const s = String(key || '').trim();
  if (s.length <= 4) return '****';
  return `••••${s.slice(-4)}`;
}

module.exports = { encrypt, decrypt, hintFromKey };
