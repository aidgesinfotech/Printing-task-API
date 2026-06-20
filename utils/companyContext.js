const db = require('../config/db');

let cachedCompanyId = null;

/**
 * Single-company deployment: one logical tenant (first brands row).
 */
async function getCompanyId() {
  if (cachedCompanyId) return cachedCompanyId;
  const [rows] = await db.execute('SELECT id FROM brands ORDER BY id ASC LIMIT 1');
  if (rows.length) {
    cachedCompanyId = rows[0].id;
    return cachedCompanyId;
  }
  const [ins] = await db.execute(
    `INSERT INTO brands (brandName, isActive, created_at, updated_at) VALUES ('Company', 1, NOW(), NOW())`
  );
  cachedCompanyId = ins.insertId;
  return cachedCompanyId;
}

function resetCompanyIdCache() {
  cachedCompanyId = null;
}

module.exports = { getCompanyId, resetCompanyIdCache };
