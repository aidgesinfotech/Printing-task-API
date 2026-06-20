const db = require('../config/db');
const { getRoleNameColumn, syncSuperAdminPermissions, SUPER_ADMIN_ROLE_NAME } = require('../utils/superAdminRole');

/**
 * Single-company: copy brand_roles into unified `roles` table and remap users.roleId.
 */
async function migrateUnifiedRoles() {
  try {
    const [brandTables] = await db.execute(`SHOW TABLES LIKE 'brand_roles'`);
    if (!brandTables.length) return;

    const nameCol = await getRoleNameColumn();
    const roleFields = (await db.execute('SHOW COLUMNS FROM roles')).map((c) => c.Field);
    const [brandRoles] = await db.execute('SELECT * FROM brand_roles ORDER BY id ASC');
    const idMap = {};

    for (const br of brandRoles) {
      const label = (br.name || '').trim();
      if (!label) continue;

      if (label.toUpperCase().replace(/\s+/g, ' ') === SUPER_ADMIN_ROLE_NAME) {
        const [sa] = await db.execute(
          `SELECT id FROM roles WHERE isSystem = 1 OR UPPER(TRIM(\`${nameCol}\`)) = ? LIMIT 1`,
          [SUPER_ADMIN_ROLE_NAME]
        );
        if (sa.length) idMap[br.id] = sa[0].id;
        continue;
      }

      const [existing] = await db.execute(
        `SELECT id FROM roles WHERE UPPER(TRIM(\`${nameCol}\`)) = UPPER(TRIM(?)) LIMIT 1`,
        [label]
      );

      if (existing.length) {
        idMap[br.id] = existing[0].id;
        continue;
      }

      const cols = [nameCol];
      const vals = [label];
      if (roleFields.includes('isSystem')) {
        cols.push('isSystem');
        vals.push(0);
      }
      if (roleFields.includes('description') && br.description) {
        cols.push('description');
        vals.push(br.description);
      }
      if (roleFields.includes('isActive')) {
        cols.push('isActive');
        vals.push(br.isActive ?? 1);
      }
      const ph = cols.map(() => '?').join(', ');
      const [ins] = await db.execute(
        `INSERT INTO roles (${cols.join(', ')}, created_at, updated_at) VALUES (${ph}, NOW(), NOW())`,
        vals
      );
      idMap[br.id] = ins.insertId;
      console.log(`Migrated brand role "${label}" -> roles.id=${ins.insertId}`);
    }

    for (const [oldId, newId] of Object.entries(idMap)) {
      await db.execute('UPDATE users SET roleId = ? WHERE roleId = ?', [newId, oldId]);
    }

    const [permTables] = await db.execute(`SHOW TABLES LIKE 'brand_permissions'`);
    if (permTables.length) {
      for (const [oldId, newId] of Object.entries(idMap)) {
        const [bps] = await db.execute('SELECT * FROM brand_permissions WHERE roleId = ?', [oldId]);
        for (const bp of bps) {
          const [ex] = await db.execute(
            'SELECT id FROM permissions WHERE roleId = ? AND pageId = ?',
            [newId, bp.pageId]
          );
          if (ex.length) {
            await db.execute(
              `UPDATE permissions SET canView=?, canAdd=?, canEdit=?, canDelete=?, updated_at=NOW()
               WHERE roleId=? AND pageId=?`,
              [bp.canView, bp.canAdd, bp.canEdit, bp.canDelete, newId, bp.pageId]
            );
          } else {
            await db.execute(
              `INSERT INTO permissions (roleId, pageId, canView, canAdd, canEdit, canDelete, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
              [newId, bp.pageId, bp.canView, bp.canAdd, bp.canEdit, bp.canDelete]
            );
          }
        }
      }
    }

    const [saRows] = await db.execute(
      `SELECT id FROM roles WHERE isSystem = 1 OR UPPER(TRIM(\`${nameCol}\`)) = ? LIMIT 1`,
      [SUPER_ADMIN_ROLE_NAME]
    );
    if (saRows[0]) {
      await syncSuperAdminPermissions(saRows[0].id);
    }

    try {
      await db.execute(
        `DELETE FROM roles WHERE TRIM(COALESCE(\`${nameCol}\`, '')) = '' AND (isSystem IS NULL OR isSystem = 0)`
      );
    } catch (_) {
      /* ignore */
    }

    console.log('Unified roles migration complete');
  } catch (err) {
    console.warn('migrateUnifiedRoles:', err.message);
  }
}

module.exports = migrateUnifiedRoles;
