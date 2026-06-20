const Templates = require('../models/designStudioTemplatesModel');

function parseIntSafe(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function validateTemplateDataString(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, message: 'Template data is required' };
  }

  if (raw.length > 15 * 1024 * 1024) {
    return { ok: false, message: 'Template data is too large' };
  }

  try {
    const parsed = JSON.parse(raw);

    if (!parsed) return { ok: false, message: 'Invalid template JSON' };

    const design = parsed.design || parsed;
    if (!design) return { ok: false, message: 'Invalid template JSON: missing design' };

    const w = parseIntSafe(design.widthPx);
    const h = parseIntSafe(design.heightPx);
    if (!w || !h || w <= 0 || h <= 0) {
      return { ok: false, message: 'Invalid template JSON: missing widthPx/heightPx' };
    }

    return { ok: true };
  } catch {
    return { ok: false, message: 'Template data must be valid JSON' };
  }
}

exports.createTemplate = async (req, res) => {
  try {
    const { title, type, price, data, categoryId, isFeatured, isActive, thumbnailUrl } = req.body || {};

    const ttl = String(title || '').trim();
    if (!ttl) {
      return res.status(400).json({ status: 'error', message: 'Title is required' });
    }

    const normalizedType = type === 'PAID' ? 'PAID' : 'FREE';
    if (normalizedType === 'PAID') {
      const p = price === 0 ? 0 : parseFloat(price);
      if (!Number.isFinite(p) || p <= 0) {
        return res.status(400).json({ status: 'error', message: 'Price is required for PAID templates' });
      }
    }

    const dataStr = typeof data === 'string' ? data : JSON.stringify(data ?? '');
    const dataValidation = validateTemplateDataString(dataStr);
    if (!dataValidation.ok) {
      return res.status(400).json({ status: 'error', message: dataValidation.message });
    }

    const createdBy = req.userDetails?.data?.id || null;

    const result = await Templates.create({
      title: ttl,
      type: normalizedType,
      price: normalizedType === 'PAID' ? price : null,
      thumbnailUrl: thumbnailUrl !== undefined ? thumbnailUrl : null,
      data: dataStr,
      categoryId,
      isFeatured: !!isFeatured,
      isActive: isActive === undefined ? true : !!isActive,
      createdBy
    });

    return res.status(201).json({ status: 'success', data: { id: result.insertId } });
  } catch (err) {
    console.error('createTemplate error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.updateTemplate = async (req, res) => {
  try {
    const id = parseIntSafe(req.params.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }

    const patch = { ...(req.body || {}) };

    if (patch.type !== undefined) {
      patch.type = patch.type === 'PAID' ? 'PAID' : 'FREE';
      if (patch.type === 'PAID' && patch.price !== undefined) {
        const p = patch.price === 0 ? 0 : parseFloat(patch.price);
        if (!Number.isFinite(p) || p <= 0) {
          return res.status(400).json({ status: 'error', message: 'Price is required for PAID templates' });
        }
      }
      if (patch.type === 'FREE') {
        patch.price = null;
      }
    }

    if (patch.data !== undefined) {
      const dataStr = typeof patch.data === 'string' ? patch.data : JSON.stringify(patch.data ?? '');
      const dataValidation = validateTemplateDataString(dataStr);
      if (!dataValidation.ok) {
        return res.status(400).json({ status: 'error', message: dataValidation.message });
      }
      patch.data = dataStr;
    }

    if (patch.thumbnailUrl !== undefined && patch.thumbnailUrl !== null) {
      patch.thumbnailUrl = String(patch.thumbnailUrl).trim();
    }

    const result = await Templates.updateById(id, patch);
    if (!result.affectedRows) {
      return res.status(404).json({ status: 'error', message: 'Template not found' });
    }

    return res.json({ status: 'success', message: 'Template updated' });
  } catch (err) {
    console.error('updateTemplate error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.deleteTemplate = async (req, res) => {
  try {
    const id = parseIntSafe(req.params.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }

    const result = await Templates.deleteById(id);
    if (!result.affectedRows) {
      return res.status(404).json({ status: 'error', message: 'Template not found' });
    }

    return res.json({ status: 'success', message: 'Template deleted' });
  } catch (err) {
    console.error('deleteTemplate error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

function mapPublicTemplateRow(r) {
  let parsed = null;
  try {
    parsed = JSON.parse(r.data);
  } catch {
    parsed = null;
  }
  return {
    id: r.id,
    title: r.title,
    type: r.type,
    price: r.price,
    thumbnailUrl: r.thumbnailUrl,
    categoryId: r.categoryId,
    isFeatured: !!r.isFeatured,
    created_at: r.created_at,
    template: parsed
  };
}

exports.getTemplatePublic = async (req, res) => {
  try {
    const id = parseIntSafe(req.params.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }

    const row = await Templates.getById(id);
    if (!row || !row.isActive) {
      return res.status(404).json({ status: 'error', message: 'Template not found' });
    }

    return res.json({ status: 'success', data: mapPublicTemplateRow(row) });
  } catch (err) {
    console.error('getTemplatePublic error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.getTemplate = async (req, res) => {
  try {
    const id = parseIntSafe(req.params.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }

    const row = await Templates.getById(id);
    if (!row) {
      return res.status(404).json({ status: 'error', message: 'Template not found' });
    }

    return res.json({ status: 'success', data: row });
  } catch (err) {
    console.error('getTemplate error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.listTemplatesAdmin = async (req, res) => {
  try {
    const result = await Templates.listAdmin(req.query || {});
    return res.json({ status: 'success', data: result.data, pagination: result.pagination });
  } catch (err) {
    console.error('listTemplatesAdmin error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.listTemplatesPublic = async (req, res) => {
  try {
    const result = await Templates.listPublic(req.query || {});

    // Parse template data into object for customer side convenience
    const mapped = (result.data || []).map(mapPublicTemplateRow);

    return res.json({ status: 'success', data: mapped, pagination: result.pagination });
  } catch (err) {
    console.error('listTemplatesPublic error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};
