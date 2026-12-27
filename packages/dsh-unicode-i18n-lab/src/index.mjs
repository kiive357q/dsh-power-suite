import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { diffI18n, inspectUnicode, stripSuspiciousUnicode } from './unicode-core.mjs';

export const name = 'unicode-i18n-lab';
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

async function readJsonBody(req, maxBytes = 512 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error('Payload too large');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/unicode-i18n-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/unicode-i18n-api'.length) || '/';
        if (req.method === 'POST' && sub === '/inspect') {
          const body = await readJsonBody(req);
          const report = inspectUnicode(body.text ?? '');
          const sanitized = stripSuspiciousUnicode(body.text ?? '');
          sendJson(res, 200, { ok: true, report, sanitized });
          return;
        }
        if (req.method === 'POST' && sub === '/i18n-diff') {
          const body = await readJsonBody(req);
          const base = typeof body.base === 'string' ? JSON.parse(body.base) : body.base;
          const target = typeof body.target === 'string' ? JSON.parse(body.target) : body.target;
          sendJson(res, 200, { ok: true, diff: diffI18n(base, target) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'unicode-i18n-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'unicode-inspect',
      description: 'Inspect Unicode codepoints, UTF-8 bytes & Trojan-Source / invisible / homoglyph anomalies (zero tokens)',
      input: { hint: '<text>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '');
        if (!raw) return { kind: 'error', text: 'Usage: /unicode-inspect <text>' };
        const rep = inspectUnicode(raw);
        const flagged = rep.codepoints.filter((c) => c.warning).slice(0, 12);
        const lines = [
          `Unicode Report: ${rep.codepointCount} codepoint(s) | ${rep.utf8ByteLength} UTF-8 bytes | ${rep.utf16Length} UTF-16 units`,
          `Anomalies: ${rep.suspiciousCount} (BiDi=${rep.bidiCount}, ZeroWidth=${rep.zeroWidthCount}, Tag=${rep.tagCount}, Homoglyph=${rep.homoglyphCount})`,
        ];
        for (const f of flagged) {
          lines.push(`  #${f.index} ${f.hex} [${f.category}] - ${f.warning}`);
        }
        if (!flagged.length) {
          const preview = rep.codepoints.slice(0, 10).map((c) => `${c.hex}(${c.utf8Bytes}B)`).join(' ');
          lines.push(`Preview: ${preview}`);
        }
        return { kind: 'success', text: lines.join('\n') };
      },
    }), 'unicode-i18n-lab: /unicode-inspect');

    cmdCtx.effect(() => commands.register({
      name: 'i18n-diff',
      description: 'Compare two local i18n JSON locale files for missing/extra/empty keys & placeholder mismatches (zero tokens)',
      input: { hint: '<base.json> <target.json>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: 'error', text: 'Usage: /i18n-diff <base.json> <target.json>' };
        try {
          const [bRaw, tRaw] = await Promise.all([readFile(resolve(parts[0]), 'utf8'), readFile(resolve(parts[1]), 'utf8')]);
          const diff = diffI18n(JSON.parse(bRaw), JSON.parse(tRaw));
          const lines = [
            `i18n Locale Coverage: ${diff.coveragePct}% (${diff.baseCount} base keys, ${diff.targetCount} target keys)`,
            `Missing (${diff.missing.length}): ${diff.missing.slice(0, 12).join(', ') || 'none'}`,
            `Extra (${diff.extra.length}): ${diff.extra.slice(0, 12).join(', ') || 'none'}`,
            `Empty (${diff.empty.length}): ${diff.empty.slice(0, 12).join(', ') || 'none'}`,
            `Placeholder Mismatches (${diff.placeholderMismatches.length}): ${diff.placeholderMismatches.slice(0, 6).map((m) => `${m.key}[${m.base.join(',')} vs ${m.target.join(',')}]`).join('; ') || 'none'}`,
          ];
          return { kind: 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `i18n diff error: ${err.message}` };
        }
      },
    }), 'unicode-i18n-lab: /i18n-diff');
  });
}
