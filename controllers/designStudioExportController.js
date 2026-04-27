/**
 * Design Studio Export Controller
 * 
 * Vercel-compatible export: returns the HTML for client-side rendering.
 * Puppeteer is NOT used here because it cannot run on Vercel serverless.
 * 
 * The export flow:
 *  - PNG/JPG: Frontend uses html2canvas to capture the canvas and downloads it
 *  - PDF:     Frontend uses jsPDF + html2canvas to generate PDF
 *  - This endpoint provides the design data + a pre-built HTML string for reference
 */

function parseIntSafe(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function safeFileBase(name) {
  return String(name || 'design')
    .trim()
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'design';
}

function buildExportHtml(payload) {
  const width = parseIntSafe(payload.widthPx) || 800;
  const height = parseIntSafe(payload.heightPx) || 600;
  const backgroundColor = payload.backgroundColor || '#ffffff';
  const backgroundImage = payload.backgroundImage || null;
  const elements = Array.isArray(payload.elements) ? payload.elements : [];

  const style = `
    html, body { margin:0; padding:0; }
    body { background: transparent; }
    * { box-sizing: border-box; }
    img { display:block; }
    #root {
      width:${width}px;
      height:${height}px;
      overflow:hidden;
      position:relative;
      background:${backgroundColor};
      font-family: Inter, Poppins, Roboto, Arial, sans-serif;
    }
    .bg {
      position:absolute;
      inset:0;
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
    }
    .design-element { position:absolute; }
    .text-box {
      width:100%;
      height:100%;
      display:flex;
      align-items:center;
    }
    svg { overflow: visible; }
  `;

  const bgStyle = backgroundImage
    ? `background-image:url('${String(backgroundImage).replace(/'/g, "\\'")}');`
    : '';

  const escapeHtml = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const renderElement = (el) => {
    const x = Number(el?.x) || 0;
    const y = Number(el?.y) || 0;
    const w = Math.max(0, Number(el?.width) || 0);
    const h = Math.max(0, Number(el?.height) || 0);
    if (!w || !h) return '';

    const rotate = Number(el?.rotation) || 0;
    const opacity = el?.opacity === undefined ? 1 : Number(el.opacity);
    const z = el?.zIndex === undefined ? 1 : Number(el.zIndex);
    const display = el?.isVisible === false ? 'none' : 'block';
    const baseStyle = `left:${x}px; top:${y}px; width:${w}px; height:${h}px; transform:rotate(${rotate}deg); transform-origin:50% 50%; opacity:${opacity}; z-index:${z}; display:${display};`;

    if (el.type === 'image' && el.image && el.image.src) {
      const src = String(el.image.src).replace(/"/g, '&quot;');
      return `<div class="design-element" style="${baseStyle}"><img src="${src}" style="width:${w}px; height:${h}px;" /></div>`;
    }

    if (el.type === 'text' && el.text) {
      const txt = escapeHtml(el.text.content);
      const fontFamily = el.text.fontFamily || 'Arial';
      const fontSize = Number(el.text.fontSize) || 24;
      const fontWeight = el.text.fontWeight || 400;
      const color = el.text.color || '#111827';
      const alignment = el.text.alignment || 'left';
      const justify = alignment === 'center' ? 'center' : (alignment === 'right' ? 'flex-end' : 'flex-start');
      const fontStyle = el.text.isItalic ? 'italic' : 'normal';
      const textDecoration = el.text.isUnderline ? 'underline' : 'none';
      return `<div class="design-element" style="${baseStyle}"><div class="text-box" style="justify-content:${justify}; font-family:${fontFamily}; font-size:${fontSize}px; font-weight:${fontWeight}; font-style:${fontStyle}; text-decoration:${textDecoration}; color:${color}; text-align:${alignment};">${txt}</div></div>`;
    }

    if (el.type === 'shape' && el.shape) {
      const fillColor = el.shape.fillColor || '#000000';
      const strokeColor = el.shape.strokeColor || 'transparent';
      const strokeWidth = Number(el.shape.strokeWidth) || 0;
      const shapeType = el.shape.type || 'rectangle';
      const borderRadius = shapeType === 'circle' ? '50%' : '0';
      return `<div class="design-element" style="${baseStyle}"><div style="width:100%; height:100%; background:${fillColor}; border:${strokeWidth}px solid ${strokeColor}; border-radius:${borderRadius};"></div></div>`;
    }

    if (el.type === 'draw' && el.draw && Array.isArray(el.draw.points)) {
      const stroke = el.draw.color || '#ef4444';
      const strokeWidth = Number(el.draw.strokeWidth) || 6;
      const pts = el.draw.points || [];
      if (!pts.length) return '';
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      return `<div class="design-element" style="${baseStyle}"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${d}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"></path></svg></div>`;
    }

    return '';
  };

  const elsHtml = elements.map(renderElement).join('\n');

  return `<!doctype html><html><head><meta charset="utf-8" /><style>${style}</style></head><body><div id="root"><div class="bg" style="${bgStyle}"></div>${elsHtml}</div></body></html>`;
}

/**
 * POST /api/design-studio/export
 * 
 * Returns design data for client-side export.
 * The actual PNG/JPG/PDF generation happens on the frontend using html2canvas + jsPDF.
 * 
 * Body: { widthPx, heightPx, backgroundColor, backgroundImage, elements, type, filenameBase }
 * Response: { status, html, filenameBase, type, widthPx, heightPx }
 */
exports.exportDesign = async (req, res) => {
  try {
    const body = req.body || {};
    const type = (body.type || 'PNG').toUpperCase();

    if (!['PNG', 'JPG', 'PDF'].includes(type)) {
      return res.status(400).json({ status: 'error', message: 'Invalid export type. Use PNG, JPG, or PDF.' });
    }

    const width = parseIntSafe(body.widthPx) || 800;
    const height = parseIntSafe(body.heightPx) || 600;
    const filenameBase = safeFileBase(body.filenameBase || 'design');

    // Build the HTML representation of the design
    const html = buildExportHtml(body);

    // Return the HTML + metadata so the frontend can render and export
    return res.status(200).json({
      status: 'success',
      html,
      filenameBase,
      type,
      widthPx: width,
      heightPx: height,
      message: 'Design data ready for client-side export'
    });

  } catch (err) {
    console.error('exportDesign error:', err);
    return res.status(500).json({ status: 'error', message: 'Export failed: ' + err.message });
  }
};
