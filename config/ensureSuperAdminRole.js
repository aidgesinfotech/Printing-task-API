const db = require('../config/db');
const { getTableColumns } = require('../utils/dbSchema');
const {
  SUPER_ADMIN_ROLE_NAME,
  getRoleNameColumn,
  normalizeRoleName,
  syncSuperAdminPermissions
} = require('../utils/superAdminRole');

function findSuperAdminRoleId(rows, nameCol) {
  for (const row of rows) {
    if (normalizeRoleName({ name: row[nameCol], roleName: row[nameCol] }) === SUPER_ADMIN_ROLE_NAME) {
      return row.id;
    }
  }
  return null;
}

async function ensureSuperAdminRole() {
  try {
    const roleFields = await getTableColumns('roles');
    const nameCol = await getRoleNameColumn();

    if (!roleFields.includes('isSystem')) {
      const afterCol = roleFields.includes('roleName')
        ? 'roleName'
        : roleFields.includes('name')
          ? 'name'
          : 'id';
      await db.execute(
        `ALTER TABLE roles ADD COLUMN isSystem TINYINT(1) NOT NULL DEFAULT 0 AFTER \`${afterCol}\``
      );
      roleFields.push('isSystem');
      console.log('roles.isSystem column added');
    }

    const [allRoles] = await db.execute(`SELECT * FROM roles`);
    let roleId = findSuperAdminRoleId(allRoles, nameCol);

    if (roleId) {
      const setParts = [`\`${nameCol}\` = ?`, 'isSystem = 1', 'updated_at = NOW()'];
      const params = [SUPER_ADMIN_ROLE_NAME];
      if (roleFields.includes('isActive')) {
        setParts.splice(2, 0, 'isActive = 1');
      }
      params.push(roleId);
      await db.execute(`UPDATE roles SET ${setParts.join(', ')} WHERE id = ?`, params);
      console.log('SUPER ADMIN role updated, id=', roleId);
    } else {
      const cols = [nameCol, 'isSystem'];
      const vals = [SUPER_ADMIN_ROLE_NAME, 1];
      if (roleFields.includes('description')) {
        cols.push('description');
        vals.push('Built-in role with full access to all pages (cannot be edited or deleted)');
      }
      if (roleFields.includes('isActive')) {
        cols.push('isActive');
        vals.push(1);
      }
      const placeholders = cols.map(() => '?').join(', ');
      const [ins] = await db.execute(
        `INSERT INTO roles (${cols.join(', ')}, created_at, updated_at) VALUES (${placeholders}, NOW(), NOW())`,
        vals
      );
      roleId = ins.insertId;
      console.log('SUPER ADMIN role created, id=', roleId);
    }

    await syncSuperAdminPermissions(roleId);
    console.log('SUPER ADMIN permissions synced for all pages');
  } catch (err) {
    console.error('ensureSuperAdminRole failed:', err.message);
  }
}

module.exports = ensureSuperAdminRole;
