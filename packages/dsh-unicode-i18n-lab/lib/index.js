// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/unicode-core.mjs
var BIDI_CONTROLS = /* @__PURE__ */ new Set([
  1564,
  8206,
  8207,
  8234,
  8235,
  8236,
  8237,
  8238,
  8294,
  8295,
  8296,
  8297
]);
var ZERO_WIDTH = /* @__PURE__ */ new Set([
  173,
  847,
  6158,
  8203,
  8204,
  8205,
  8288,
  8289,
  8290,
  8291,
  8292,
  65279
]);
var CYRILLIC_LOOKALIKES = /* @__PURE__ */ new Map([
  [1072, "a"],
  [1077, "e"],
  [1086, "o"],
  [1088, "p"],
  [1089, "c"],
  [1091, "y"],
  [1093, "x"],
  [1110, "i"],
  [1040, "A"],
  [1042, "B"],
  [1045, "E"],
  [1050, "K"],
  [1052, "M"],
  [1053, "H"],
  [1054, "O"],
  [1056, "P"],
  [1057, "C"],
  [1058, "T"],
  [1061, "X"]
]);
function utf8Len(cp) {
  if (cp <= 127) return 1;
  if (cp <= 2047) return 2;
  if (cp <= 65535) return 3;
  return 4;
}
function classifyCodePoint(cp) {
  if (BIDI_CONTROLS.has(cp)) return { category: "BiDi-Control", warning: "Trojan Source / BiDi override control" };
  if (ZERO_WIDTH.has(cp)) return { category: "Zero-Width", warning: "Invisible / zero-width character" };
  if (cp >= 917504 && cp <= 917631) return { category: "Unicode-Tag", warning: "Hidden Unicode Tag smuggling char" };
  if (cp < 32 && cp !== 9 && cp !== 10 && cp !== 13) return { category: "C0-Control", warning: "Non-printable control char" };
  if (cp >= 32 && cp <= 126) return { category: "ASCII", warning: null };
  if (cp >= 19968 && cp <= 40959) return { category: "CJK", warning: null };
  if (cp >= 126976) return { category: "Emoji/SMP", warning: null };
  return { category: "Unicode", warning: null };
}
function inspectUnicode(rawText) {
  const text = String(rawText ?? "");
  const chars = [...text];
  const hasLatin = /[A-Za-z]/.test(text);
  let utf8ByteLength = 0;
  let bidiCount = 0;
  let zeroWidthCount = 0;
  let tagCount = 0;
  let homoglyphCount = 0;
  const codepoints = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cp = ch.codePointAt(0);
    const bytes = utf8Len(cp);
    utf8ByteLength += bytes;
    let { category, warning } = classifyCodePoint(cp);
    if (BIDI_CONTROLS.has(cp)) bidiCount++;
    else if (ZERO_WIDTH.has(cp)) zeroWidthCount++;
    else if (cp >= 917504 && cp <= 917631) tagCount++;
    else if (hasLatin && CYRILLIC_LOOKALIKES.has(cp)) {
      homoglyphCount++;
      category = "Homoglyph";
      warning = `Cyrillic lookalike for ASCII '${CYRILLIC_LOOKALIKES.get(cp)}'`;
    }
    const hex = `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
    codepoints.push({
      index: i,
      char: warning ? "" : ch,
      hex,
      codePoint: cp,
      utf8Bytes: bytes,
      utf16Units: ch.length,
      category,
      warning
    });
  }
  const suspiciousCount = bidiCount + zeroWidthCount + tagCount + homoglyphCount;
  return {
    codepointCount: chars.length,
    utf16Length: text.length,
    utf8ByteLength,
    suspiciousCount,
    bidiCount,
    zeroWidthCount,
    tagCount,
    homoglyphCount,
    hasAnomalies: suspiciousCount > 0,
    codepoints
  };
}
function stripSuspiciousUnicode(rawText) {
  const out = [];
  let removed = 0;
  for (const ch of String(rawText ?? "")) {
    const cp = ch.codePointAt(0);
    if (BIDI_CONTROLS.has(cp) || ZERO_WIDTH.has(cp) || cp >= 917504 && cp <= 917631) {
      removed++;
      continue;
    }
    out.push(ch);
  }
  return { clean: out.join(""), removed };
}
function flattenI18n(obj, prefix = "", acc = {}) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return acc;
  for (const key of Object.keys(obj).sort()) {
    const full = prefix ? `${prefix}.${key}` : key;
    const val = obj[key];
    if (val && typeof val === "object" && !Array.isArray(val)) {
      flattenI18n(val, full, acc);
    } else {
      acc[full] = val;
    }
  }
  return acc;
}
function extractPlaceholders(value) {
  if (typeof value !== "string") return [];
  const found = /* @__PURE__ */ new Set();
  const patterns = [
    /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
    /\$\{([a-zA-Z0-9_.-]+)\}/g,
    /(?<!\{)\{([a-zA-Z0-9_.-]+)\}(?!\})/g,
    /(%(?:\d+\$)?[sdif])/g
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(value)) !== null) {
      found.add(m[1]);
    }
  }
  return [...found].sort();
}
function diffI18n(baseObj, targetObj) {
  const baseMap = flattenI18n(baseObj);
  const targetMap = flattenI18n(targetObj);
  const baseKeys = Object.keys(baseMap);
  const targetKeys = Object.keys(targetMap);
  const missing = [];
  const extra = [];
  const empty = [];
  const placeholderMismatches = [];
  for (const key of baseKeys) {
    if (!Object.prototype.hasOwnProperty.call(targetMap, key)) {
      missing.push(key);
      continue;
    }
    const bv = baseMap[key];
    const tv = targetMap[key];
    if (typeof bv === "string" && bv.trim() !== "" && (tv === null || tv === void 0 || typeof tv === "string" && tv.trim() === "")) {
      empty.push(key);
      continue;
    }
    if (typeof bv === "string" && typeof tv === "string") {
      const bp = extractPlaceholders(bv);
      const tp = extractPlaceholders(tv);
      if (bp.join(",") !== tp.join(",")) {
        placeholderMismatches.push({ key, base: bp, target: tp });
      }
    }
  }
  for (const key of targetKeys) {
    if (!Object.prototype.hasOwnProperty.call(baseMap, key)) {
      extra.push(key);
    }
  }
  const translated = Math.max(0, baseKeys.length - missing.length - empty.length);
  const coveragePct = baseKeys.length === 0 ? 100 : Math.round(translated / baseKeys.length * 1e3) / 10;
  const missingStub = {};
  for (const k of missing) missingStub[k] = baseMap[k];
  return {
    baseCount: baseKeys.length,
    targetCount: targetKeys.length,
    coveragePct,
    missing,
    extra,
    empty,
    placeholderMismatches,
    missingStub
  };
}

// src/index.mjs
var name = "unicode-i18n-lab";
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
    path: "/unicode-i18n-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/unicode-i18n-api".length) || "/";
        if (req.method === "POST" && sub === "/inspect") {
          const body = await readJsonBody(req);
          const report = inspectUnicode(body.text ?? "");
          const sanitized = stripSuspiciousUnicode(body.text ?? "");
          sendJson(res, 200, { ok: true, report, sanitized });
          return;
        }
        if (req.method === "POST" && sub === "/i18n-diff") {
          const body = await readJsonBody(req);
          const base = typeof body.base === "string" ? JSON.parse(body.base) : body.base;
          const target = typeof body.target === "string" ? JSON.parse(body.target) : body.target;
          sendJson(res, 200, { ok: true, diff: diffI18n(base, target) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "unicode-i18n-lab: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "unicode-inspect",
      description: "Inspect Unicode codepoints, UTF-8 bytes & Trojan-Source / invisible / homoglyph anomalies (zero tokens)",
      input: "<text>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "");
        if (!raw) return { kind: "error", text: "Usage: /unicode-inspect <text>" };
        const rep = inspectUnicode(raw);
        const flagged = rep.codepoints.filter((c) => c.warning).slice(0, 12);
        const lines = [
          `Unicode Report: ${rep.codepointCount} codepoint(s) | ${rep.utf8ByteLength} UTF-8 bytes | ${rep.utf16Length} UTF-16 units`,
          `Anomalies: ${rep.suspiciousCount} (BiDi=${rep.bidiCount}, ZeroWidth=${rep.zeroWidthCount}, Tag=${rep.tagCount}, Homoglyph=${rep.homoglyphCount})`
        ];
        for (const f of flagged) {
          lines.push(`  #${f.index} ${f.hex} [${f.category}] - ${f.warning}`);
        }
        if (!flagged.length) {
          const preview = rep.codepoints.slice(0, 10).map((c) => `${c.hex}(${c.utf8Bytes}B)`).join(" ");
          lines.push(`Preview: ${preview}`);
        }
        return { kind: "success", text: lines.join("\n") };
      }
    }), "unicode-i18n-lab: /unicode-inspect");
    cmdCtx.effect(() => commands.register({
      name: "i18n-diff",
      description: "Compare two local i18n JSON locale files for missing/extra/empty keys & placeholder mismatches (zero tokens)",
      input: "<base.json> <target.json>",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: "error", text: "Usage: /i18n-diff <base.json> <target.json>" };
        try {
          const [bRaw, tRaw] = await Promise.all([readFile(resolve(parts[0]), "utf8"), readFile(resolve(parts[1]), "utf8")]);
          const diff = diffI18n(JSON.parse(bRaw), JSON.parse(tRaw));
          const lines = [
            `i18n Locale Coverage: ${diff.coveragePct}% (${diff.baseCount} base keys, ${diff.targetCount} target keys)`,
            `Missing (${diff.missing.length}): ${diff.missing.slice(0, 12).join(", ") || "none"}`,
            `Extra (${diff.extra.length}): ${diff.extra.slice(0, 12).join(", ") || "none"}`,
            `Empty (${diff.empty.length}): ${diff.empty.slice(0, 12).join(", ") || "none"}`,
            `Placeholder Mismatches (${diff.placeholderMismatches.length}): ${diff.placeholderMismatches.slice(0, 6).map((m) => `${m.key}[${m.base.join(",")} vs ${m.target.join(",")}]`).join("; ") || "none"}`
          ];
          return { kind: "success", text: lines.join("\n") };
        } catch (err) {
          return { kind: "error", text: `i18n diff error: ${err.message}` };
        }
      }
    }), "unicode-i18n-lab: /i18n-diff");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
