const db = require('../config/db');

const SUPER_ADMIN_ROLE_NAME = 'SUPER ADMIN';

class SuperAdminRoleLockedError extends Error {
  constructor(message = 'SUPER ADMIN role and its permissions cannot be modified') {
    super(message);
    this.name = 'SuperAdminRoleLockedError';
    this.statusCode = 403;
  }
}

async function getRoleNameColumn() {
  const [cols] = await db.execute('SHOW COLUMNS FROM roles');
  const fields = cols.map((c) => c.Field);
  if (fields.includes('name')) return 'name';
  if (fields.includes('roleName')) return 'roleName';
  return 'name';
}

function normalizeRoleName(role) {
  if (!role) return '';
  const raw = role.name ?? role.roleName ?? '';
  return String(raw).trim().toUpperCase().replace(/\s+/g, ' ');
}

function isSuperAdminRoleRecord(role) {
  if (!role) return false;
  if (role.isSystem === 1 || role.isSystem === true) return true;
  return normalizeRoleName(role) === SUPER_ADMIN_ROLE_NAME;
}

async function getSuperAdminRole() {
  const nameCol = await getRoleNameColumn();
  const [cols] = await db.execute('SHOW COLUMNS FROM roles');
  const fields = cols.map((c) => c.Field);
  const hasIsSystem = fields.includes('isSystem');

  let sql = `SELECT * FROM roles`;
  const conditions = [];
  if (hasIsSystem) conditions.push('isSystem = 1');
  conditions.push(`UPPER(TRIM(\`${nameCol}\`)) = ?`);
  sql += ` WHERE (${conditions.join(' OR ')})`;
  sql += hasIsSystem ? ' ORDER BY isSystem DESC, id ASC LIMIT 1' : ' ORDER BY id ASC LIMIT 1';

  const [rows] = await db.execute(sql, [SUPER_ADMIN_ROLE_NAME]);
  if (rows[0]) return rows[0];

  const [all] = await db.execute('SELECT * FROM roles');
  for (const row of all) {
    if (normalizeRoleName(row) === SUPER_ADMIN_ROLE_NAME) return row;
  }
  return null;
}

async function isSuperAdminRoleId(roleId) {
  if (!roleId) return false;
  const [rows] = await db.execute('SELECT * FROM roles WHERE id = ? LIMIT 1', [roleId]);
  return isSuperAdminRoleRecord(rows[0]);
}

async function assertRoleMutable(roleId) {
  if (await isSuperAdminRoleId(roleId)) {
    throw new SuperAdminRoleLockedError();
  }
}

function actionToFlags(action) {
  const a = Number(action) || 0;
  return {
    canView: a & 1 ? 1 : 0,
    canAdd: a & 2 ? 1 : 0,
    canEdit: a & 4 ? 1 : 0,
    canDelete: a & 8 ? 1 : 0
  };
}

function flagsToAction(flags) {
  let action = 0;
  if (flags.canView) action |= 1;
  if (flags.canAdd) action |= 2;
  if (flags.canEdit) action |= 4;
  if (flags.canDelete) action |= 8;
  return action;
}

/** Grant full access on one page for SUPER ADMIN role. */
async function syncSuperAdminPermissionForPage(roleId, pageId) {
  if (!roleId || !pageId) return;
  const [existing] = await db.execute(
    'SELECT id FROM permissions WHERE roleId = ? AND pageId = ? LIMIT 1',
    [roleId, pageId]
  );
  if (existing.length) {
    await db.execute(
      `UPDATE permissions SET canView=1, canAdd=1, canEdit=1, canDelete=1, updated_at=NOW()
       WHERE roleId=? AND pageId=?`,
      [roleId, pageId]
    );
  } else {
    await db.execute(
      `INSERT INTO permissions (roleId, pageId, canView, canAdd, canEdit, canDelete, created_at, updated_at)
       VALUES (?, ?, 1, 1, 1, 1, NOW(), NOW())`,
      [roleId, pageId]
    );
  }
}

/** Grant full access on every admin page for the SUPER ADMIN role. */
async function syncSuperAdminPermissions(roleId) {
  if (!roleId) return;

  const [pages] = await db.execute('SELECT pageId FROM pages');
  for (const page of pages) {
    const pageId = page.pageId;
    const [existing] = await db.execute(
      'SELECT id FROM permissions WHERE roleId = ? AND pageId = ? LIMIT 1',
      [roleId, pageId]
    );
    if (existing.length) {
      await db.execute(
        `UPDATE permissions SET canView = 1, canAdd = 1, canEdit = 1, canDelete = 1, updated_at = NOW()
         WHERE roleId = ? AND pageId = ?`,
        [roleId, pageId]
      );
    } else {
      await db.execute(
        `INSERT INTO permissions (roleId, pageId, canView, canAdd, canEdit, canDelete, created_at, updated_at)
         VALUES (?, ?, 1, 1, 1, 1, NOW(), NOW())`,
        [roleId, pageId]
      );
    }
  }
}

module.exports = {
  SUPER_ADMIN_ROLE_NAME,
  SuperAdminRoleLockedError,
  getRoleNameColumn,
  normalizeRoleName,
  isSuperAdminRoleRecord,
  getSuperAdminRole,
  isSuperAdminRoleId,
  assertRoleMutable,
  actionToFlags,
  flagsToAction,
  syncSuperAdminPermissionForPage,
  syncSuperAdminPermissions
};
