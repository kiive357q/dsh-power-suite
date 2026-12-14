// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/jdiff-core.mjs
function escapePointer(token) {
  return String(token).replaceAll("~", "~0").replaceAll("/", "~1");
}
function isPlainObj(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function diffJson(left, right, basePath = "") {
  const ops = [];
  if (Object.is(left, right)) return ops;
  if (Array.isArray(left) && Array.isArray(right)) {
    const minLen = Math.min(left.length, right.length);
    for (let i = 0; i < minLen; i += 1) {
      ops.push(...diffJson(left[i], right[i], `${basePath}/${i}`));
    }
    if (right.length > left.length) {
      for (let i = left.length; i < right.length; i += 1) {
        ops.push({ op: "add", path: `${basePath}/${i}`, value: right[i] });
      }
    } else if (left.length > right.length) {
      for (let i = left.length - 1; i >= right.length; i -= 1) {
        ops.push({ op: "remove", path: `${basePath}/${i}`, oldValue: left[i] });
      }
    }
    return ops;
  }
  if (isPlainObj(left) && isPlainObj(right)) {
    const keys = [.../* @__PURE__ */ new Set([...Object.keys(left), ...Object.keys(right)])].sort();
    for (const k of keys) {
      const p = `${basePath}/${escapePointer(k)}`;
      const inL = Object.hasOwn(left, k);
      const inR = Object.hasOwn(right, k);
      if (!inL && inR) {
        ops.push({ op: "add", path: p, value: right[k] });
      } else if (inL && !inR) {
        ops.push({ op: "remove", path: p, oldValue: left[k] });
      } else {
        ops.push(...diffJson(left[k], right[k], p));
      }
    }
    return ops;
  }
  ops.push({ op: "replace", path: basePath || "/", oldValue: left, value: right });
  return ops;
}
function toRfc6902Patch(ops) {
  return (Array.isArray(ops) ? ops : []).map(({ op, path, value }) => op === "remove" ? { op, path } : { op, path, value });
}

// src/index.mjs
var name = "json-diff-patch";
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
    path: "/json-diff-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/json-diff-api".length) || "/";
        if (req.method === "POST" && sub === "/diff") {
          const body = await readJsonBody(req);
          const left = typeof body.left === "string" ? JSON.parse(body.left) : body.left;
          const right = typeof body.right === "string" ? JSON.parse(body.right) : body.right;
          const ops = diffJson(left, right);
          sendJson(res, 200, { ok: true, count: ops.length, ops, patch: toRfc6902Patch(ops) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "json-diff-patch: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "json-diff",
      description: "Semantic JSON diff of two local JSON files (outputs RFC 6902 Patch, zero tokens)",
      input: "<fileA.json> <fileB.json>",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: "error", text: "Usage: /json-diff <fileA.json> <fileB.json>" };
        try {
          const [aRaw, bRaw] = await Promise.all([readFile(resolve(parts[0]), "utf8"), readFile(resolve(parts[1]), "utf8")]);
          const ops = diffJson(JSON.parse(aRaw), JSON.parse(bRaw));
          if (!ops.length) return { kind: "success", text: "Semantically identical JSON documents (0 changes)." };
          return {
            kind: "success",
            text: `RFC 6902 JSON Patch (${ops.length} change(s)):
${JSON.stringify(toRfc6902Patch(ops), null, 2).slice(0, 3e3)}`
          };
        } catch (err) {
          return { kind: "error", text: `JSON diff error: ${err.message}` };
        }
      }
    }), "json-diff-patch: /json-diff");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
