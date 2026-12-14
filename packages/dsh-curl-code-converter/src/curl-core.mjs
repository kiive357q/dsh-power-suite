// Offline cURL tokenizer & code generator for fetch(), Python httpx, Go net/http & PowerShell

export function tokenizeShell(cmd) {
  const cleaned = String(cmd ?? '').replace(/\\\r?\n/g, ' ').trim();
  const tokens = [];
  let cur = '';
  let quote = null;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (quote) {
      if (quote === "'" && ch === "'") { quote = null; continue; }
      if (quote === '"' && ch === '\\' && i + 1 < cleaned.length) { cur += cleaned[++i]; continue; }
      if (quote === '"' && ch === '"') { quote = null; continue; }
      cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch === '\\' && i + 1 < cleaned.length) { cur += cleaned[++i]; continue; }
    if (/\s/.test(ch)) {
      if (cur) { tokens.push(cur); cur = ''; }
      continue;
    }
    cur += ch;
  }
  if (cur) tokens.push(cur);
  return tokens;
}

export function parseCurlCommand(cmd) {
  const tokens = tokenizeShell(cmd);
  if (!tokens.length) throw new Error('Empty cURL command');
  let i = tokens[0].toLowerCase() === 'curl' ? 1 : 0;

  let url = '';
  let method = null;
  const headers = {};
  const dataParts = [];
  let basicAuth = null;

  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === '-X' || tok === '--request') {
      method = String(tokens[++i] || 'GET').toUpperCase();
    } else if (tok === '-I' || tok === '--head') {
      method = 'HEAD';
    } else if (tok === '-H' || tok === '--header') {
      const h = String(tokens[++i] || '');
      const idx = h.indexOf(':');
      if (idx > 0) headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
    } else if (tok === '-A' || tok === '--user-agent') {
      headers['User-Agent'] = String(tokens[++i] || '');
    } else if (tok === '-u' || tok === '--user') {
      basicAuth = String(tokens[++i] || '');
    } else if (['-d', '--data', '--data-raw', '--data-binary', '--data-urlencode'].includes(tok)) {
      dataParts.push(String(tokens[++i] || ''));
    } else if (tok === '--json') {
      headers['Content-Type'] = 'application/json';
      headers['Accept'] = 'application/json';
      dataParts.push(String(tokens[++i] || ''));
    } else if (tok === '--url') {
      url = String(tokens[++i] || '');
    } else if (tok.startsWith('-')) {
      // skip unknown flag value if long option without = and next isn't a URL/flag
      if (['-o', '--output', '-m', '--max-time', '--connect-timeout', '-b', '--cookie'].includes(tok)) i++;
    } else if (!url) {
      url = tok;
    }
    i++;
  }

  if (!url) throw new Error('No URL found in cURL command');
  const body = dataParts.length ? dataParts.join('&') : null;
  const finalMethod = method || (body !== null ? 'POST' : 'GET');
  let jsonBody = null;
  if (body) {
    try { jsonBody = JSON.parse(body); } catch { jsonBody = null; }
  }
  return { url, method: finalMethod, headers, body, jsonBody, basicAuth };
}

export function generateClientCode(parsed, target = 'fetch') {
  const { url, method, headers, body, jsonBody, basicAuth } = parsed;
  const hdrs = { ...headers };
  if (basicAuth && !Object.keys(hdrs).some((k) => k.toLowerCase() === 'authorization')) {
    hdrs.Authorization = `Basic <base64(${basicAuth})>`;
  }

  if (target === 'fetch') {
    const opts = { method };
    if (Object.keys(hdrs).length) opts.headers = hdrs;
    const lines = [`const res = await fetch(${JSON.stringify(url)}, {`, `  method: ${JSON.stringify(method)},`];
    if (Object.keys(hdrs).length) {
      lines.push(`  headers: ${JSON.stringify(hdrs, null, 2).replace(/\n/g, '\n  ')},`);
    }
    if (body !== null) {
      lines.push(jsonBody !== null ? `  body: JSON.stringify(${JSON.stringify(jsonBody, null, 2).replace(/\n/g, '\n  ')}),` : `  body: ${JSON.stringify(body)},`);
    }
    lines.push('});', 'const data = await res.text();', 'console.log(res.status, data);');
    return lines.join('\n');
  }

  if (target === 'python') {
    const lines = ['import httpx', ''];
    const args = [`${JSON.stringify(method)}`, `${JSON.stringify(url)}`];
    if (Object.keys(hdrs).length) args.push(`headers=${JSON.stringify(hdrs, null, 2)}`);
    if (jsonBody !== null) args.push(`json=${JSON.stringify(jsonBody, null, 2)}`);
    else if (body !== null) args.push(`content=${JSON.stringify(body)}`);
    lines.push(`response = httpx.request(\n  ${args.join(',\n  ')}\n)`);
    lines.push('print(response.status_code, response.text)');
    return lines.join('\n');
  }

  if (target === 'go') {
    const bodyInit = body !== null ? `strings.NewReader(${JSON.stringify(body)})` : 'nil';
    const lines = [
      'package main',
      '',
      'import (',
      '  "fmt"',
      '  "io"',
      '  "net/http"',
      ...(body !== null ? ['  "strings"'] : []),
      ')',
      '',
      'func main() {',
      `  req, _ := http.NewRequest(${JSON.stringify(method)}, ${JSON.stringify(url)}, ${bodyInit})`,
      ...Object.entries(hdrs).map(([k, v]) => `  req.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`),
      '  resp, err := http.DefaultClient.Do(req)',
      '  if err != nil { panic(err) }',
      '  defer resp.Body.Close()',
      '  b, _ := io.ReadAll(resp.Body)',
      '  fmt.Println(resp.StatusCode, string(b))',
      '}',
    ];
    return lines.join('\n');
  }

  // PowerShell Invoke-RestMethod
  const lines = [];
  if (Object.keys(hdrs).length) {
    lines.push('$headers = @{');
    for (const [k, v] of Object.entries(hdrs)) {
      lines.push(`  ${JSON.stringify(k)} = ${JSON.stringify(v)}`);
    }
    lines.push('}');
  }
  const psArgs = [`-Method ${method}`, `-Uri ${JSON.stringify(url)}`];
  if (Object.keys(hdrs).length) psArgs.push('-Headers $headers');
  if (body !== null) psArgs.push(`-Body '${body.replace(/'/g, "''")}'`);
  lines.push(`Invoke-RestMethod ${psArgs.join(' ')}`);
  return lines.join('\n');
}
