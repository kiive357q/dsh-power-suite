/**
 * Pure offline BibTeX parser, quality linter, and APA / IEEE / GB/T 7714 citation formatter.
 */

function stripBraces(val) {
  let s = String(val || '').trim();
  if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('"') && s.endsWith('"'))) {
    s = s.slice(1, -1).trim();
  }
  return s.replace(/[{}]/g, '').replace(/\s+/g, ' ');
}

export function parseBibtex(rawText) {
  const src = String(rawText || '');
  const entries = [];
  let i = 0;

  while (i < src.length) {
    const at = src.indexOf('@', i);
    if (at < 0) break;
    const hdr = /^@([a-zA-Z]+)\s*[{(]\s*([^,\s]+)\s*,/.exec(src.slice(at));
    if (!hdr) {
      i = at + 1;
      continue;
    }
    const type = hdr[1].toLowerCase();
    const key = hdr[2].trim();
    const openIdx = src.indexOf('{', at) >= 0 && (src.indexOf('(', at) < 0 || src.indexOf('{', at) < src.indexOf('(', at))
      ? src.indexOf('{', at)
      : src.indexOf('(', at);
    const openCh = src[openIdx];
    const closeCh = openCh === '{' ? '}' : ')';

    // Match balanced outer entry block
    let depth = 0;
    let end = openIdx;
    for (; end < src.length; end += 1) {
      if (src[end] === openCh) depth += 1;
      else if (src[end] === closeCh) {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const bodyStart = at + hdr[0].length;
    const body = src.slice(bodyStart, end);
    const fields = parseFields(body);
    entries.push({ type, key, fields });
    i = end + 1;
  }
  return entries;
}

function parseFields(body) {
  const fields = {};
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /[\s,]/.test(body[i])) i += 1;
    if (i >= body.length) break;
    const km = /^([a-zA-Z0-9_-]+)\s*=\s*/.exec(body.slice(i));
    if (!km) {
      const nextComma = body.indexOf(',', i);
      if (nextComma < 0) break;
      i = nextComma + 1;
      continue;
    }
    const name = km[1].toLowerCase();
    i += km[0].length;
    let val = '';
    if (body[i] === '{') {
      let depth = 0;
      const start = i;
      while (i < body.length) {
        if (body[i] === '{') depth += 1;
        else if (body[i] === '}') {
          depth -= 1;
          if (depth === 0) { i += 1; break; }
        }
        i += 1;
      }
      val = body.slice(start, i);
    } else if (body[i] === '"') {
      const start = i;
      i += 1;
      while (i < body.length && !(body[i] === '"' && body[i - 1] !== '\\')) i += 1;
      i += 1;
      val = body.slice(start, i);
    } else {
      const start = i;
      while (i < body.length && body[i] !== ',' && body[i] !== '\n') i += 1;
      val = body.slice(start, i);
    }
    fields[name] = stripBraces(val);
  }
  return fields;
}

export function lintBibtex(entries) {
  const seen = new Set();
  const duplicateKeys = [];
  const warnings = [];
  for (const e of entries) {
    if (seen.has(e.key)) duplicateKeys.push(e.key);
    seen.add(e.key);
    for (const req of ['author', 'title', 'year']) {
      if (!e.fields[req]) warnings.push(`${e.key}: missing required field "${req}"`);
    }
    if (e.fields.year && !/^\d{4}$/.test(e.fields.year)) {
      warnings.push(`${e.key}: non-standard year "${e.fields.year}"`);
    }
    if (!e.fields.doi && !e.fields.url) {
      warnings.push(`${e.key}: missing DOI or URL (recommended for traceability)`);
    }
  }
  return { count: entries.length, duplicateKeys: [...new Set(duplicateKeys)], warnings };
}

export function formatCitation(entry, style = 'apa', index = 1) {
  const f = entry.fields || {};
  const authors = (f.author || 'Unknown Author').split(/\s+and\s+/i).map((a) => a.trim()).filter(Boolean);
  const authorStr = authors.length > 3 ? `${authors.slice(0, 3).join(', ')}, et al.` : authors.join(', ');
  const year = f.year || 'n.d.';
  const title = f.title || 'Untitled';
  const venue = f.journal || f.booktitle || f.publisher || '';
  const doi = f.doi ? ` https://doi.org/${f.doi.replace(/^https?:\/\/doi\.org\//i, '')}` : '';

  const st = String(style || 'apa').toLowerCase();
  if (st === 'ieee') {
    return `[${index}] ${authorStr}, "${title}," ${venue ? `${venue}, ` : ''}${year}.${doi}`.trim();
  }
  if (st === 'gbt') {
    const mark = entry.type === 'article' ? '[J]' : entry.type === 'inproceedings' ? '[C]' : '[M]';
    return `[${index}] ${authorStr}. ${title}${mark}. ${venue ? `${venue}, ` : ''}${year}.${doi}`.trim();
  }
  // APA default
  return `${authorStr} (${year}). ${title}.${venue ? ` ${venue}.` : ''}${doi}`.trim();
}
