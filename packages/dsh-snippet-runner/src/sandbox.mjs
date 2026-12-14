/**
 * Timeout-enforced Node VM JavaScript sandbox runner with console capture & zero host I/O globals.
 */

import vm from 'node:vm';
import { inspect } from 'node:util';

export const BUILTIN_SNIPPETS = Object.freeze([
  {
    id: 'stats-p95',
    title: 'Latency Stats (Avg / Median / P95)',
    code: [
      'const samples = [12, 18, 15, 22, 19, 95, 14, 17, 21, 16].sort((a, b) => a - b);',
      'const avg = samples.reduce((s, x) => s + x, 0) / samples.length;',
      'const p95 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))];',
      'console.log("count:", samples.length, "min:", samples[0], "max:", samples.at(-1));',
      '({ avg: Number(avg.toFixed(2)), p95 })',
    ].join('\n'),
  },
  {
    id: 'byte-calc',
    title: 'VRAM / Model Weight Size Estimator',
    code: [
      'const paramsB = 8; // 8B model',
      'const bits = 4;    // INT4 / Q4_K_M',
      'const weightsGB = (paramsB * 1e9 * (bits / 8)) / (1024 ** 3);',
      'const overheadGB = weightsGB * 1.18;',
      '({ weightsGB: Number(weightsGB.toFixed(2)), estVramGB: Number(overheadGB.toFixed(2)) })',
    ].join('\n'),
  },
  {
    id: 'csv-to-json',
    title: 'Quick CSV -> JSON Objects',
    code: [
      'const csv = "name,tier,ms\\nL0,NPU,18\\nL1,iGPU,64\\nL2,RTX,32";',
      'const [hdr, ...rows] = csv.trim().split("\\n").map((r) => r.split(","));',
      'rows.map((r) => Object.fromEntries(hdr.map((k, i) => [k, r[i]])))',
    ].join('\n'),
  },
  {
    id: 'date-diff',
    title: 'UTC Date Diff & Epoch Math',
    code: [
      'const start = new Date("2026-01-01T00:00:00Z");',
      'const end = new Date("2026-12-31T23:59:59Z");',
      'const days = Math.round((end - start) / 86400000);',
      '({ days, startEpoch: Math.floor(start / 1000), endEpoch: Math.floor(end / 1000) })',
    ].join('\n'),
  },
]);

function formatVal(val) {
  if (typeof val === 'string') return val;
  return inspect(val, { depth: 4, maxArrayLength: 60, breakLength: 80 });
}

export function runJsSandbox(code, { timeoutMs = 1200 } = {}) {
  const src = String(code ?? '').trim();
  if (!src) {
    return { ok: false, error: 'Code is empty', logs: [], result: '', durationMs: 0 };
  }
  if (src.length > 32 * 1024) {
    return { ok: false, error: 'Snippet exceeds 32KB limit', logs: [], result: '', durationMs: 0 };
  }

  const capTimeout = Math.max(50, Math.min(3000, Number(timeoutMs) || 1200));
  const logs = [];
  const pushLog = (level, args) => {
    if (logs.length >= 100) return;
    logs.push({ level, text: args.map(formatVal).join(' ') });
  };

  const sandbox = Object.create(null);
  sandbox.console = Object.freeze({
    log: (...a) => pushLog('log', a),
    info: (...a) => pushLog('info', a),
    warn: (...a) => pushLog('warn', a),
    error: (...a) => pushLog('error', a),
  });
  sandbox.Math = Math;
  sandbox.Date = Date;
  sandbox.JSON = JSON;
  sandbox.URL = URL;
  sandbox.URLSearchParams = URLSearchParams;
  sandbox.TextEncoder = TextEncoder;
  sandbox.TextDecoder = TextDecoder;
  sandbox.atob = atob;
  sandbox.btoa = btoa;

  const ctx = vm.createContext(sandbox, {
    codeGeneration: { strings: false, wasm: false },
  });

  const t0 = performance.now();
  try {
    const script = new vm.Script(`"use strict";\n${src}`, { filename: 'snippet.js' });
    const val = script.runInContext(ctx, { timeout: capTimeout });
    const durationMs = Number((performance.now() - t0).toFixed(2));
    return {
      ok: true,
      result: val === undefined ? 'undefined' : formatVal(val),
      logs,
      durationMs,
    };
  } catch (err) {
    const durationMs = Number((performance.now() - t0).toFixed(2));
    return {
      ok: false,
      error: String(err?.message || err),
      logs,
      result: '',
      durationMs,
    };
  }
}
