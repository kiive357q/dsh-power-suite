/**
 * Pure BigInt radix converter, SI/IEC byte formatter, and LLM VRAM + KV-cache estimator.
 */

export function convertRadix(rawInput) {
  const s = String(rawInput ?? '').trim().replaceAll('_', '');
  if (!s) throw new Error('Number input is required');
  let n;
  try {
    if (/^-?0x[0-9a-f]+$/i.test(s) || /^-?0b[01]+$/i.test(s) || /^-?0o[0-7]+$/i.test(s) || /^-?\d+$/.test(s)) {
      n = BigInt(s);
    } else {
      throw new Error('Unsupported integer literal');
    }
  } catch {
    throw new Error(`Invalid integer "${rawInput}" (use decimal, 0xHEX, 0bBIN, or 0oOCT)`);
  }
  const neg = n < 0n ? '-' : '';
  const abs = n < 0n ? -n : n;
  const binRaw = abs.toString(2);
  const binGrouped = binRaw.padStart(Math.ceil(binRaw.length / 4) * 4, '0').replace(/(.{4})(?=.)/g, '$1 ');
  return {
    dec: n.toString(10),
    hex: `${neg}0x${abs.toString(16).toUpperCase()}`,
    oct: `${neg}0o${abs.toString(8)}`,
    bin: `${neg}0b${binRaw}`,
    binGrouped: `${neg}${binGrouped}`,
    bitLength: abs === 0n ? 1 : binRaw.length,
  };
}

export function convertBytes(value, unit = 'GiB') {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) throw new Error('Value must be a non-negative number');
  const factors = {
    B: 1,
    KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12,
    KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4,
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
    TiB: Number((bytes / 1024 ** 4).toFixed(6)),
  };
}

/**
 * Estimates local LLM VRAM footprint: weights + quantized overhead + GQA KV-cache + runtime buffer.
 */
export function estimateLlmVram({ paramsB = 8, quantBits = 4.5, contextK = 8, kvBytesPerElem = 2 } = {}) {
  const p = Math.max(0.1, Number(paramsB) || 8);
  const bits = Math.max(1.5, Math.min(32, Number(quantBits) || 4.5));
  const ctx = Math.max(1, Number(contextK) || 8) * 1024;

  // Weight storage in GiB (plus ~6% quant scale metadata overhead for sub-8-bit)
  const metaFactor = bits < 8 ? 1.06 : 1.0;
  const weightsGiB = (p * 1e9 * (bits / 8) * metaFactor) / (1024 ** 3);

  // Practical GQA-aware KV cache estimate scaled gently with parameter size
  // (~0.125 MiB/token for 8B FP16 GQA; scales with sqrt(p/8))
  const kvPerTokBytes = 131072 * Math.sqrt(p / 8) * (kvBytesPerElem / 2);
  const kvCacheGiB = (ctx * kvPerTokBytes) / (1024 ** 3);
  const runtimeOverheadGiB = 0.45 + p * 0.025;
  const totalGiB = weightsGiB + kvCacheGiB + runtimeOverheadGiB;

  let fitTier = '24GB+ Workstation GPU';
  if (totalGiB <= 4) fitTier = 'Laptop NPU / 8GB Unified RAM';
  else if (totalGiB <= 7.5) fitTier = '8GB GPU / 16GB Laptop iGPU';
  else if (totalGiB <= 11.5) fitTier = '12GB GPU / 24GB+ Unified RAM';
  else if (totalGiB <= 15.5) fitTier = '16GB GPU / 32GB Unified RAM';

  return {
    paramsB: p,
    quantBits: bits,
    contextTokens: ctx,
    weightsGiB: Number(weightsGiB.toFixed(2)),
    kvCacheGiB: Number(kvCacheGiB.toFixed(2)),
    runtimeOverheadGiB: Number(runtimeOverheadGiB.toFixed(2)),
    totalGiB: Number(totalGiB.toFixed(2)),
    recommendedVramGb: Math.ceil(totalGiB * 1.08),
    fitTier,
  };
}
