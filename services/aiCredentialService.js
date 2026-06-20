const db = require('../config/db');
const { decrypt } = require('./aiCryptoService');

/** Platform supports ChatGPT (OpenAI) only */
const AI_PLATFORM_PROVIDER = 'openai';

async function resetDailyQuotasIfNeeded() {
  const today = new Date().toISOString().slice(0, 10);
  await db.execute(
    `UPDATE ai_credentials SET used_today = 0, quota_reset_at = ? WHERE quota_reset_at IS NULL OR quota_reset_at < ?`,
    [today, today]
  );
}

/**
 * Picks least-recently-used credential across providers (shuffle / load-balance).
 * Tries next credential on failure via markCredentialError.
 */
async function pickCredential({ feature = 'design_generate', providerCode = null } = {}) {
  await resetDailyQuotasIfNeeded();
  providerCode = AI_PLATFORM_PROVIDER;

  const params = [AI_PLATFORM_PROVIDER];
  let sql = `
    SELECT c.*, p.code AS provider_code, p.name AS provider_name, p.base_url, p.default_model, p.routing_strategy
    FROM ai_credentials c
    INNER JOIN ai_providers p ON p.id = c.provider_id
    WHERE p.code = ?
      AND c.is_active = 1 AND p.is_active = 1
      AND (c.daily_quota IS NULL OR c.used_today < c.daily_quota)
      AND c.error_count < 5
  `;

  if (feature) {
    sql += ` AND (p.capabilities IS NULL OR JSON_CONTAINS(p.capabilities, ?, '$'))`;
    params.push(JSON.stringify(feature));
  }

  sql += ' ORDER BY c.last_used_at ASC, RAND() LIMIT 1';

  const [rows] = await db.execute(sql, params);
  if (!rows.length) return null;

  const row = rows[0];
  return {
    id: row.id,
    providerId: row.provider_id,
    providerCode: row.provider_code,
    providerName: row.provider_name,
    label: row.label,
    baseUrl: row.base_url,
    model: row.model_override || row.default_model,
    orgId: row.org_id,
    apiKey: decrypt(row.api_key_encrypted)
  };
}

async function getCredentialById(id) {
  const [rows] = await db.execute(
    `SELECT c.*, p.code AS provider_code, p.name AS provider_name, p.base_url, p.default_model
     FROM ai_credentials c
     INNER JOIN ai_providers p ON p.id = c.provider_id
     WHERE c.id = ?`,
    [id]
  );
  if (!rows.length) return null;
  const row = rows[0];
  return {
    id: row.id,
    providerId: row.provider_id,
    providerCode: row.provider_code,
    providerName: row.provider_name,
    label: row.label,
    baseUrl: row.base_url,
    model: row.model_override || row.default_model,
    orgId: row.org_id,
    isActive: !!row.is_active,
    apiKey: decrypt(row.api_key_encrypted)
  };
}

async function markCredentialUsed(credentialId) {
  const today = new Date().toISOString().slice(0, 10);
  await db.execute(
    `UPDATE ai_credentials SET last_used_at = NOW(), used_today = used_today + 1, quota_reset_at = ?, error_count = 0 WHERE id = ?`,
    [today, credentialId]
  );
}

async function markCredentialError(credentialId, increment = 1) {
  await db.execute(
    `UPDATE ai_credentials SET error_count = error_count + ?, last_error_at = NOW() WHERE id = ?`,
    [increment, credentialId]
  );
}

async function logUsage({ credentialId, feature, customerId, status, latencyMs, tokensIn, tokensOut, message }) {
  try {
    await db.execute(
      `INSERT INTO ai_credential_usage (credential_id, feature_code, customer_id, status, latency_ms, tokens_in, tokens_out, message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [credentialId, feature, customerId || null, status, latencyMs || null, tokensIn || null, tokensOut || null, message || null]
    );
  } catch (e) {
    console.warn('ai usage log failed', e.message);
  }
}

module.exports = {
  pickCredential,
  getCredentialById,
  markCredentialUsed,
  markCredentialError,
  logUsage,
  resetDailyQuotasIfNeeded
};
