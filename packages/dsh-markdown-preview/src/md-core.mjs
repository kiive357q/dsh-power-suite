/**
 * Zero-dependency XSS-safe Markdown parser, TOC extractor, stats calculator & standalone HTML builder.
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function slugifyHeading(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64) || 'section';
}

function renderInline(raw) {
  let s = escapeHtml(raw);
  // Inline code first via placeholder tokens so emphasis does not touch code
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_m, inner) => {
    const idx = codes.push(`<code>${inner}</code>`) - 1;
    return `\x00CODE${idx}\x00`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  // Safe http/https links only (blocks javascript: XSS)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  s = s.replace(/\x00CODE(\d+)\x00/g, (_m, i) => codes[Number(i)]);
  return s;
}

export function extractToc(markdown) {
  const headings = [];
  let inFence = false;
  for (const line of String(markdown || '').split(/\r?\n/)) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (m) {
      headings.push({
        level: m[1].length,
        text: m[2].trim(),
        slug: slugifyHeading(m[2]),
      });
    }
  }
  return headings;
}

export function computeDocStats(markdown) {
  const text = String(markdown || '');
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9_'-]+/g) || []).length;
  const totalUnits = cjk + words;
  const readingMinutes = Math.max(1, Math.ceil(totalUnits / 240));
  const lines = text ? text.split(/\r?\n/).length : 0;
  const headings = extractToc(text).length;
  return { chars: text.length, lines, words, cjk, headings, readingMinutes };
}

export function renderMarkdownHtml(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fence = /^```([A-Za-z0-9_+-]*)/.exec(line.trim());
    if (fence) {
      const lang = escapeHtml(fence[1] || '');
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        buf.push(escapeHtml(lines[i]));
        i += 1;
      }
      i += 1;
      out.push(`<pre><code class="lang-${lang}">${buf.join('\n')}</code></pre>`);
      continue;
    }

    // Heading
    const hm = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (hm) {
      const lv = hm[1].length;
      const slug = slugifyHeading(hm[2]);
      out.push(`<h${lv} id="${escapeHtml(slug)}">${renderInline(hm[2])}</h${lv}>`);
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      out.push('<hr />');
      i += 1;
      continue;
    }

    // Blockquote
    if (line.startsWith('>')) {
      const q = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        q.push(renderInline(lines[i].replace(/^>\s?/, '')));
        i += 1;
      }
      out.push(`<blockquote>${q.join('<br />')}</blockquote>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*+]\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // GFM simple table
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const splitRow = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const headers = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      out.push(
        `<table><thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>` +
        `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
      );
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*[-*+]\s)/.test(lines[i])) {
      para.push(renderInline(lines[i]));
      i += 1;
    }
    out.push(`<p>${para.join(' ')}</p>`);
  }

  return out.join('\n');
}

export function buildStandaloneHtml(markdown, { title = 'Markdown Document', theme = 'dark' } = {}) {
  const body = renderMarkdownHtml(markdown);
  const bg = theme === 'light' ? '#ffffff' : '#0b101b';
  const fg = theme === 'light' ? '#1e293b' : '#e6edf8';
  const codeBg = theme === 'light' ? '#f1f5f9' : '#131d31';
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title><style>body{max-width:820px;margin:32px auto;padding:0 20px;font:15px/1.65 system-ui,sans-serif;background:${bg};color:${fg};}pre{background:${codeBg};padding:12px;border-radius:8px;overflow:auto;}code{background:${codeBg};padding:2px 5px;border-radius:4px;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #64748b55;padding:6px 10px;text-align:left;}blockquote{border-left:3px solid #60a5fa;margin:8px 0;padding-left:12px;opacity:.85;}</style></head><body>${body}</body></html>`;
}
