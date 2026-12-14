/**
 * Pure offline SVG XSS sanitizer, size minifier, Data-URI encoder, and React JSX generator.
 */

const JSX_ATTR_MAP = Object.freeze({
  class: 'className',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-dashoffset': 'strokeDashoffset',
  'stroke-miterlimit': 'strokeMiterlimit',
  'stroke-opacity': 'strokeOpacity',
  'fill-rule': 'fillRule',
  'clip-rule': 'clipRule',
  'fill-opacity': 'fillOpacity',
  'stop-color': 'stopColor',
  'stop-opacity': 'stopOpacity',
  'xmlns:xlink': 'xmlnsXlink',
  'xlink:href': 'xlinkHref',
});

export function sanitizeAndOptimizeSvg(rawSvg) {
  const src = String(rawSvg || '');
  const warnings = [];
  let out = src;

  if (/<script\b/i.test(out)) warnings.push('Stripped <script> tag');
  if (/<foreignObject\b/i.test(out)) warnings.push('Stripped <foreignObject> tag');
  if (/\son[a-z]+\s*=/i.test(out)) warnings.push('Stripped inline event handler attribute(s)');
  if (/javascript:/i.test(out)) warnings.push('Neutralized javascript: URI');

  out = out
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const origBytes = src.length;
  const cleanBytes = out.length;
  const savedPct = origBytes > 0 ? Number((((origBytes - cleanBytes) / origBytes) * 100).toFixed(1)) : 0;
  const viewBox = /viewBox=["']([^"']+)["']/i.exec(out)?.[1] || '';

  return {
    ok: out.startsWith('<svg'),
    svg: out,
    viewBox,
    origBytes,
    cleanBytes,
    savedPct,
    warnings,
  };
}

export function svgToReactJsx(rawSvg, componentName = 'CustomIcon') {
  const { svg } = sanitizeAndOptimizeSvg(rawSvg);
  const safeName = String(componentName || 'CustomIcon').replace(/[^A-Za-z0-9_]/g, '') || 'CustomIcon';
  let jsx = svg;
  for (const [k, v] of Object.entries(JSX_ATTR_MAP)) {
    const re = new RegExp(`\\b${k.replace(':', '\\:')}=`, 'g');
    jsx = jsx.replace(re, `${v}=`);
  }
  jsx = jsx.replace(/^<svg\b/, '<svg {...props}');
  return `export function ${safeName}(props) {\n  return (\n    ${jsx}\n  );\n}\n`;
}

export function svgToDataUri(rawSvg) {
  const { svg } = sanitizeAndOptimizeSvg(rawSvg);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
