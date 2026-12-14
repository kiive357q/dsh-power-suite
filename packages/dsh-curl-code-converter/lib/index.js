// src/curl-core.mjs
function tokenizeShell(cmd) {
  const cleaned = String(cmd ?? "").replace(/\\\r?\n/g, " ").trim();
  const tokens = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (quote) {
      if (quote === "'" && ch === "'") {
        quote = null;
        continue;
      }
      if (quote === '"' && ch === "\\" && i + 1 < cleaned.length) {
        cur += cleaned[++i];
        continue;
      }
      if (quote === '"' && ch === '"') {
        quote = null;
        continue;
      }
      cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "\\" && i + 1 < cleaned.length) {
      cur += cleaned[++i];
      continue;
    }
    if (/\s/.test(ch)) {
      if (cur) {
        tokens.push(cur);
        cur = "";
      }
      continue;
    }
    cur += ch;
  }
  if (cur) tokens.push(cur);
  return tokens;
}
function parseCurlCommand(cmd) {
  const tokens = tokenizeShell(cmd);
  if (!tokens.length) throw new Error("Empty cURL command");
  let i = tokens[0].toLowerCase() === "curl" ? 1 : 0;
  let url = "";
  let method = null;
  const headers = {};
  const dataParts = [];
  let basicAuth = null;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === "-X" || tok === "--request") {
      method = String(tokens[++i] || "GET").toUpperCase();
    } else if (tok === "-I" || tok === "--head") {
      method = "HEAD";
    } else if (tok === "-H" || tok === "--header") {
      const h = String(tokens[++i] || "");
      const idx = h.indexOf(":");
      if (idx > 0) headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
    } else if (tok === "-A" || tok === "--user-agent") {
      headers["User-Agent"] = String(tokens[++i] || "");
    } else if (tok === "-u" || tok === "--user") {
      basicAuth = String(tokens[++i] || "");
    } else if (["-d", "--data", "--data-raw", "--data-binary", "--data-urlencode"].includes(tok)) {
      dataParts.push(String(tokens[++i] || ""));
    } else if (tok === "--json") {
      headers["Content-Type"] = "application/json";
      headers["Accept"] = "application/json";
      dataParts.push(String(tokens[++i] || ""));
    } else if (tok === "--url") {
      url = String(tokens[++i] || "");
    } else if (tok.startsWith("-")) {
      if (["-o", "--output", "-m", "--max-time", "--connect-timeout", "-b", "--cookie"].includes(tok)) i++;
    } else if (!url) {
      url = tok;
    }
    i++;
  }
  if (!url) throw new Error("No URL found in cURL command");
  const body = dataParts.length ? dataParts.join("&") : null;
  const finalMethod = method || (body !== null ? "POST" : "GET");
  let jsonBody = null;
  if (body) {
    try {
      jsonBody = JSON.parse(body);
    } catch {
      jsonBody = null;
    }
  }
  return { url, method: finalMethod, headers, body, jsonBody, basicAuth };
}
function generateClientCode(parsed, target = "fetch") {
  const { url, method, headers, body, jsonBody, basicAuth } = parsed;
  const hdrs = { ...headers };
  if (basicAuth && !Object.keys(hdrs).some((k) => k.toLowerCase() === "authorization")) {
    hdrs.Authorization = `Basic <base64(${basicAuth})>`;
  }
  if (target === "fetch") {
    const opts = { method };
    if (Object.keys(hdrs).length) opts.headers = hdrs;
    const lines2 = [`const res = await fetch(${JSON.stringify(url)}, {`, `  method: ${JSON.stringify(method)},`];
    if (Object.keys(hdrs).length) {
      lines2.push(`  headers: ${JSON.stringify(hdrs, null, 2).replace(/\n/g, "\n  ")},`);
    }
    if (body !== null) {
      lines2.push(jsonBody !== null ? `  body: JSON.stringify(${JSON.stringify(jsonBody, null, 2).replace(/\n/g, "\n  ")}),` : `  body: ${JSON.stringify(body)},`);
    }
    lines2.push("});", "const data = await res.text();", "console.log(res.status, data);");
    return lines2.join("\n");
  }
  if (target === "python") {
    const lines2 = ["import httpx", ""];
    const args = [`${JSON.stringify(method)}`, `${JSON.stringify(url)}`];
    if (Object.keys(hdrs).length) args.push(`headers=${JSON.stringify(hdrs, null, 2)}`);
    if (jsonBody !== null) args.push(`json=${JSON.stringify(jsonBody, null, 2)}`);
    else if (body !== null) args.push(`content=${JSON.stringify(body)}`);
    lines2.push(`response = httpx.request(
  ${args.join(",\n  ")}
)`);
    lines2.push("print(response.status_code, response.text)");
    return lines2.join("\n");
  }
  if (target === "go") {
    const bodyInit = body !== null ? `strings.NewReader(${JSON.stringify(body)})` : "nil";
    const lines2 = [
      "package main",
      "",
      "import (",
      '  "fmt"',
      '  "io"',
      '  "net/http"',
      ...body !== null ? ['  "strings"'] : [],
      ")",
      "",
      "func main() {",
      `  req, _ := http.NewRequest(${JSON.stringify(method)}, ${JSON.stringify(url)}, ${bodyInit})`,
      ...Object.entries(hdrs).map(([k, v]) => `  req.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`),
      "  resp, err := http.DefaultClient.Do(req)",
      "  if err != nil { panic(err) }",
      "  defer resp.Body.Close()",
      "  b, _ := io.ReadAll(resp.Body)",
      "  fmt.Println(resp.StatusCode, string(b))",
      "}"
    ];
    return lines2.join("\n");
  }
  const lines = [];
  if (Object.keys(hdrs).length) {
    lines.push("$headers = @{");
    for (const [k, v] of Object.entries(hdrs)) {
      lines.push(`  ${JSON.stringify(k)} = ${JSON.stringify(v)}`);
    }
    lines.push("}");
  }
  const psArgs = [`-Method ${method}`, `-Uri ${JSON.stringify(url)}`];
  if (Object.keys(hdrs).length) psArgs.push("-Headers $headers");
  if (body !== null) psArgs.push(`-Body '${body.replace(/'/g, "''")}'`);
  lines.push(`Invoke-RestMethod ${psArgs.join(" ")}`);
  return lines.join("\n");
}

// src/index.mjs
var name = "curl-code-converter";
var inject = ["webServer"];
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function readJsonBody(req, maxBytes = 128 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/curl-conv-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/curl-conv-api".length) || "/";
        if (req.method === "POST" && sub === "/convert") {
          const body = await readJsonBody(req);
          const parsed = parseCurlCommand(body.curl ?? "");
          const code = generateClientCode(parsed, body.target || "fetch");
          sendJson(res, 200, { ok: true, parsed, code });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "curl-code-converter: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    const reg = (cmdName, target, desc) => {
      cmdCtx.effect(() => commands.register({
        name: cmdName,
        description: desc,
        input: "<curl command>",
        handler: async (inv) => {
          const raw = String(inv?.rawInput ?? "").trim();
          if (!raw) return { kind: "error", text: `Usage: /${cmdName} curl -X POST https://api.example.com -d '{"ok":true}'` };
          try {
            const parsed = parseCurlCommand(raw);
            return { kind: "success", text: generateClientCode(parsed, target) };
          } catch (err) {
            return { kind: "error", text: `cURL parse error: ${err.message}` };
          }
        }
      }), `curl-code-converter: /${cmdName}`);
    };
    reg("curl-fetch", "fetch", "Convert a cURL command into JavaScript fetch() code offline (zero tokens)");
    reg("curl-py", "python", "Convert a cURL command into Python httpx code offline (zero tokens)");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
