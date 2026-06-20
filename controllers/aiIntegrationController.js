const db = require('../config/db');

/** Platform supports ChatGPT (OpenAI) only */
const AI_PLATFORM_PROVIDER = 'openai';
const { encrypt, hintFromKey } = require('../services/aiCryptoService');
const {
  pickCredential,
  getCredentialById,
  markCredentialUsed,
  markCredentialError,
  logUsage
} = require('../services/aiCredentialService');
const { normalizeAiDesign, getSchemaDocumentation } = require('../services/aiDesignSchemaService');
const { generateDesignJson, chatCompletion, testCredentialConnection } = require('../services/aiProviderClient');

function mapCryptoError(e) {
  const msg = String(e?.message || '');
  if (msg.includes('AI_ENCRYPTION_KEY') || msg.includes('JWT_KEY')) {
    return 'Server encryption is not configured. Ask your developer to set AI_ENCRYPTION_KEY (min 16 characters) in API/.env and restart the API server.';
  }
  return msg || 'Request failed';
}

function ok(res, data, message) {
  return res.json({ success: true, message: message || 'OK', data });
}

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function resolveCustomerId(req) {
  if (req.userDetails?.type === 'Customer') {
    return req.userDetails.data?.id ?? null;
  }
  return req.userDetails?.data?.customerId ?? null;
}

function paginationParams(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(10, parseInt(query.limit, 10) || 20));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function mapCredentialRow(row) {
  return {
    id: row.id,
    providerId: row.provider_id,
    label: row.label,
    apiKeyHint: row.api_key_hint,
    orgId: row.org_id,
    modelOverride: row.model_override,
    weight: row.weight,
    priority: row.priority,
    dailyQuota: row.daily_quota,
    usedToday: row.used_today,
    lastUsedAt: row.last_used_at,
    errorCount: row.error_count,
    isActive: !!row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// ── Providers ──────────────────────────────────────────────

exports.listProviders = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT p.*, (SELECT COUNT(*) FROM ai_credentials c WHERE c.provider_id = p.id AND c.is_active = 1) AS active_credentials
       FROM ai_providers p
       WHERE p.code = ?
       ORDER BY p.sort_order ASC, p.id ASC`,
      [AI_PLATFORM_PROVIDER]
    );
    const data = rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      baseUrl: r.base_url,
      defaultModel: r.default_model,
      capabilities: r.capabilities ? JSON.parse(r.capabilities) : [],
      routingStrategy: r.routing_strategy,
      isActive: !!r.is_active,
      sortOrder: r.sort_order,
      activeCredentials: r.active_credentials
    }));
    return ok(res, data);
  } catch (e) {
    console.error('listProviders', e);
    return fail(res, 500, e.message);
  }
};

exports.updateProvider = async (req, res) => {
  try {
    const { id } = req.params;
    const [providerRows] = await db.execute('SELECT code FROM ai_providers WHERE id = ? LIMIT 1', [id]);
    if (!providerRows.length || providerRows[0].code !== AI_PLATFORM_PROVIDER) {
      return fail(res, 404, 'Only ChatGPT (OpenAI) is supported');
    }
    const { name, baseUrl, defaultModel, capabilities, routingStrategy, isActive, sortOrder } = req.body;
    await db.execute(
      `UPDATE ai_providers SET
        name = COALESCE(?, name),
        base_url = COALESCE(?, base_url),
        default_model = COALESCE(?, default_model),
        capabilities = COALESCE(?, capabilities),
        routing_strategy = COALESCE(?, routing_strategy),
        is_active = COALESCE(?, is_active),
        sort_order = COALESCE(?, sort_order)
       WHERE id = ?`,
      [
        name ?? null,
        baseUrl ?? null,
        defaultModel ?? null,
        capabilities ? JSON.stringify(capabilities) : null,
        routingStrategy ?? null,
        isActive == null ? null : isActive ? 1 : 0,
        sortOrder ?? null,
        id
      ]
    );
    return ok(res, null, 'Provider updated');
  } catch (e) {
    console.error('updateProvider', e);
    return fail(res, 500, e.message);
  }
};

// ── Credentials ────────────────────────────────────────────

exports.listCredentials = async (req, res) => {
  try {
    const { providerId } = req.query;
    const params = [];
    let sql = `SELECT c.*, p.code AS provider_code, p.name AS provider_name
               FROM ai_credentials c
               INNER JOIN ai_providers p ON p.id = c.provider_id
               WHERE p.code = ?`;
    params.push(AI_PLATFORM_PROVIDER);
    if (providerId) {
      sql += ' AND c.provider_id = ?';
      params.push(providerId);
    }
    sql += ' ORDER BY c.priority DESC, c.id ASC';
    const [rows] = await db.execute(sql, params);
    return ok(res, rows.map(mapCredentialRow));
  } catch (e) {
    console.error('listCredentials', e);
    return fail(res, 500, e.message);
  }
};

exports.createCredential = async (req, res) => {
  try {
    const { providerId, label, apiKey, orgId, modelOverride, weight, priority, dailyQuota, isActive } = req.body;
    if (!providerId || !label || !apiKey) {
      return fail(res, 400, 'providerId, label and apiKey are required');
    }
    const [providerRows] = await db.execute('SELECT code FROM ai_providers WHERE id = ? LIMIT 1', [providerId]);
    if (!providerRows.length || providerRows[0].code !== AI_PLATFORM_PROVIDER) {
      return fail(res, 400, 'Only ChatGPT (OpenAI) API keys are supported');
    }
    const [result] = await db.execute(
      `INSERT INTO ai_credentials
        (provider_id, label, api_key_encrypted, api_key_hint, org_id, model_override, weight, priority, daily_quota, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        providerId,
        label,
        encrypt(apiKey),
        hintFromKey(apiKey),
        orgId || null,
        modelOverride || null,
        weight ?? 1,
        priority ?? 0,
        dailyQuota ?? null,
        isActive === false ? 0 : 1
      ]
    );
    return ok(res, { id: result.insertId }, 'Credential added');
  } catch (e) {
    console.error('createCredential', e);
    return fail(res, 500, mapCryptoError(e));
  }
};

exports.updateCredential = async (req, res) => {
  try {
    const { id } = req.params;
    const { label, apiKey, orgId, modelOverride, weight, priority, dailyQuota, isActive } = req.body;

    const fields = [];
    const params = [];
    if (label != null) { fields.push('label = ?'); params.push(label); }
    if (apiKey) { fields.push('api_key_encrypted = ?'); params.push(encrypt(apiKey)); fields.push('api_key_hint = ?'); params.push(hintFromKey(apiKey)); }
    if (orgId !== undefined) { fields.push('org_id = ?'); params.push(orgId || null); }
    if (modelOverride !== undefined) { fields.push('model_override = ?'); params.push(modelOverride || null); }
    if (weight != null) { fields.push('weight = ?'); params.push(weight); }
    if (priority != null) { fields.push('priority = ?'); params.push(priority); }
    if (dailyQuota !== undefined) { fields.push('daily_quota = ?'); params.push(dailyQuota); }
    if (isActive != null) { fields.push('is_active = ?'); params.push(isActive ? 1 : 0); }
    if (!fields.length) return fail(res, 400, 'Nothing to update');

    params.push(id);
    await db.execute(`UPDATE ai_credentials SET ${fields.join(', ')} WHERE id = ?`, params);
    return ok(res, null, 'Credential updated');
  } catch (e) {
    console.error('updateCredential', e);
    return fail(res, 500, mapCryptoError(e));
  }
};

exports.deleteCredential = async (req, res) => {
  try {
    await db.execute('DELETE FROM ai_credentials WHERE id = ?', [req.params.id]);
    return ok(res, null, 'Credential deleted');
  } catch (e) {
    console.error('deleteCredential', e);
    return fail(res, 500, e.message);
  }
};

exports.testCredential = async (req, res) => {
  const started = Date.now();
  let credential = null;
  try {
    credential = await getCredentialById(req.params.id);
    if (!credential) {
      return fail(res, 404, 'API key not found');
    }
    if (!credential.apiKey) {
      return fail(res, 400, 'Could not decrypt API key. Check AI_ENCRYPTION_KEY in API/.env.');
    }

    const result = await testCredentialConnection(credential);

    await logUsage({
      credentialId: credential.id,
      feature: 'credential_test',
      status: 'success',
      latencyMs: result.latencyMs || Date.now() - started,
      message: result.message
    });

    return ok(res, {
      ok: true,
      label: credential.label,
      provider: credential.providerCode,
      model: result.model || credential.model,
      method: result.method,
      latencyMs: result.latencyMs || Date.now() - started,
      message: result.message || 'API key is valid'
    }, 'Key test passed');
  } catch (e) {
    console.error('testCredential', e);
    let msg = e?.response?.data?.error?.message || e?.message || 'Key test failed';
    if (String(msg).includes('AI_ENCRYPTION_KEY') || String(msg).includes('JWT_KEY')) {
      msg = mapCryptoError(e);
    }
    if (credential?.id) {
      await logUsage({
        credentialId: credential.id,
        feature: 'credential_test',
        status: 'error',
        latencyMs: Date.now() - started,
        message: msg
      });
    }
    return fail(res, 502, msg);
  }
};

exports.getSchema = async (req, res) => {
  return ok(res, getSchemaDocumentation());
};

exports.getRoutingStats = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT c.id, c.label, c.api_key_hint, c.used_today, c.daily_quota, c.last_used_at, c.error_count, c.is_active,
              p.code AS provider_code, p.name AS provider_name
       FROM ai_credentials c
       INNER JOIN ai_providers p ON p.id = c.provider_id
       WHERE p.code = ?
       ORDER BY c.last_used_at ASC`,
      [AI_PLATFORM_PROVIDER]
    );
    return ok(res, rows);
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

exports.getUsageSummary = async (req, res) => {
  try {
    const days = Math.min(90, Math.max(7, parseInt(req.query.days, 10) || 30));

    const [totals] = await db.execute(
      `SELECT
         COUNT(*) AS total_requests,
         SUM(CASE WHEN u.status = 'success' THEN 1 ELSE 0 END) AS success_count,
         SUM(CASE WHEN u.status = 'error' THEN 1 ELSE 0 END) AS error_count,
         SUM(COALESCE(u.tokens_in, 0)) AS tokens_in,
         SUM(COALESCE(u.tokens_out, 0)) AS tokens_out,
         COUNT(DISTINCT u.customer_id) AS unique_customers
       FROM ai_credential_usage u
       INNER JOIN ai_credentials c ON c.id = u.credential_id
       INNER JOIN ai_providers p ON p.id = c.provider_id
       WHERE p.code = ? AND u.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
      [AI_PLATFORM_PROVIDER, days]
    );

    const [daily] = await db.execute(
      `SELECT
         DATE(u.created_at) AS day,
         COUNT(*) AS requests,
         SUM(CASE WHEN u.status = 'success' THEN 1 ELSE 0 END) AS success_count,
         SUM(CASE WHEN u.status = 'error' THEN 1 ELSE 0 END) AS error_count,
         SUM(COALESCE(u.tokens_in, 0) + COALESCE(u.tokens_out, 0)) AS total_tokens
       FROM ai_credential_usage u
       INNER JOIN ai_credentials c ON c.id = u.credential_id
       INNER JOIN ai_providers p ON p.id = c.provider_id
       WHERE p.code = ? AND u.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY DATE(u.created_at)
       ORDER BY day DESC`,
      [AI_PLATFORM_PROVIDER, days]
    );

    const [byProvider] = await db.execute(
      `SELECT
         p.name AS provider_name,
         p.code AS provider_code,
         COUNT(*) AS requests,
         SUM(CASE WHEN u.status = 'success' THEN 1 ELSE 0 END) AS success_count,
         SUM(COALESCE(u.tokens_in, 0) + COALESCE(u.tokens_out, 0)) AS total_tokens
       FROM ai_credential_usage u
       INNER JOIN ai_credentials c ON c.id = u.credential_id
       INNER JOIN ai_providers p ON p.id = c.provider_id
       WHERE p.code = ? AND u.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY p.id, p.name, p.code
       ORDER BY requests DESC`,
      [AI_PLATFORM_PROVIDER, days]
    );

    return ok(res, {
      days,
      totals: totals[0] || {},
      daily,
      byProvider
    });
  } catch (e) {
    console.error('getUsageSummary', e);
    return fail(res, 500, e.message);
  }
};

exports.getCustomerUsage = async (req, res) => {
  try {
    const { page, limit, offset } = paginationParams(req.query);
    const search = String(req.query.search || '').trim();
    const days = Math.min(365, Math.max(0, parseInt(req.query.days, 10) || 0));

    const params = [AI_PLATFORM_PROVIDER];
    let where = 'WHERE u.customer_id IS NOT NULL AND p.code = ?';
    if (days > 0) {
      where += ' AND u.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)';
      params.push(days);
    }
    if (search) {
      where += ' AND (c.name LIKE ? OR c.email LIKE ? OR CAST(u.customer_id AS CHAR) LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const [countRows] = await db.execute(
      `SELECT COUNT(DISTINCT u.customer_id) AS total
       FROM ai_credential_usage u
       INNER JOIN ai_credentials cred ON cred.id = u.credential_id
       INNER JOIN ai_providers p ON p.id = cred.provider_id
       LEFT JOIN customers c ON c.id = u.customer_id
       ${where}`,
      params
    );

    const [rows] = await db.execute(
      `SELECT
         u.customer_id,
         c.name AS customer_name,
         c.email AS customer_email,
         COUNT(*) AS requests,
         SUM(CASE WHEN u.status = 'success' THEN 1 ELSE 0 END) AS success_count,
         SUM(CASE WHEN u.status = 'error' THEN 1 ELSE 0 END) AS error_count,
         SUM(COALESCE(u.tokens_in, 0)) AS tokens_in,
         SUM(COALESCE(u.tokens_out, 0)) AS tokens_out,
         MAX(u.created_at) AS last_used_at
       FROM ai_credential_usage u
       INNER JOIN ai_credentials cred ON cred.id = u.credential_id
       INNER JOIN ai_providers p ON p.id = cred.provider_id
       LEFT JOIN customers c ON c.id = u.customer_id
       ${where}
       GROUP BY u.customer_id, c.name, c.email
       ORDER BY requests DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return ok(res, {
      items: rows,
      pagination: {
        page,
        limit,
        total: countRows[0]?.total || 0
      }
    });
  } catch (e) {
    console.error('getCustomerUsage', e);
    return fail(res, 500, e.message);
  }
};

exports.getAuditLog = async (req, res) => {
  try {
    const { page, limit, offset } = paginationParams(req.query);
    const status = String(req.query.status || '').trim();
    const feature = String(req.query.feature || '').trim();
    const customerId = parseInt(req.query.customerId, 10) || null;
    const days = Math.min(365, Math.max(0, parseInt(req.query.days, 10) || 30));

    const params = [AI_PLATFORM_PROVIDER];
    const clauses = ['p.code = ?'];
    if (days > 0) {
      clauses.push('u.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)');
      params.push(days);
    }
    if (status) {
      clauses.push('u.status = ?');
      params.push(status);
    }
    if (feature) {
      clauses.push('u.feature_code = ?');
      params.push(feature);
    }
    if (customerId) {
      clauses.push('u.customer_id = ?');
      params.push(customerId);
    }
    const where = `WHERE ${clauses.join(' AND ')}`;

    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total
       FROM ai_credential_usage u
       LEFT JOIN ai_credentials cred ON cred.id = u.credential_id
       LEFT JOIN ai_providers p ON p.id = cred.provider_id
       ${where}`,
      params
    );

    const [rows] = await db.execute(
      `SELECT
         u.id,
         u.feature_code,
         u.customer_id,
         u.status,
         u.latency_ms,
         u.tokens_in,
         u.tokens_out,
         u.message,
         u.created_at,
         cred.label AS credential_label,
         cred.api_key_hint,
         p.name AS provider_name,
         p.code AS provider_code,
         cust.name AS customer_name,
         cust.email AS customer_email
       FROM ai_credential_usage u
       LEFT JOIN ai_credentials cred ON cred.id = u.credential_id
       LEFT JOIN ai_providers p ON p.id = cred.provider_id
       LEFT JOIN customers cust ON cust.id = u.customer_id
       ${where}
       ORDER BY u.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return ok(res, {
      items: rows,
      pagination: {
        page,
        limit,
        total: countRows[0]?.total || 0
      }
    });
  } catch (e) {
    console.error('getAuditLog', e);
    return fail(res, 500, e.message);
  }
};

// ── Design generation (customer / admin) ───────────────────

exports.getStatus = async (req, res) => {
  try {
    const providerCode = AI_PLATFORM_PROVIDER;
    const credential = await pickCredential({ feature: 'design_generate', providerCode });
    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total FROM ai_credentials c
       INNER JOIN ai_providers p ON p.id = c.provider_id
       WHERE c.is_active = 1 AND p.is_active = 1 AND p.code = ?`,
      [providerCode]
    );
    const activeKeys = countRows[0]?.total || 0;
    if (!credential?.apiKey || activeKeys === 0) {
      return ok(res, {
        ready: false,
        provider: providerCode,
        activeKeys,
        message: 'ChatGPT is not configured. Ask your admin to add OpenAI API keys in ADMIN → AI Configuration → AI Credentials.'
      });
    }
    return ok(res, {
      ready: true,
      provider: providerCode,
      activeKeys,
      model: credential.model,
      message: 'AI is ready'
    });
  } catch (e) {
    console.error('getStatus', e);
    return ok(res, {
      ready: false,
      provider: 'openai',
      activeKeys: 0,
      message: e.message || 'AI status unavailable'
    });
  }
};

exports.chat = async (req, res) => {
  const started = Date.now();
  let credential = null;
  try {
    const { messages, categoryName, widthPx, heightPx, bleedPx, safeMarginPx, providerCode } = req.body;
    const list = Array.isArray(messages) ? messages : [];
    const lastUser = [...list].reverse().find((m) => m.role === 'user' && String(m.content || '').trim());
    if (!lastUser) {
      return fail(res, 400, 'messages must include at least one user message');
    }

    const canvas = {
      categoryName: categoryName || 'print',
      widthPx: Number(widthPx) || 800,
      heightPx: Number(heightPx) || 600,
      bleedPx: bleedPx ?? 12,
      safeMarginPx: safeMarginPx ?? 20
    };

    credential = await pickCredential({
      feature: 'text_completion',
      providerCode: AI_PLATFORM_PROVIDER
    });
    if (!credential?.apiKey) {
      return fail(res, 503, 'No active ChatGPT API keys. Add keys in ADMIN → AI Configuration → AI Credentials (OpenAI tab).');
    }

    const trimmed = list
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
      .slice(-12)
      .map((m) => ({ role: m.role, content: String(m.content || '').trim() }))
      .filter((m) => m.content);

    const aiResult = await chatCompletion(credential, { messages: trimmed, canvas });
    const reply = String(aiResult.content || '').trim();
    if (!reply) {
      return fail(res, 502, 'Empty response from AI provider');
    }

    await markCredentialUsed(credential.id);
    await logUsage({
      credentialId: credential.id,
      feature: 'text_completion',
      customerId: resolveCustomerId(req),
      status: 'success',
      latencyMs: Date.now() - started,
      tokensIn: aiResult.tokensIn,
      tokensOut: aiResult.tokensOut
    });

    return ok(res, {
      reply,
      meta: {
        provider: credential.providerCode,
        credentialLabel: credential.label,
        latencyMs: Date.now() - started,
        tokensIn: aiResult.tokensIn,
        tokensOut: aiResult.tokensOut
      }
    });
  } catch (e) {
    console.error('chat', e);
    if (credential?.id) {
      await markCredentialError(credential.id);
      await logUsage({
        credentialId: credential.id,
        feature: 'text_completion',
        customerId: resolveCustomerId(req),
        status: 'error',
        latencyMs: Date.now() - started,
        message: e.message
      });
    }
    const msg = e.response?.data?.error?.message || e.message || 'AI chat failed';
    return fail(res, 502, msg);
  }
};

exports.generateDesign = async (req, res) => {
  const started = Date.now();
  let credential = null;
  try {
    const { prompt, categoryId, widthPx, heightPx, bleedPx, safeMarginPx, categoryName, providerCode } = req.body;
    if (!prompt || String(prompt).trim().length < 3) {
      return fail(res, 400, 'prompt is required');
    }

    const canvas = {
      categoryId: categoryId || null,
      categoryName: categoryName || 'print',
      widthPx: Number(widthPx) || 800,
      heightPx: Number(heightPx) || 600,
      bleedPx: bleedPx ?? 12,
      safeMarginPx: safeMarginPx ?? 20
    };

    credential = await pickCredential({
      feature: 'design_generate',
      providerCode: AI_PLATFORM_PROVIDER
    });
    if (!credential?.apiKey) {
      return fail(res, 503, 'No active ChatGPT API keys. Add keys in ADMIN → AI Configuration → AI Credentials (OpenAI tab).');
    }

    const aiResult = await generateDesignJson(credential, { prompt: String(prompt).trim(), canvas });
    const normalized = normalizeAiDesign(aiResult.design, canvas);

    await markCredentialUsed(credential.id);
    await logUsage({
      credentialId: credential.id,
      feature: 'design_generate',
      customerId: resolveCustomerId(req),
      status: 'success',
      latencyMs: Date.now() - started,
      tokensIn: aiResult.tokensIn,
      tokensOut: aiResult.tokensOut
    });

    return ok(res, {
      design: normalized,
      meta: {
        provider: credential.providerCode,
        credentialLabel: credential.label,
        latencyMs: Date.now() - started,
        tokensIn: aiResult.tokensIn,
        tokensOut: aiResult.tokensOut
      }
    }, 'Design generated');
  } catch (e) {
    console.error('generateDesign', e);
    if (credential?.id) {
      await markCredentialError(credential.id);
      await logUsage({
        credentialId: credential.id,
        feature: 'design_generate',
        customerId: resolveCustomerId(req),
        status: 'error',
        latencyMs: Date.now() - started,
        message: e.message
      });
    }
    return fail(res, 500, e.response?.data?.error?.message || e.message || 'AI generation failed');
  }
};
