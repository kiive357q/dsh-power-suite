// Offline zero-dependency XML/HTML well-formedness parser, pretty-printer & JSON converter

const HTML_VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

function parseAttributes(attrText) {
  const attrs = {};
  const re = /([A-Za-z_:@][A-Za-z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(attrText)) !== null) {
    attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? true;
  }
  return attrs;
}

export function parseXmlTree(rawSource, { htmlMode = false } = {}) {
  const src = String(rawSource ?? '');
  const tokenRe = /(<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![A-Za-z][^>]*>|<\/?[A-Za-z_][A-Za-z0-9_.:-]*(?:\s+[^<>]*?)?\/?>|[^<]+)/g;
  const errors = [];
  const stack = [];
  const roots = [];
  const tagCounts = {};
  let nodeCount = 0;
  let maxDepth = 0;

  let m;
  while ((m = tokenRe.exec(src)) !== null) {
    const tok = m[0];
    if (tok.startsWith('<!--') || tok.startsWith('<?') || tok.startsWith('<!DOCTYPE') || tok.startsWith('<!doctype')) {
      continue;
    }
    if (tok.startsWith('<![CDATA[')) {
      const text = tok.slice(9, -3);
      if (stack.length && text) {
        const cur = stack[stack.length - 1];
        cur.text = cur.text ? `${cur.text}${text}` : text;
      }
      continue;
    }
    if (tok.startsWith('</')) {
      const closeName = tok.slice(2, -1).trim();
      if (!stack.length) {
        errors.push(`Unexpected closing tag </${closeName}> with empty stack`);
        continue;
      }
      const top = stack[stack.length - 1];
      const matches = htmlMode ? top.tag.toLowerCase() === closeName.toLowerCase() : top.tag === closeName;
      if (!matches) {
        errors.push(`Mismatched closing tag </${closeName}> (expected </${top.tag}>)`);
        const idx = stack.map((n) => (htmlMode ? n.tag.toLowerCase() : n.tag)).lastIndexOf(htmlMode ? closeName.toLowerCase() : closeName);
        if (idx >= 0) stack.splice(idx);
      } else {
        stack.pop();
      }
      continue;
    }
    if (tok.startsWith('<')) {
      const selfClosing = tok.endsWith('/>');
      const inner = tok.slice(1, selfClosing ? -2 : -1).trim();
      const sp = inner.search(/\s/);
      const tag = sp === -1 ? inner : inner.slice(0, sp);
      const attrPart = sp === -1 ? '' : inner.slice(sp + 1);
      const attrs = parseAttributes(attrPart);
      const node = { tag, attrs, text: '', children: [] };
      nodeCount++;
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;

      if (stack.length) {
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }

      const isVoid = htmlMode && HTML_VOID_TAGS.has(tag.toLowerCase());
      if (!selfClosing && !isVoid) {
        stack.push(node);
        if (stack.length > maxDepth) maxDepth = stack.length;
      } else {
        const d = stack.length + 1;
        if (d > maxDepth) maxDepth = d;
      }
      continue;
    }

    const trimmed = tok.trim();
    if (trimmed && stack.length) {
      const cur = stack[stack.length - 1];
      cur.text = cur.text ? `${cur.text} ${trimmed}` : trimmed;
    }
  }

  for (let i = stack.length - 1; i >= 0; i--) {
    errors.push(`Unclosed tag <${stack[i].tag}>`);
  }
  if (!htmlMode && roots.length > 1) {
    errors.push(`XML requires a single root element (found ${roots.length})`);
  }

  return {
    valid: errors.length === 0 && nodeCount > 0,
    errors,
    nodeCount,
    maxDepth,
    tagCounts,
    roots,
  };
}

function serializeNode(node, depth, step) {
  const pad = step > 0 ? ' '.repeat(depth * step) : '';
  const nl = step > 0 ? '\n' : '';
  const attrStr = Object.entries(node.attrs)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${String(v).replace(/"/g, '&quot;')}"`))
    .join('');

  if (!node.children.length && !node.text) {
    return `${pad}<${node.tag}${attrStr} />`;
  }
  if (!node.children.length) {
    return `${pad}<${node.tag}${attrStr}>${node.text}</${node.tag}>`;
  }
  const inner = [];
  if (node.text) inner.push(`${step > 0 ? ' '.repeat((depth + 1) * step) : ''}${node.text}`);
  for (const ch of node.children) inner.push(serializeNode(ch, depth + 1, step));
  return `${pad}<${node.tag}${attrStr}>${nl}${inner.join(nl)}${nl}${pad}</${node.tag}>`;
}

export function formatXml(rawSource, { indent = 2, htmlMode = false } = {}) {
  const parsed = parseXmlTree(rawSource, { htmlMode });
  const nl = indent > 0 ? '\n' : '';
  const formatted = parsed.roots.map((r) => serializeNode(r, 0, indent)).join(nl);
  return { ...parsed, formatted };
}
