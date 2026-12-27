import { convertBytes, convertRadix, estimateLlmVram } from './calc-core.mjs';

export const name = 'unit-num-converter';
export const inject = ['webServer'];

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/unit-calc-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/unit-calc-api'.length) || '/';
        if (req.method === 'GET' && sub === '/radix') {
          sendJson(res, 200, { ok: true, ...convertRadix(url.searchParams.get('val') || '0') });
          return;
        }
        if (req.method === 'GET' && sub === '/bytes') {
          sendJson(res, 200, { ok: true, ...convertBytes(url.searchParams.get('val') || '1', url.searchParams.get('unit') || 'GiB') });
          return;
        }
        if (req.method === 'GET' && sub === '/vram') {
          sendJson(res, 200, {
            ok: true,
            ...estimateLlmVram({
              paramsB: Number(url.searchParams.get('paramsB') || '8'),
              quantBits: Number(url.searchParams.get('bits') || '4.5'),
              contextK: Number(url.searchParams.get('ctxK') || '8'),
            }),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'unit-num-converter: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'radix',
      description: 'Convert an integer across DEC / HEX / BIN / OCT: /radix 0xFF (zero tokens)',
      input: { hint: '<dec|0xhex|0bbin|0ooct>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        if (!raw) return { kind: 'error', text: 'Usage: /radix <255 | 0xFF | 0b11111111>' };
        try {
          const r = convertRadix(raw);
          return { kind: 'success', text: `DEC: ${r.dec}\nHEX: ${r.hex}\nOCT: ${r.oct}\nBIN: ${r.binGrouped} (${r.bitLength} bits)` };
        } catch (err) {
          return { kind: 'error', text: err.message };
        }
      },
    }), 'unit-num-converter: /radix');

    cmdCtx.effect(() => commands.register({
      name: 'vram',
      description: 'Estimate local LLM VRAM & KV cache: /vram <paramsB> [quantBits=4.5] [ctxK=8] (zero tokens)',
      input: { hint: '<paramsB> [bits] [ctxK]' },
      handler: async (inv) => {
        const [p, b = '4.5', c = '8'] = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!p) return { kind: 'error', text: 'Usage: /vram <paramsB> [quantBits=4.5] [ctxK=8]' };
        const v = estimateLlmVram({ paramsB: Number(p), quantBits: Number(b), contextK: Number(c) });
        return {
          kind: 'success',
          text: `${v.paramsB}B @ ${v.quantBits}-bit (${v.contextTokens} ctx): Weights ${v.weightsGiB} GiB + KV ${v.kvCacheGiB} GiB + Overhead ${v.runtimeOverheadGiB} GiB = ~${v.totalGiB} GiB (Recommend >= ${v.recommendedVramGb} GB · ${v.fitTier})`,
        };
      },
    }), 'unit-num-converter: /vram');
  });
}
