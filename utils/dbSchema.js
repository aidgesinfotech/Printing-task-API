const db = require('../config/db');

async function getTableColumns(table) {
  const [cols] = await db.execute(`SHOW COLUMNS FROM \`${table}\``);
  return cols.map((c) => c.Field);
}

async function tableHasColumn(table, column) {
  const fields = await getTableColumns(table);
  return fields.includes(column);
}

async function dropColumnIfExists(table, column) {
  try {
    if (!(await tableHasColumn(table, column))) return;
    await db.execute(`ALTER TABLE \`${table}\` DROP COLUMN \`${column}\``);
    console.log(`Dropped ${table}.${column}`);
  } catch (err) {
    console.warn(`dropColumnIfExists(${table}.${column}):`, err.message);
  }
}

async function dropIndexIfExists(table, indexName) {
  try {
    const [idx] = await db.execute(`SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`, [indexName]);
    if (!idx.length) return;
    await db.execute(`ALTER TABLE \`${table}\` DROP INDEX \`${indexName}\``);
  } catch (err) {
    console.warn(`dropIndexIfExists(${table}.${indexName}):`, err.message);
  }
}

module.exports = {
  getTableColumns,
  tableHasColumn,
  dropColumnIfExists,
  dropIndexIfExists
};
