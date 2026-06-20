const db = require('../config/db');

function ok(res, data, message) {
  return res.json({ success: true, message: message || 'OK', data });
}

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function requireCustomerId(req, res) {
  if (req.userDetails?.type !== 'Customer') {
    fail(res, 403, 'Customer login required');
    return null;
  }
  const id = req.userDetails.data?.id;
  if (!id) {
    fail(res, 401, 'Customer not found in session');
    return null;
  }
  return id;
}

function parseOptionalInt(value) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function mapMessageRow(row) {
  let designPreview = null;
  if (row.design_preview_json) {
    try {
      designPreview = JSON.parse(row.design_preview_json);
    } catch (_) {
      designPreview = null;
    }
  }
  return {
    id: row.public_id,
    role: row.role,
    content: row.content,
    time: row.message_at,
    kind: row.kind || 'text',
    isLoading: !!row.is_loading,
    designPreview
  };
}

function mapThreadRow(row, messages = []) {
  return {
    id: row.public_id,
    title: row.title,
    messages,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function ensureScope(customerId, scopeKey, designId, categoryId) {
  await db.execute(
    `INSERT INTO design_ai_chat_scopes (scope_key, customer_id, design_id, category_id)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       design_id = COALESCE(VALUES(design_id), design_id),
       category_id = COALESCE(VALUES(category_id), category_id),
       updated_at = CURRENT_TIMESTAMP`,
    [scopeKey, customerId, designId, categoryId]
  );
  const [rows] = await db.execute(
    'SELECT * FROM design_ai_chat_scopes WHERE scope_key = ? AND customer_id = ? LIMIT 1',
    [scopeKey, customerId]
  );
  return rows[0] || null;
}

async function loadStore(customerId, scopeKey) {
  const scope = await ensureScope(customerId, scopeKey, null, null);
  const [threadRows] = await db.execute(
    `SELECT * FROM design_ai_chats
     WHERE customer_id = ? AND scope_key = ?
     ORDER BY updated_at DESC`,
    [customerId, scopeKey]
  );

  const threads = [];
  for (const row of threadRows) {
    const [msgRows] = await db.execute(
      `SELECT * FROM design_ai_chat_messages
       WHERE chat_id = ?
       ORDER BY sort_order ASC, id ASC`,
      [row.id]
    );
    threads.push(mapThreadRow(row, msgRows.map(mapMessageRow)));
  }

  let activeThreadId = scope?.active_chat_public_id || null;
  if (activeThreadId && !threads.some((t) => t.id === activeThreadId)) {
    activeThreadId = threads[0]?.id || null;
  }
  if (!activeThreadId && threads.length) {
    activeThreadId = threads[0].id;
  }

  return { activeThreadId, threads };
}

async function getOwnedThread(customerId, publicId, scopeKey) {
  const [rows] = await db.execute(
    `SELECT * FROM design_ai_chats
     WHERE public_id = ? AND customer_id = ? AND scope_key = ?
     LIMIT 1`,
    [publicId, customerId, scopeKey]
  );
  return rows[0] || null;
}

function serializeMessage(msg, index) {
  const time = msg.time ? new Date(msg.time) : new Date();
  const designPreviewJson =
    msg.designPreview && typeof msg.designPreview === 'object'
      ? JSON.stringify(msg.designPreview)
      : null;
  return {
    publicId: String(msg.id || `ai_${Date.now()}_${index}`),
    role: msg.role === 'assistant' ? 'assistant' : 'user',
    kind: msg.kind === 'design' ? 'design' : 'text',
    content: String(msg.content || ''),
    designPreviewJson,
    isLoading: msg.isLoading ? 1 : 0,
    messageAt: time,
    sortOrder: index
  };
}

exports.getChatStore = async (req, res) => {
  try {
    const customerId = requireCustomerId(req, res);
    if (!customerId) return;

    const scopeKey = String(req.query.scopeKey || '').trim();
    if (!scopeKey) return fail(res, 400, 'scopeKey is required');

    const designId = parseOptionalInt(req.query.designId);
    const categoryId = parseOptionalInt(req.query.categoryId);
    await ensureScope(customerId, scopeKey, designId, categoryId);

    const store = await loadStore(customerId, scopeKey);
    return ok(res, store);
  } catch (e) {
    console.error('getChatStore:', e);
    return fail(res, 500, e.message || 'Failed to load AI chats');
  }
};

exports.createThread = async (req, res) => {
  try {
    const customerId = requireCustomerId(req, res);
    if (!customerId) return;

    const scopeKey = String(req.body.scopeKey || '').trim();
    const title = String(req.body.title || 'New chat').trim().slice(0, 80) || 'New chat';
    const publicId =
      String(req.body.publicId || '').trim() ||
      `thread_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const designId = parseOptionalInt(req.body.designId);
    const categoryId = parseOptionalInt(req.body.categoryId);
    const setActive = req.body.setActive !== false;

    if (!scopeKey) return fail(res, 400, 'scopeKey is required');

    await ensureScope(customerId, scopeKey, designId, categoryId);

    const [existing] = await db.execute(
      'SELECT id FROM design_ai_chats WHERE public_id = ? LIMIT 1',
      [publicId]
    );
    if (existing.length) return fail(res, 409, 'Thread already exists');

    const [result] = await db.execute(
      `INSERT INTO design_ai_chats (public_id, customer_id, scope_key, design_id, category_id, title)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [publicId, customerId, scopeKey, designId, categoryId, title]
    );

    if (setActive) {
      await db.execute(
        `UPDATE design_ai_chat_scopes
         SET active_chat_public_id = ?, updated_at = CURRENT_TIMESTAMP
         WHERE scope_key = ? AND customer_id = ?`,
        [publicId, scopeKey, customerId]
      );
    }

    const [rows] = await db.execute('SELECT * FROM design_ai_chats WHERE id = ? LIMIT 1', [result.insertId]);
    return ok(res, mapThreadRow(rows[0], []), 'Thread created');
  } catch (e) {
    console.error('createThread:', e);
    return fail(res, 500, e.message || 'Failed to create thread');
  }
};

exports.renameThread = async (req, res) => {
  try {
    const customerId = requireCustomerId(req, res);
    if (!customerId) return;

    const publicId = String(req.params.publicId || '').trim();
    const scopeKey = String(req.body.scopeKey || '').trim();
    const title = String(req.body.title || '').trim().slice(0, 80);

    if (!publicId || !scopeKey || !title) {
      return fail(res, 400, 'scopeKey and title are required');
    }

    const thread = await getOwnedThread(customerId, publicId, scopeKey);
    if (!thread) return fail(res, 404, 'Thread not found');

    await db.execute('UPDATE design_ai_chats SET title = ? WHERE id = ?', [title, thread.id]);
    const [rows] = await db.execute('SELECT * FROM design_ai_chats WHERE id = ? LIMIT 1', [thread.id]);
    const [msgRows] = await db.execute(
      'SELECT * FROM design_ai_chat_messages WHERE chat_id = ? ORDER BY sort_order ASC, id ASC',
      [thread.id]
    );
    return ok(res, mapThreadRow(rows[0], msgRows.map(mapMessageRow)), 'Thread renamed');
  } catch (e) {
    console.error('renameThread:', e);
    return fail(res, 500, e.message || 'Failed to rename thread');
  }
};

exports.deleteThread = async (req, res) => {
  try {
    const customerId = requireCustomerId(req, res);
    if (!customerId) return;

    const publicId = String(req.params.publicId || '').trim();
    const scopeKey = String(req.query.scopeKey || '').trim();
    if (!publicId || !scopeKey) return fail(res, 400, 'scopeKey is required');

    const thread = await getOwnedThread(customerId, publicId, scopeKey);
    if (!thread) return fail(res, 404, 'Thread not found');

    const [countRows] = await db.execute(
      'SELECT COUNT(*) AS cnt FROM design_ai_chats WHERE customer_id = ? AND scope_key = ?',
      [customerId, scopeKey]
    );
    if ((countRows[0]?.cnt || 0) <= 1) {
      return fail(res, 400, 'Cannot delete the last chat thread');
    }

    const [scopeRows] = await db.execute(
      'SELECT active_chat_public_id FROM design_ai_chat_scopes WHERE scope_key = ? AND customer_id = ? LIMIT 1',
      [scopeKey, customerId]
    );
    const wasActive = scopeRows[0]?.active_chat_public_id === publicId;

    await db.execute('DELETE FROM design_ai_chats WHERE id = ?', [thread.id]);

    if (wasActive) {
      const [nextRows] = await db.execute(
        `SELECT public_id FROM design_ai_chats
         WHERE customer_id = ? AND scope_key = ?
         ORDER BY updated_at DESC LIMIT 1`,
        [customerId, scopeKey]
      );
      await db.execute(
        `UPDATE design_ai_chat_scopes
         SET active_chat_public_id = ?, updated_at = CURRENT_TIMESTAMP
         WHERE scope_key = ? AND customer_id = ?`,
        [nextRows[0]?.public_id || null, scopeKey, customerId]
      );
    }

    const store = await loadStore(customerId, scopeKey);
    return ok(res, store, 'Thread deleted');
  } catch (e) {
    console.error('deleteThread:', e);
    return fail(res, 500, e.message || 'Failed to delete thread');
  }
};

exports.setActiveThread = async (req, res) => {
  try {
    const customerId = requireCustomerId(req, res);
    if (!customerId) return;

    const scopeKey = String(req.body.scopeKey || '').trim();
    const threadPublicId = String(req.body.threadPublicId || '').trim();
    if (!scopeKey || !threadPublicId) {
      return fail(res, 400, 'scopeKey and threadPublicId are required');
    }

    const thread = await getOwnedThread(customerId, threadPublicId, scopeKey);
    if (!thread) return fail(res, 404, 'Thread not found');

    await db.execute(
      `UPDATE design_ai_chat_scopes
       SET active_chat_public_id = ?, updated_at = CURRENT_TIMESTAMP
       WHERE scope_key = ? AND customer_id = ?`,
      [threadPublicId, scopeKey, customerId]
    );
    await db.execute('UPDATE design_ai_chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [thread.id]);

    return ok(res, { activeThreadId: threadPublicId });
  } catch (e) {
    console.error('setActiveThread:', e);
    return fail(res, 500, e.message || 'Failed to set active thread');
  }
};

exports.syncThreadMessages = async (req, res) => {
  try {
    const customerId = requireCustomerId(req, res);
    if (!customerId) return;

    const publicId = String(req.params.publicId || '').trim();
    const scopeKey = String(req.body.scopeKey || '').trim();
    const messages = Array.isArray(req.body.messages) ? req.body.messages : [];

    if (!publicId || !scopeKey) return fail(res, 400, 'scopeKey is required');

    const thread = await getOwnedThread(customerId, publicId, scopeKey);
    if (!thread) return fail(res, 404, 'Thread not found');

    const persisted = messages
      .filter((m) => m && m.id !== 'ai_welcome')
      .map((m, i) => serializeMessage(m, i));

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('DELETE FROM design_ai_chat_messages WHERE chat_id = ?', [thread.id]);

      for (const msg of persisted) {
        await conn.execute(
          `INSERT INTO design_ai_chat_messages
           (public_id, chat_id, role, kind, content, design_preview_json, is_loading, message_at, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            msg.publicId,
            thread.id,
            msg.role,
            msg.kind,
            msg.content,
            msg.designPreviewJson,
            msg.isLoading,
            msg.messageAt,
            msg.sortOrder
          ]
        );
      }

      await conn.execute('UPDATE design_ai_chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [thread.id]);
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    const [msgRows] = await db.execute(
      'SELECT * FROM design_ai_chat_messages WHERE chat_id = ? ORDER BY sort_order ASC, id ASC',
      [thread.id]
    );
    const [threadRow] = await db.execute('SELECT * FROM design_ai_chats WHERE id = ? LIMIT 1', [thread.id]);
    return ok(res, mapThreadRow(threadRow[0], msgRows.map(mapMessageRow)), 'Messages synced');
  } catch (e) {
    console.error('syncThreadMessages:', e);
    return fail(res, 500, e.message || 'Failed to sync messages');
  }
};

exports.migrateScope = async (req, res) => {
  try {
    const customerId = requireCustomerId(req, res);
    if (!customerId) return;

    const fromScopeKey = String(req.body.fromScopeKey || '').trim();
    const toScopeKey = String(req.body.toScopeKey || '').trim();
    const designId = parseOptionalInt(req.body.designId);
    const categoryId = parseOptionalInt(req.body.categoryId);

    if (!fromScopeKey || !toScopeKey || fromScopeKey === toScopeKey) {
      return fail(res, 400, 'fromScopeKey and toScopeKey are required');
    }

    const [fromThreads] = await db.execute(
      'SELECT COUNT(*) AS cnt FROM design_ai_chats WHERE customer_id = ? AND scope_key = ?',
      [customerId, fromScopeKey]
    );
    if (!(fromThreads[0]?.cnt > 0)) {
      return ok(res, await loadStore(customerId, toScopeKey), 'Nothing to migrate');
    }

    await ensureScope(customerId, toScopeKey, designId, categoryId);

    await db.execute(
      `UPDATE design_ai_chats
       SET scope_key = ?, design_id = COALESCE(?, design_id), category_id = COALESCE(?, category_id)
       WHERE customer_id = ? AND scope_key = ?`,
      [toScopeKey, designId, categoryId, customerId, fromScopeKey]
    );

    const [fromScope] = await db.execute(
      'SELECT active_chat_public_id FROM design_ai_chat_scopes WHERE scope_key = ? AND customer_id = ? LIMIT 1',
      [fromScopeKey, customerId]
    );
    const activeId = fromScope[0]?.active_chat_public_id || null;

    await db.execute('DELETE FROM design_ai_chat_scopes WHERE scope_key = ? AND customer_id = ?', [
      fromScopeKey,
      customerId
    ]);

    if (activeId) {
      await db.execute(
        `INSERT INTO design_ai_chat_scopes (scope_key, customer_id, design_id, category_id, active_chat_public_id)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           design_id = COALESCE(VALUES(design_id), design_id),
           category_id = COALESCE(VALUES(category_id), category_id),
           active_chat_public_id = COALESCE(VALUES(active_chat_public_id), active_chat_public_id),
           updated_at = CURRENT_TIMESTAMP`,
        [toScopeKey, customerId, designId, categoryId, activeId]
      );
    }

    const store = await loadStore(customerId, toScopeKey);
    return ok(res, store, 'Chats migrated');
  } catch (e) {
    console.error('migrateScope:', e);
    return fail(res, 500, e.message || 'Failed to migrate chats');
  }
};
