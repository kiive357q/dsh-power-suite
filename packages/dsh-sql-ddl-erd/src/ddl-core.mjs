// Offline SQL CREATE TABLE DDL parser -> Mermaid erDiagram & TypeScript DTOs

function stripSqlComments(sql) {
  return String(sql ?? '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, '');
}

function unquoteIdent(s) {
  return String(s ?? '').trim().replace(/^["`\[\]]+|["`\[\]]+$/g, '').split('.').pop();
}

function splitTopLevelCommas(body) {
  const parts = [];
  let cur = '';
  let depth = 0;
  let inSingle = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "'" && body[i - 1] !== '\\') { inSingle = !inSingle; cur += ch; continue; }
    if (!inSingle) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        if (cur.trim()) parts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

export function parseSqlDdl(rawSql) {
  const src = stripSqlComments(rawSql);
  const tables = [];
  const relations = [];

  const createRe = /CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z0-9_."`\[\]]+)\s*\(/gi;
  let m;
  while ((m = createRe.exec(src)) !== null) {
    const tableName = unquoteIdent(m[1]);
    let idx = createRe.lastIndex;
    let depth = 1;
    while (idx < src.length && depth > 0) {
      if (src[idx] === '(') depth++;
      else if (src[idx] === ')') depth--;
      idx++;
    }
    const body = src.slice(createRe.lastIndex, idx - 1);
    const items = splitTopLevelCommas(body);
    const cols = [];
    const colMap = new Map();

    for (const item of items) {
      const upper = item.toUpperCase();
      if (/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i.test(item)) {
        const pkMatch = /PRIMARY\s+KEY\s*\(([^)]+)\)/i.exec(item);
        for (const c of pkMatch[1].split(',').map(unquoteIdent)) {
          if (colMap.has(c)) colMap.get(c).pk = true;
        }
        continue;
      }
      if (/^(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([A-Za-z0-9_."`\[\]]+)\s*(?:\(([^)]+)\))?/i.test(item)) {
        const fkMatch = /FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([A-Za-z0-9_."`\[\]]+)\s*(?:\(([^)]+)\))?/i.exec(item);
        const colName = unquoteIdent(fkMatch[1]);
        const refTable = unquoteIdent(fkMatch[2]);
        const refCol = unquoteIdent(fkMatch[3] || 'id');
        if (colMap.has(colName)) colMap.get(colName).fk = { table: refTable, column: refCol };
        relations.push({ fromTable: tableName, fromCol: colName, toTable: refTable, toCol: refCol });
        continue;
      }
      if (/^(?:CONSTRAINT|UNIQUE|CHECK|INDEX|KEY)\b/i.test(upper)) continue;

      const cm = /^([A-Za-z0-9_"`\[\]]+)\s+([A-Za-z0-9_]+(?:\s*\([^)]*\))?)(.*)$/s.exec(item);
      if (!cm) continue;
      const name = unquoteIdent(cm[1]);
      const sqlType = cm[2].replace(/\s+/g, '');
      const rest = cm[3] || '';
      const pk = /\bPRIMARY\s+KEY\b/i.test(rest);
      const notNull = pk || /\bNOT\s+NULL\b/i.test(rest);
      const unique = /\bUNIQUE\b/i.test(rest);
      let fk = null;
      const refMatch = /\bREFERENCES\s+([A-Za-z0-9_."`\[\]]+)\s*(?:\(([^)]+)\))?/i.exec(rest);
      if (refMatch) {
        fk = { table: unquoteIdent(refMatch[1]), column: unquoteIdent(refMatch[2] || 'id') };
        relations.push({ fromTable: tableName, fromCol: name, toTable: fk.table, toCol: fk.column });
      }
      const colObj = { name, type: sqlType, pk, notNull, unique, fk };
      cols.push(colObj);
      colMap.set(name, colObj);
    }

    tables.push({ name: tableName, columns: cols });
  }

  return { tables, relations };
}

export function ddlToMermaidErd(parsed) {
  const lines = ['erDiagram'];
  for (const t of parsed.tables) {
    lines.push(`  ${t.name} {`);
    for (const c of t.columns) {
      const cleanType = c.type.replace(/[^A-Za-z0-9_]/g, '_');
      const badges = [];
      if (c.pk) badges.push('PK');
      if (c.fk) badges.push('FK');
      if (c.unique && !c.pk) badges.push('UK');
      lines.push(`    ${cleanType} ${c.name}${badges.length ? ` ${badges.join(',')}` : ''}`);
    }
    lines.push('  }');
  }
  for (const r of parsed.relations) {
    lines.push(`  ${r.toTable} ||--o{ ${r.fromTable} : "${r.fromCol}"`);
  }
  return lines.join('\n');
}

function sqlTypeToTs(sqlType) {
  const base = String(sqlType).toLowerCase().replace(/\(.*\)$/, '');
  if (['int', 'integer', 'bigint', 'smallint', 'tinyint', 'serial', 'bigserial', 'real', 'float', 'double', 'numeric', 'decimal'].includes(base)) return 'number';
  if (['bool', 'boolean'].includes(base)) return 'boolean';
  if (['json', 'jsonb'].includes(base)) return 'Record<string, unknown>';
  if (['bytea', 'blob', 'binary'].includes(base)) return 'Uint8Array';
  return 'string';
}

function toPascal(name) {
  return String(name).split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
}

export function ddlToTypeScript(parsed) {
  return parsed.tables.map((t) => {
    const lines = [`export interface ${toPascal(t.name)}Row {`];
    for (const c of t.columns) {
      const tsType = sqlTypeToTs(c.type);
      lines.push(`  ${c.name}: ${c.notNull ? tsType : `${tsType} | null`};`);
    }
    lines.push('}');
    return lines.join('\n');
  }).join('\n\n');
}
