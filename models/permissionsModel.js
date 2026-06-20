const db = require('../config/db');
const { actionToFlags, assertRoleMutable } = require('../utils/superAdminRole');

async function upsertPermission(roleId, pageId, flags) {
  const [existing] = await db.execute(
    'SELECT id FROM permissions WHERE roleId = ? AND pageId = ? LIMIT 1',
    [roleId, pageId]
  );
  if (existing.length) {
    await db.execute(
      `UPDATE permissions SET canView = ?, canAdd = ?, canEdit = ?, canDelete = ?, updated_at = NOW()
       WHERE roleId = ? AND pageId = ?`,
      [flags.canView, flags.canAdd, flags.canEdit, flags.canDelete, roleId, pageId]
    );
  } else {
    await db.execute(
      `INSERT INTO permissions (roleId, pageId, canView, canAdd, canEdit, canDelete, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [roleId, pageId, flags.canView, flags.canAdd, flags.canEdit, flags.canDelete]
    );
  }
}

const Permissions = {
  create: async (data) => {
    if (data.roleId || data.roleid) {
      await assertRoleMutable(data.roleId ?? data.roleid);
    }
    const flags =
      data.canView !== undefined
        ? {
            canView: data.canView ? 1 : 0,
            canAdd: data.canAdd ? 1 : 0,
            canEdit: data.canEdit ? 1 : 0,
            canDelete: data.canDelete ? 1 : 0
          }
        : actionToFlags(data.action);
    await upsertPermission(data.roleId ?? data.roleid, data.pageId ?? data.pageid, flags);
    return { status: 'success', message: 'Permission created' };
  },

  getAll: async () => {
    const [results] = await db.execute('SELECT * FROM permissions ORDER BY roleId, pageId');
    return { status: 'success', data: results };
  },

  getPermissionsByRole: async (roleId) => {
    const [results] = await db.execute(
      'SELECT * FROM permissions WHERE roleId = ? ORDER BY pageId',
      [roleId]
    );
    return { status: 'success', data: results };
  },

  update: async (id, data) => {
    const [rows] = await db.execute('SELECT roleId FROM permissions WHERE id = ?', [id]);
    if (rows[0]) await assertRoleMutable(rows[0].roleId);
    const flags = actionToFlags(data.action);
    await db.execute(
      `UPDATE permissions SET canView = ?, canAdd = ?, canEdit = ?, canDelete = ?, updated_at = NOW() WHERE id = ?`,
      [flags.canView, flags.canAdd, flags.canEdit, flags.canDelete, id]
    );
    return { status: 'success', data: { affectedRows: 1 } };
  },

  updateByRole: async (roleId, data) => {
    await assertRoleMutable(roleId);

    for (const item of data) {
      const pageId = item.pageId ?? item.pageid;
      if (!pageId) continue;
      const flags = actionToFlags(item.action);
      await upsertPermission(roleId, pageId, flags);
    }

    return { status: 'success', message: 'Permissions processed successfully' };
  },

  delete: async (id) => {
    const [rows] = await db.execute('SELECT roleId FROM permissions WHERE id = ?', [id]);
    if (rows[0]) await assertRoleMutable(rows[0].roleId);
    const [results] = await db.execute('DELETE FROM permissions WHERE id = ?', [id]);
    return results;
  }
};

module.exports = Permissions;
