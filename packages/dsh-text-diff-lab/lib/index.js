// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/diff-core.mjs
function diffLines(leftText, rightText, { ignoreWhitespace = false } = {}) {
  const norm = (s) => ignoreWhitespace ? s.trim().replace(/\s+/g, " ") : s;
  const a = String(leftText ?? "").split(/\r?\n/);
  const b = String(rightText ?? "").split(/\r?\n/);
  let start = 0;
  while (start < a.length && start < b.length && norm(a[start]) === norm(b[start])) {
    start += 1;
  }
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && norm(a[endA]) === norm(b[endB])) {
    endA -= 1;
    endB -= 1;
  }
  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const m = midA.length;
  const n = midB.length;
  const ops = [];
  for (let i = 0; i < start; i += 1) {
    ops.push({ type: "eq", leftLn: i + 1, rightLn: i + 1, text: b[i] });
  }
  if (m * n <= 25e4) {
    const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i2 = m - 1; i2 >= 0; i2 -= 1) {
      for (let j2 = n - 1; j2 >= 0; j2 -= 1) {
        dp[i2][j2] = norm(midA[i2]) === norm(midB[j2]) ? dp[i2 + 1][j2 + 1] + 1 : Math.max(dp[i2 + 1][j2], dp[i2][j2 + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (norm(midA[i]) === norm(midB[j])) {
        ops.push({ type: "eq", leftLn: start + i + 1, rightLn: start + j + 1, text: midB[j] });
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: "del", leftLn: start + i + 1, rightLn: null, text: midA[i] });
        i += 1;
      } else {
        ops.push({ type: "add", leftLn: null, rightLn: start + j + 1, text: midB[j] });
        j += 1;
      }
    }
    while (i < m) {
      ops.push({ type: "del", leftLn: start + i + 1, rightLn: null, text: midA[i++] });
    }
    while (j < n) {
      ops.push({ type: "add", leftLn: null, rightLn: start + j + 1, text: midB[j++] });
    }
  } else {
    for (let i = 0; i < m; i += 1) ops.push({ type: "del", leftLn: start + i + 1, rightLn: null, text: midA[i] });
    for (let j = 0; j < n; j += 1) ops.push({ type: "add", leftLn: null, rightLn: start + j + 1, text: midB[j] });
  }
  const tailLen = a.length - 1 - endA;
  for (let k = 0; k < tailLen; k += 1) {
    ops.push({ type: "eq", leftLn: endA + 2 + k, rightLn: endB + 2 + k, text: b[endB + 1 + k] });
  }
  const additions = ops.filter((o) => o.type === "add").length;
  const deletions = ops.filter((o) => o.type === "del").length;
  const equal = ops.filter((o) => o.type === "eq").length;
  const denom = Math.max(1, a.length + b.length);
  const similarityPct = Number((2 * equal / denom * 100).toFixed(1));
  return { additions, deletions, equal, similarityPct, ops };
}
function formatUnifiedPatch(diff, leftLabel = "left.txt", rightLabel = "right.txt") {
  const lines = [`--- ${leftLabel}`, `+++ ${rightLabel}`];
  for (const op of diff.ops) {
    const p = op.type === "add" ? "+" : op.type === "del" ? "-" : " ";
    lines.push(`${p}${op.text}`);
  }
  return lines.join("\n");
}

// src/index.mjs
var name = "text-diff-lab";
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
async function readJsonBody(req, maxBytes = 512 * 1024) {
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
    path: "/text-diff-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/text-diff-api".length) || "/";
        if (req.method === "POST" && sub === "/files") {
          const body = await readJsonBody(req);
          const leftPath = resolve(String(body.leftFile || ""));
          const rightPath = resolve(String(body.rightFile || ""));
          const [left, right] = await Promise.all([readFile(leftPath, "utf8"), readFile(rightPath, "utf8")]);
          const diff = diffLines(left, right, { ignoreWhitespace: Boolean(body.ignoreWhitespace) });
          sendJson(res, 200, {
            ok: true,
            leftFile: leftPath,
            rightFile: rightPath,
            left,
            right,
            diff,
            patch: formatUnifiedPatch(diff, leftPath, rightPath)
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "text-diff-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "text-diff",
      description: "Compare any two local text files without Git: /text-diff <fileA> <fileB> (zero tokens)",
      input: "<fileA> <fileB>",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: "error", text: "Usage: /text-diff <fileA> <fileB>" };
        try {
          const [a, b] = await Promise.all([readFile(resolve(parts[0]), "utf8"), readFile(resolve(parts[1]), "utf8")]);
          const d = diffLines(a, b);
          const patch = formatUnifiedPatch(d, parts[0], parts[1]);
          return {
            kind: "success",
            text: `Similarity: ${d.similarityPct}% (+${d.additions} / -${d.deletions})
${patch.slice(0, 3e3)}`
          };
        } catch (err) {
          return { kind: "error", text: `Diff error: ${err.message}` };
        }
      }
    }), "text-diff-lab: /text-diff");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
