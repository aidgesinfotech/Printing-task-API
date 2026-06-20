const db = require('../config/db');
const {
  SUPER_ADMIN_ROLE_NAME,
  SuperAdminRoleLockedError,
  getRoleNameColumn,
  isSuperAdminRoleRecord,
  normalizeRoleName
} = require('../utils/superAdminRole');

const Roles = {
  create: async (data, userDetails) => {
    const roleName = (data.roleName ?? data.name ?? '').trim();
    if (normalizeRoleName({ name: roleName }) === SUPER_ADMIN_ROLE_NAME) {
      throw new SuperAdminRoleLockedError('Cannot create another SUPER ADMIN role');
    }

    const nameCol = await getRoleNameColumn();
    const [roleCols] = await db.execute('SHOW COLUMNS FROM roles');
    const roleFields = roleCols.map((c) => c.Field);
    const cols = [nameCol];
    const vals = [roleName];
    if (roleFields.includes('description')) {
      cols.push('description');
      vals.push(data.description ?? null);
    }
    if (roleFields.includes('isActive')) {
      cols.push('isActive');
      vals.push(data.isActive !== undefined ? data.isActive : 1);
    }
    if (roleFields.includes('isSystem')) {
      cols.push('isSystem');
      vals.push(0);
    }
    const placeholders = cols.map(() => '?').join(', ');
    const [results] = await db.execute(
      `INSERT INTO roles (${cols.join(', ')}, created_at, updated_at) VALUES (${placeholders}, NOW(), NOW())`,
      vals
    );

    return { status: 'success', data: results };
  },

  getAll: async () => {
    const nameCol = await getRoleNameColumn();
    const [cols] = await db.execute('SHOW COLUMNS FROM roles');
    const fields = cols.map((c) => c.Field);
    const hasIsSystem = fields.includes('isSystem');
    const hasCreatedAt = fields.includes('created_at');
    let order = 'id ASC';
    if (hasIsSystem && hasCreatedAt) order = 'isSystem DESC, created_at DESC';
    else if (hasIsSystem) order = 'isSystem DESC, id ASC';
    else if (hasCreatedAt) order = 'created_at DESC';

    const [results] = await db.execute(
      `SELECT *, \`${nameCol}\` AS name FROM roles ORDER BY ${order}`
    );
    const data = results.filter((r) => String(r.name || r.roleName || '').trim() !== '');
    return { status: 'success', data, totalCount: data.length };
  },

  getById: async (id) => {
    const nameCol = await getRoleNameColumn();
    const [results] = await db.execute(
      `SELECT *, \`${nameCol}\` AS name FROM roles WHERE id = ?`,
      [id]
    );
    return results[0] || null;
  },

  update: async (id, data, userDetails) => {
    const existing = await Roles.getById(id);
    if (!existing) {
      throw new Error('Role not found');
    }
    if (isSuperAdminRoleRecord(existing)) {
      throw new SuperAdminRoleLockedError();
    }

    const roleName = (data.roleName ?? data.name ?? existing.name ?? existing.roleName ?? '').trim();
    if (normalizeRoleName({ name: roleName }) === SUPER_ADMIN_ROLE_NAME) {
      throw new SuperAdminRoleLockedError('Cannot rename a role to SUPER ADMIN');
    }

    const nameCol = await getRoleNameColumn();
    const fields = [`\`${nameCol}\` = ?`, 'updated_at = NOW()'];
    const params = [roleName];

    if (data.description !== undefined) {
      fields.splice(1, 0, 'description = ?');
      params.splice(1, 0, data.description);
    }
    if (data.isActive !== undefined) {
      fields.splice(1, 0, 'isActive = ?');
      params.splice(1, 0, data.isActive);
    }

    params.push(id);
    const [results] = await db.execute(
      `UPDATE roles SET ${fields.join(', ')} WHERE id = ? AND isSystem = 0`,
      params
    );

    return { status: 'success', data: results };
  },

  delete: async (id, userDetails) => {
    const existing = await Roles.getById(id);
    if (!existing) {
      throw new Error('Role not found');
    }
    if (isSuperAdminRoleRecord(existing)) {
      throw new SuperAdminRoleLockedError();
    }

    const [results] = await db.execute('DELETE FROM roles WHERE id = ? AND isSystem = 0', [id]);
    return results;
  }
};

module.exports = Roles;
