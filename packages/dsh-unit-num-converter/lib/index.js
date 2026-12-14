// src/calc-core.mjs
function convertRadix(rawInput) {
  const s = String(rawInput ?? "").trim().replaceAll("_", "");
  if (!s) throw new Error("Number input is required");
  let n;
  try {
    if (/^-?0x[0-9a-f]+$/i.test(s) || /^-?0b[01]+$/i.test(s) || /^-?0o[0-7]+$/i.test(s) || /^-?\d+$/.test(s)) {
      n = BigInt(s);
    } else {
      throw new Error("Unsupported integer literal");
    }
  } catch {
    throw new Error(`Invalid integer "${rawInput}" (use decimal, 0xHEX, 0bBIN, or 0oOCT)`);
  }
  const neg = n < 0n ? "-" : "";
  const abs = n < 0n ? -n : n;
  const binRaw = abs.toString(2);
  const binGrouped = binRaw.padStart(Math.ceil(binRaw.length / 4) * 4, "0").replace(/(.{4})(?=.)/g, "$1 ");
  return {
    dec: n.toString(10),
    hex: `${neg}0x${abs.toString(16).toUpperCase()}`,
    oct: `${neg}0o${abs.toString(8)}`,
    bin: `${neg}0b${binRaw}`,
    binGrouped: `${neg}${binGrouped}`,
    bitLength: abs === 0n ? 1 : binRaw.length
  };
}
function convertBytes(value, unit = "GiB") {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) throw new Error("Value must be a non-negative number");
  const factors = {
    B: 1,
    KB: 1e3,
    MB: 1e6,
    GB: 1e9,
    TB: 1e12,
    KiB: 1024,
    MiB: 1024 ** 2,
    GiB: 1024 ** 3,
    TiB: 1024 ** 4
  };
  const f = factors[unit];
  if (!f) throw new Error(`Unknown unit "${unit}"`);
  const bytes = num * f;
  return {
    bytes: Math.round(bytes),
    KB: Number((bytes / 1e3).toFixed(3)),
    MB: Number((bytes / 1e6).toFixed(3)),
    GB: Number((bytes / 1e9).toFixed(4)),
    KiB: Number((bytes / 1024).toFixed(3)),
    MiB: Number((bytes / 1024 ** 2).toFixed(3)),
    GiB: Number((bytes / 1024 ** 3).toFixed(4)),
    TiB: Number((bytes / 1024 ** 4).toFixed(6))
  };
}
function estimateLlmVram({ paramsB = 8, quantBits = 4.5, contextK = 8, kvBytesPerElem = 2 } = {}) {
  const p = Math.max(0.1, Number(paramsB) || 8);
  const bits = Math.max(1.5, Math.min(32, Number(quantBits) || 4.5));
  const ctx = Math.max(1, Number(contextK) || 8) * 1024;
  const metaFactor = bits < 8 ? 1.06 : 1;
  const weightsGiB = p * 1e9 * (bits / 8) * metaFactor / 1024 ** 3;
  const kvPerTokBytes = 131072 * Math.sqrt(p / 8) * (kvBytesPerElem / 2);
  const kvCacheGiB = ctx * kvPerTokBytes / 1024 ** 3;
  const runtimeOverheadGiB = 0.45 + p * 0.025;
  const totalGiB = weightsGiB + kvCacheGiB + runtimeOverheadGiB;
  let fitTier = "24GB+ Workstation GPU";
  if (totalGiB <= 4) fitTier = "Laptop NPU / 8GB Unified RAM";
  else if (totalGiB <= 7.5) fitTier = "8GB GPU / 16GB Laptop iGPU";
  else if (totalGiB <= 11.5) fitTier = "12GB GPU / 24GB+ Unified RAM";
  else if (totalGiB <= 15.5) fitTier = "16GB GPU / 32GB Unified RAM";
  return {
    paramsB: p,
    quantBits: bits,
    contextTokens: ctx,
    weightsGiB: Number(weightsGiB.toFixed(2)),
    kvCacheGiB: Number(kvCacheGiB.toFixed(2)),
    runtimeOverheadGiB: Number(runtimeOverheadGiB.toFixed(2)),
    totalGiB: Number(totalGiB.toFixed(2)),
    recommendedVramGb: Math.ceil(totalGiB * 1.08),
    fitTier
  };
}

// src/index.mjs
var name = "unit-num-converter";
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
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/unit-calc-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/unit-calc-api".length) || "/";
        if (req.method === "GET" && sub === "/radix") {
          sendJson(res, 200, { ok: true, ...convertRadix(url.searchParams.get("val") || "0") });
          return;
        }
        if (req.method === "GET" && sub === "/bytes") {
          sendJson(res, 200, { ok: true, ...convertBytes(url.searchParams.get("val") || "1", url.searchParams.get("unit") || "GiB") });
          return;
        }
        if (req.method === "GET" && sub === "/vram") {
          sendJson(res, 200, {
            ok: true,
            ...estimateLlmVram({
              paramsB: Number(url.searchParams.get("paramsB") || "8"),
              quantBits: Number(url.searchParams.get("bits") || "4.5"),
              contextK: Number(url.searchParams.get("ctxK") || "8")
            })
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "unit-num-converter: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "radix",
      description: "Convert an integer across DEC / HEX / BIN / OCT: /radix 0xFF (zero tokens)",
      input: "<dec|0xhex|0bbin|0ooct>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /radix <255 | 0xFF | 0b11111111>" };
        try {
          const r = convertRadix(raw);
          return { kind: "success", text: `DEC: ${r.dec}
HEX: ${r.hex}
OCT: ${r.oct}
BIN: ${r.binGrouped} (${r.bitLength} bits)` };
        } catch (err) {
          return { kind: "error", text: err.message };
        }
      }
    }), "unit-num-converter: /radix");
    cmdCtx.effect(() => commands.register({
      name: "vram",
      description: "Estimate local LLM VRAM & KV cache: /vram <paramsB> [quantBits=4.5] [ctxK=8] (zero tokens)",
      input: "<paramsB> [bits] [ctxK]",
      handler: async (inv) => {
        const [p, b = "4.5", c = "8"] = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (!p) return { kind: "error", text: "Usage: /vram <paramsB> [quantBits=4.5] [ctxK=8]" };
        const v = estimateLlmVram({ paramsB: Number(p), quantBits: Number(b), contextK: Number(c) });
        return {
          kind: "success",
          text: `${v.paramsB}B @ ${v.quantBits}-bit (${v.contextTokens} ctx): Weights ${v.weightsGiB} GiB + KV ${v.kvCacheGiB} GiB + Overhead ${v.runtimeOverheadGiB} GiB = ~${v.totalGiB} GiB (Recommend >= ${v.recommendedVramGb} GB \xB7 ${v.fitTier})`
        };
      }
    }), "unit-num-converter: /vram");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
