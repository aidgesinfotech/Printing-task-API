const db = require('../config/db');

/** Admin panel page categories — uses unified `page_categories` table. */
const pagescategory = {
  create: async (data, userDetails) => {
    const sql =
      'INSERT INTO page_categories (name, displayOrder, isActive, created_at, updated_at) VALUES (?, ?, 1, NOW(), NOW())';
    try {
      const [results] = await db.execute(sql, [data.name, data.displayOrder ?? 0]);
      return { status: 'success', data: results };
    } catch (err) {
      throw err;
    }
  },

  getAll: async () => {
    try {
      const [results] = await db.execute(
        `SELECT id, name, displayOrder, isActive, created_at, updated_at
         FROM page_categories ORDER BY displayOrder ASC, created_at DESC`
      );
      return { status: 'success', data: results };
    } catch (err) {
      throw err;
    }
  },

  getAllByPage: async (limit, pageNo, searchtxt) => {
    try {
      const offset = (pageNo - 1) * limit;
      let query =
        'SELECT id, name, displayOrder, isActive, created_at, updated_at FROM page_categories';
      let queryParams = [];

      if (searchtxt) {
        query += ' WHERE name LIKE ?';
        queryParams.push(`%${searchtxt}%`);
      }

      query += ' ORDER BY displayOrder ASC, created_at DESC LIMIT ? OFFSET ?';
      queryParams.push(limit, offset);

      const [results] = await db.execute(query, queryParams);
      const [totalCountResults] = await db.execute(
        'SELECT COUNT(*) AS totalCount FROM page_categories'
      );
      const totalCount = totalCountResults[0].totalCount;

      return { status: 'success', data: results, totalCount };
    } catch (err) {
      throw err;
    }
  },

  update: async (id, data, userDetails) => {
    const sql =
      'UPDATE page_categories SET name = ?, displayOrder = ?, updated_at = NOW() WHERE id = ?';
    try {
      const [results] = await db.execute(sql, [data.name, data.displayOrder ?? 0, id]);
      return { status: 'success', data: results };
    } catch (err) {
      throw err;
    }
  },

  delete: async (id, userDetails) => {
    try {
      const [results] = await db.execute('DELETE FROM page_categories WHERE id = ?', [id]);
      return results;
    } catch (err) {
      throw err;
    }
  }
};

module.exports = pagescategory;
