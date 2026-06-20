/**
 * Canonical AI → Design Studio JSON contract.
 * Keeps payloads minimal so models use fewer tokens while meeting editor requirements.
 */

const DESIGN_GENERATE_SYSTEM_PROMPT = `You are a print design JSON generator for a Canva-like editor.
Return ONLY valid JSON (no markdown). Follow this compact schema:

{
  "version": 1,
  "name": "string",
  "backgroundColor": "#hex",
  "pages": [
    {
      "label": "Page 1",
      "backgroundColor": "#hex",
      "elements": [
        {
          "type": "text|shape|image",
          "x": number, "y": number, "width": number, "height": number,
          "rotation": 0, "opacity": 1,
          "text": { "content": "...", "fontFamily": "Inter", "fontSize": 24, "fontWeight": "400", "color": "#111827", "alignment": "left|center|right" },
          "shape": { "type": "rectangle|circle|line|star-5|...", "fillColor": "#hex", "strokeColor": "#hex", "strokeWidth": 0 }
        }
      ]
    }
  ]
}

Rules:
- Canvas size is provided; keep all elements inside safe margin.
- Use few elements (3-12) with clear hierarchy: headline, subtext, CTA/shape.
- Prefer web-safe fonts: Inter, Poppins, Roboto, Montserrat.
- No element "id" field (server adds ids).
- For print: high contrast text, no tiny fonts below 10px.
- If user asks visiting card / banner / poster, layout accordingly.`;

function generateId() {
  return `el_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function normalizeElement(el, index, canvas) {
  const type = ['text', 'shape', 'image', 'frame', 'draw'].includes(el?.type) ? el.type : 'shape';
  const width = clamp(Number(el.width) || 100, 1, canvas.widthPx);
  const height = clamp(Number(el.height) || 40, 1, canvas.heightPx);
  const safe = canvas.safeMarginPx || 20;
  const x = clamp(Number(el.x) || safe, 0, Math.max(0, canvas.widthPx - width));
  const y = clamp(Number(el.y) || safe, 0, Math.max(0, canvas.heightPx - height));

  const base = {
    id: generateId(),
    type,
    x,
    y,
    width,
    height,
    rotation: clamp(Number(el.rotation) || 0, 0, 360),
    opacity: el.opacity == null ? 1 : clamp(Number(el.opacity) <= 1 ? Number(el.opacity) : Number(el.opacity) / 100, 0, 1),
    zIndex: index + 1,
    isLocked: false,
    isVisible: true
  };

  if (type === 'text') {
    const t = el.text || {};
    base.text = {
      content: String(t.content || 'Text').slice(0, 2000),
      fontFamily: t.fontFamily || 'Inter',
      fontSize: clamp(Number(t.fontSize) || 24, 6, 400),
      fontWeight: String(t.fontWeight || '400'),
      fontStyle: t.fontStyle === 'italic' ? 'italic' : 'normal',
      textDecoration: t.textDecoration === 'underline' ? 'underline' : 'none',
      letterSpacing: Number(t.letterSpacing) || 0,
      lineHeight: Number(t.lineHeight) || 1.2,
      color: t.color || '#111827',
      alignment: ['left', 'center', 'right'].includes(t.alignment) ? t.alignment : 'left'
    };
  }

  if (type === 'shape') {
    const s = el.shape || {};
    base.shape = {
      type: s.type || 'rectangle',
      fillColor: s.fillColor || '#f55b04',
      strokeColor: s.strokeColor || 'transparent',
      strokeWidth: clamp(Number(s.strokeWidth) || 0, 0, 50)
    };
  }

  if (type === 'image' && el.image?.src) {
    base.image = {
      src: el.image.src,
      dpi: Number(el.image.dpi) || 0,
      colorMode: el.image.colorMode === 'CMYK' ? 'CMYK' : 'RGB',
      originalWidth: Number(el.image.originalWidth) || width,
      originalHeight: Number(el.image.originalHeight) || height
    };
  }

  return base;
}

function normalizeAiDesign(raw, canvas) {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!data || typeof data !== 'object') throw new Error('Invalid AI design JSON');

  const pagesIn = Array.isArray(data.pages) && data.pages.length ? data.pages : [
    { label: 'Page 1', backgroundColor: data.backgroundColor, elements: data.elements || [] }
  ];

  const pages = pagesIn.map((p, pi) => {
    const elements = (Array.isArray(p.elements) ? p.elements : []).map((el, i) => normalizeElement(el, i, canvas));
    return {
      id: `page_${pi + 1}`,
      label: p.label || `Page ${pi + 1}`,
      backgroundColor: p.backgroundColor || data.backgroundColor || '#ffffff',
      backgroundImage: p.backgroundImage || null,
      elements
    };
  });

  const firstPage = pages[0];
  return {
    version: 1,
    name: String(data.name || 'AI Design').slice(0, 255),
    categoryId: canvas.categoryId,
    widthPx: canvas.widthPx,
    heightPx: canvas.heightPx,
    bleedPx: canvas.bleedPx ?? 12,
    safeMarginPx: canvas.safeMarginPx ?? 20,
    backgroundColor: data.backgroundColor || firstPage.backgroundColor || '#ffffff',
    backgroundImage: data.backgroundImage || null,
    elements: firstPage.elements,
    pages
  };
}

function extractJsonFromModelText(text) {
  const s = String(text || '').trim();
  if (!s) throw new Error('Empty AI response');
  try {
    return JSON.parse(s);
  } catch {
    const match = s.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('AI did not return JSON');
    return JSON.parse(match[0]);
  }
}

function getSchemaDocumentation() {
  return {
    version: 1,
    description: 'AI design output consumed by CUSTOMER design-studio',
    requiredTopLevel: ['version', 'name', 'pages'],
    canvasContext: 'Server injects widthPx, heightPx, bleedPx, safeMarginPx from product category',
    elementTypes: ['text', 'shape', 'image', 'frame', 'draw'],
    example: {
      version: 1,
      name: 'Visiting Card - Acme',
      backgroundColor: '#ffffff',
      pages: [
        {
          label: 'Front',
          backgroundColor: '#ffffff',
          elements: [
            {
              type: 'shape',
              x: 0,
              y: 0,
              width: 212,
              height: 60,
              shape: { type: 'rectangle', fillColor: '#f55b04', strokeWidth: 0 }
            },
            {
              type: 'text',
              x: 24,
              y: 80,
              width: 180,
              height: 40,
              text: {
                content: 'Acme Print Co.',
                fontFamily: 'Montserrat',
                fontSize: 22,
                fontWeight: '700',
                color: '#111827',
                alignment: 'left'
              }
            }
          ]
        }
      ]
    }
  };
}

module.exports = {
  DESIGN_GENERATE_SYSTEM_PROMPT,
  normalizeAiDesign,
  extractJsonFromModelText,
  getSchemaDocumentation
};
