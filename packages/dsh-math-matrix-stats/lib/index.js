// src/math-core.mjs
var CONSTANTS = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  phi: (1 + Math.sqrt(5)) / 2
};
var FUNCTIONS = {
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  sqrt: (x) => Math.sqrt(x),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  ln: (x) => Math.log(x),
  log: (x) => Math.log10(x),
  log10: (x) => Math.log10(x),
  log2: (x) => Math.log2(x),
  exp: (x) => Math.exp(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
  min: (...xs) => Math.min(...xs),
  max: (...xs) => Math.max(...xs),
  pow: (a, b) => Math.pow(a, b)
};
function tokenize(expr) {
  const tokens = [];
  const s = String(expr ?? "");
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch) || ch === "." && /\d/.test(s[i + 1] || "")) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(s.slice(i));
      tokens.push({ type: "num", value: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
      tokens.push({ type: "id", value: m[0].toLowerCase() });
      i += m[0].length;
      continue;
    }
    if ("+-*/%^(),".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character "${ch}" at position ${i}`);
  }
  return tokens;
}
function evalMathExpr(expr) {
  const tokens = tokenize(expr);
  if (!tokens.length) throw new Error("Empty expression");
  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];
  function parseAddSub() {
    let left = parseMulDiv();
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const right = parseMulDiv();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  function parseMulDiv() {
    let left = parsePower();
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/" || peek().value === "%")) {
      const op = consume().value;
      const right = parsePower();
      if (op === "*") left *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Division by zero");
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  }
  function parsePower() {
    let base = parseUnary();
    if (peek()?.type === "op" && peek().value === "^") {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }
  function parseUnary() {
    if (peek()?.type === "op" && peek().value === "+") {
      consume();
      return parseUnary();
    }
    if (peek()?.type === "op" && peek().value === "-") {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }
  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error("Unexpected end of expression");
    if (tok.type === "num") {
      consume();
      return tok.value;
    }
    if (tok.type === "id") {
      consume();
      if (peek()?.type === "op" && peek().value === "(") {
        const fn = FUNCTIONS[tok.value];
        if (!fn) throw new Error(`Unknown function "${tok.value}"`);
        consume();
        const args = [];
        if (!(peek()?.type === "op" && peek().value === ")")) {
          args.push(parseAddSub());
          while (peek()?.type === "op" && peek().value === ",") {
            consume();
            args.push(parseAddSub());
          }
        }
        if (peek()?.type !== "op" || peek().value !== ")") throw new Error(`Missing ")" for ${tok.value}()`);
        consume();
        return fn(...args);
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, tok.value)) return CONSTANTS[tok.value];
      throw new Error(`Unknown identifier "${tok.value}"`);
    }
    if (tok.type === "op" && tok.value === "(") {
      consume();
      const val = parseAddSub();
      if (peek()?.type !== "op" || peek().value !== ")") throw new Error("Mismatched parentheses");
      consume();
      return val;
    }
    throw new Error(`Unexpected token "${tok.value}"`);
  }
  const value = parseAddSub();
  if (pos < tokens.length) throw new Error(`Unexpected trailing token "${tokens[pos].value}"`);
  if (!Number.isFinite(value)) throw new Error("Result is not finite");
  return value;
}
function percentile(sorted, p) {
  if (!sorted.length) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = p / 100 * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}
var r6 = (n) => Math.round(n * 1e6) / 1e6;
function parseNumberList(raw) {
  return String(raw ?? "").split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean).map(Number).filter((n) => Number.isFinite(n));
}
function computeStats(input) {
  const nums = Array.isArray(input) ? input.filter(Number.isFinite) : parseNumberList(input);
  if (!nums.length) throw new Error("Provide at least one finite number");
  const sorted = [...nums].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const sq = sorted.reduce((a, x) => a + (x - mean) ** 2, 0);
  const variancePop = sq / n;
  const varianceSample = n > 1 ? sq / (n - 1) : 0;
  const q1 = percentile(sorted, 25);
  const median = percentile(sorted, 50);
  const q3 = percentile(sorted, 75);
  return {
    count: n,
    sum: r6(sum),
    mean: r6(mean),
    median: r6(median),
    min: sorted[0],
    max: sorted[n - 1],
    range: r6(sorted[n - 1] - sorted[0]),
    variancePop: r6(variancePop),
    varianceSample: r6(varianceSample),
    stdDevPop: r6(Math.sqrt(variancePop)),
    stdDevSample: r6(Math.sqrt(varianceSample)),
    q1: r6(q1),
    q3: r6(q3),
    iqr: r6(q3 - q1),
    p90: r6(percentile(sorted, 90)),
    p95: r6(percentile(sorted, 95)),
    p99: r6(percentile(sorted, 99))
  };
}
function analyzeMatrix(rawText) {
  const rows = String(rawText ?? "").split(/\r?\n|;/).map((ln) => ln.trim()).filter(Boolean).map((ln) => ln.split(/[\s,]+/).filter(Boolean).map(Number));
  if (!rows.length || rows.some((r) => !r.length || r.some((v) => !Number.isFinite(v)))) {
    throw new Error("Matrix must contain valid numeric rows");
  }
  const cols = rows[0].length;
  if (rows.some((r) => r.length !== cols)) throw new Error("Matrix rows must have equal column count");
  const transpose = Array.from({ length: cols }, (_, c) => rows.map((r) => r[c]));
  const isSquare = rows.length === cols;
  let trace = null;
  let determinant = null;
  if (isSquare) {
    trace = r6(rows.reduce((acc, r, i) => acc + r[i], 0));
    const n = rows.length;
    const mat = rows.map((r) => [...r]);
    let det = 1;
    let sign = 1;
    for (let i = 0; i < n; i++) {
      let pivot = i;
      for (let r = i + 1; r < n; r++) {
        if (Math.abs(mat[r][i]) > Math.abs(mat[pivot][i])) pivot = r;
      }
      if (Math.abs(mat[pivot][i]) < 1e-12) {
        det = 0;
        break;
      }
      if (pivot !== i) {
        [mat[i], mat[pivot]] = [mat[pivot], mat[i]];
        sign *= -1;
      }
      det *= mat[i][i];
      for (let r = i + 1; r < n; r++) {
        const factor = mat[r][i] / mat[i][i];
        for (let c = i + 1; c < n; c++) mat[r][c] -= factor * mat[i][c];
      }
    }
    determinant = r6(det * sign);
  }
  return { shape: `${rows.length}x${cols}`, isSquare, trace, determinant, transpose };
}

// src/index.mjs
var name = "math-matrix-stats";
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
    path: "/math-stats-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/math-stats-api".length) || "/";
        if (req.method === "POST" && sub === "/eval") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, result: evalMathExpr(body.expr ?? "") });
          return;
        }
        if (req.method === "POST" && sub === "/stats") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, stats: computeStats(body.data ?? "") });
          return;
        }
        if (req.method === "POST" && sub === "/matrix") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, matrix: analyzeMatrix(body.matrix ?? "") });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "math-matrix-stats: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "calc",
      description: "Evaluate a safe scientific math expression offline (zero eval, zero tokens)",
      input: "<expression>",
      handler: async (inv) => {
        const expr = String(inv?.rawInput ?? "").trim();
        if (!expr) return { kind: "error", text: "Usage: /calc (2^10 + sqrt(144)) / 4" };
        try {
          const val = evalMathExpr(expr);
          return { kind: "success", text: `${expr} = ${val}` };
        } catch (err) {
          return { kind: "error", text: `Math error: ${err.message}` };
        }
      }
    }), "math-matrix-stats: /calc");
    cmdCtx.effect(() => commands.register({
      name: "stats",
      description: "Compute mean, median, stdDev, IQR, P95, P99 & min/max for numeric samples offline (zero tokens)",
      input: "<n1, n2, n3, ...>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /stats 12 18 22 25 40 95" };
        try {
          const s = computeStats(raw);
          return {
            kind: "success",
            text: [
              `N=${s.count} | Sum=${s.sum} | Mean=${s.mean} | Median=${s.median}`,
              `Min=${s.min} | Max=${s.max} | Range=${s.range} | IQR=${s.iqr} (Q1=${s.q1}, Q3=${s.q3})`,
              `StdDev(pop)=${s.stdDevPop} | StdDev(sample)=${s.stdDevSample} | P90=${s.p90} | P95=${s.p95} | P99=${s.p99}`
            ].join("\n")
          };
        } catch (err) {
          return { kind: "error", text: `Stats error: ${err.message}` };
        }
      }
    }), "math-matrix-stats: /stats");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
