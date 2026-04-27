const db = require('../config/db');

// ═══════════════════════════════════════════════════════
// SUB CATEGORIES
// ═══════════════════════════════════════════════════════
exports.getAllSubCategories = async (req, res) => {
  try {
    const { categoryId, search, isActive } = req.query;
    let q = `SELECT sc.*, pc.name as categoryName FROM product_sub_categories sc
             LEFT JOIN product_categories pc ON sc.category_id = pc.id WHERE 1=1`;
    const p = [];
    if (categoryId) { q += ' AND sc.category_id = ?'; p.push(parseInt(categoryId)); }
    if (search) { q += ' AND sc.name LIKE ?'; p.push(`%${search}%`); }
    if (isActive !== undefined) { q += ' AND sc.isActive = ?'; p.push(parseInt(isActive)); }
    q += ' ORDER BY sc.sortOrder ASC, sc.created_at DESC';
    const [rows] = await db.query(q, p);
    res.json({ status: 'success', data: rows });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getSubCategoryById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM product_sub_categories WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json({ status: 'success', data: rows[0] });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.createSubCategory = async (req, res) => {
  try {
    const { categoryId, name, image, isActive = 1, sortOrder = 0 } = req.body;
    if (!categoryId || !name) return res.status(400).json({ error: 'categoryId and name required' });
    const [r] = await db.query(
      'INSERT INTO product_sub_categories (category_id, name, image, isActive, sortOrder) VALUES (?,?,?,?,?)',
      [categoryId, name, image || null, isActive, sortOrder]
    );
    res.status(201).json({ status: 'success', data: { id: r.insertId } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.updateSubCategory = async (req, res) => {
  try {
    const { categoryId, name, image, isActive, sortOrder } = req.body;
    const fields = [], vals = [];
    if (categoryId !== undefined) { fields.push('category_id=?'); vals.push(categoryId); }
    if (name !== undefined) { fields.push('name=?'); vals.push(name); }
    if (image !== undefined) { fields.push('image=?'); vals.push(image); }
    if (isActive !== undefined) { fields.push('isActive=?'); vals.push(isActive); }
    if (sortOrder !== undefined) { fields.push('sortOrder=?'); vals.push(sortOrder); }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(req.params.id);
    await db.query(`UPDATE product_sub_categories SET ${fields.join(',')} WHERE id=?`, vals);
    res.json({ status: 'success', message: 'Updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.deleteSubCategory = async (req, res) => {
  try {
    await db.query('DELETE FROM product_sub_categories WHERE id=?', [req.params.id]);
    res.json({ status: 'success', message: 'Deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

// ═══════════════════════════════════════════════════════
// SUB CATEGORY TYPES
// ═══════════════════════════════════════════════════════
exports.getAllSubCategoryTypes = async (req, res) => {
  try {
    const { subCategoryId, search, isActive } = req.query;
    let q = `SELECT t.*, sc.name as subCategoryName, pc.name as categoryName
             FROM product_sub_category_types t
             LEFT JOIN product_sub_categories sc ON t.sub_category_id = sc.id
             LEFT JOIN product_categories pc ON sc.category_id = pc.id WHERE 1=1`;
    const p = [];
    if (subCategoryId) { q += ' AND t.sub_category_id = ?'; p.push(parseInt(subCategoryId)); }
    if (search) { q += ' AND t.name LIKE ?'; p.push(`%${search}%`); }
    if (isActive !== undefined) { q += ' AND t.isActive = ?'; p.push(parseInt(isActive)); }
    q += ' ORDER BY t.sortOrder ASC, t.created_at DESC';
    const [rows] = await db.query(q, p);
    res.json({ status: 'success', data: rows });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getSubCategoryTypeById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM product_sub_category_types WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json({ status: 'success', data: rows[0] });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.createSubCategoryType = async (req, res) => {
  try {
    const { subCategoryId, name, image, isActive = 1, sortOrder = 0 } = req.body;
    if (!subCategoryId || !name) return res.status(400).json({ error: 'subCategoryId and name required' });
    const [r] = await db.query(
      'INSERT INTO product_sub_category_types (sub_category_id, name, image, isActive, sortOrder) VALUES (?,?,?,?,?)',
      [subCategoryId, name, image || null, isActive, sortOrder]
    );
    res.status(201).json({ status: 'success', data: { id: r.insertId } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.updateSubCategoryType = async (req, res) => {
  try {
    const { subCategoryId, name, image, isActive, sortOrder } = req.body;
    const fields = [], vals = [];
    if (subCategoryId !== undefined) { fields.push('sub_category_id=?'); vals.push(subCategoryId); }
    if (name !== undefined) { fields.push('name=?'); vals.push(name); }
    if (image !== undefined) { fields.push('image=?'); vals.push(image); }
    if (isActive !== undefined) { fields.push('isActive=?'); vals.push(isActive); }
    if (sortOrder !== undefined) { fields.push('sortOrder=?'); vals.push(sortOrder); }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(req.params.id);
    await db.query(`UPDATE product_sub_category_types SET ${fields.join(',')} WHERE id=?`, vals);
    res.json({ status: 'success', message: 'Updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.deleteSubCategoryType = async (req, res) => {
  try {
    await db.query('DELETE FROM product_sub_category_types WHERE id=?', [req.params.id]);
    res.json({ status: 'success', message: 'Deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

// ═══════════════════════════════════════════════════════
// SUB CATEGORY SUB TYPES
// ═══════════════════════════════════════════════════════
exports.getAllSubTypes = async (req, res) => {
  try {
    const { typeId, search, isActive } = req.query;
    let q = `SELECT st.*, t.name as typeName, sc.name as subCategoryName
             FROM product_sub_category_sub_types st
             LEFT JOIN product_sub_category_types t ON st.type_id = t.id
             LEFT JOIN product_sub_categories sc ON t.sub_category_id = sc.id WHERE 1=1`;
    const p = [];
    if (typeId) { q += ' AND st.type_id = ?'; p.push(parseInt(typeId)); }
    if (search) { q += ' AND st.name LIKE ?'; p.push(`%${search}%`); }
    if (isActive !== undefined) { q += ' AND st.isActive = ?'; p.push(parseInt(isActive)); }
    q += ' ORDER BY st.sortOrder ASC, st.created_at DESC';
    const [rows] = await db.query(q, p);
    res.json({ status: 'success', data: rows });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getSubTypeById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM product_sub_category_sub_types WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json({ status: 'success', data: rows[0] });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.createSubType = async (req, res) => {
  try {
    const { typeId, name, image, isActive = 1, sortOrder = 0 } = req.body;
    if (!typeId || !name) return res.status(400).json({ error: 'typeId and name required' });
    const [r] = await db.query(
      'INSERT INTO product_sub_category_sub_types (type_id, name, image, isActive, sortOrder) VALUES (?,?,?,?,?)',
      [typeId, name, image || null, isActive, sortOrder]
    );
    res.status(201).json({ status: 'success', data: { id: r.insertId } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.updateSubType = async (req, res) => {
  try {
    const { typeId, name, image, isActive, sortOrder } = req.body;
    const fields = [], vals = [];
    if (typeId !== undefined) { fields.push('type_id=?'); vals.push(typeId); }
    if (name !== undefined) { fields.push('name=?'); vals.push(name); }
    if (image !== undefined) { fields.push('image=?'); vals.push(image); }
    if (isActive !== undefined) { fields.push('isActive=?'); vals.push(isActive); }
    if (sortOrder !== undefined) { fields.push('sortOrder=?'); vals.push(sortOrder); }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(req.params.id);
    await db.query(`UPDATE product_sub_category_sub_types SET ${fields.join(',')} WHERE id=?`, vals);
    res.json({ status: 'success', message: 'Updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.deleteSubType = async (req, res) => {
  try {
    await db.query('DELETE FROM product_sub_category_sub_types WHERE id=?', [req.params.id]);
    res.json({ status: 'success', message: 'Deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

// ═══════════════════════════════════════════════════════
// TREE VIEW - Full hierarchy for admin tree view
// ═══════════════════════════════════════════════════════
exports.getCategoryTree = async (req, res) => {
  try {
    const [cats] = await db.query('SELECT * FROM product_categories WHERE isActive=1 ORDER BY sortOrder ASC, name ASC');
    const [subCats] = await db.query('SELECT * FROM product_sub_categories ORDER BY sortOrder ASC, name ASC');
    const [types] = await db.query('SELECT * FROM product_sub_category_types ORDER BY sortOrder ASC, name ASC');
    const [subTypes] = await db.query('SELECT * FROM product_sub_category_sub_types ORDER BY sortOrder ASC, name ASC');

    const tree = cats.map(cat => ({
      ...cat,
      subCategories: subCats
        .filter(sc => sc.category_id === cat.id)
        .map(sc => ({
          ...sc,
          types: types
            .filter(t => t.sub_category_id === sc.id)
            .map(t => ({
              ...t,
              subTypes: subTypes.filter(st => st.type_id === t.id)
            }))
        }))
    }));

    res.json({ status: 'success', data: tree });
  } catch(e) { res.status(500).json({ error: e.message }); }
};
