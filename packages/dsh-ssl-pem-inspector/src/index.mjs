import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { inspectPemDocument } from './pem-node.mjs';

export const name = 'ssl-pem-inspector';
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

async function readJsonBody(req, maxBytes = 256 * 1024) {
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
    path: '/ssl-pem-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/ssl-pem-api'.length) || '/';
        if (req.method === 'POST' && sub === '/inspect') {
          const body = await readJsonBody(req);
          const raw = body.file ? await readFile(resolve(body.file), 'utf8') : String(body.pem ?? '');
          sendJson(res, 200, { ok: true, ...inspectPemDocument(raw) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'ssl-pem-inspector: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'cert-info',
      description: 'Inspect a local X.509 PEM certificate or public key offline (subject, expiry, SANs, SHA-256, zero tokens)',
      input: { hint: '<cert.pem>' },
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? '').trim();
        if (!file) return { kind: 'error', text: 'Usage: /cert-info <cert.pem>' };
        try {
          const raw = await readFile(resolve(file), 'utf8');
          const r = inspectPemDocument(raw);
          const lines = [`PEM Blocks: ${r.blockCount} | Certs: ${r.certs.length} | Public Keys: ${r.publicKeys.length}`];
          for (const w of r.warnings) lines.push(`! ${w}`);
          for (const c of r.certs.slice(0, 5)) {
            lines.push(
              `--- Cert [${c.status.toUpperCase()}, ${c.daysRemaining}d left] ---`,
              `  Subject: ${c.subject.replace(/\n/g, ', ')}`,
              `  Issuer: ${c.issuer.replace(/\n/g, ', ')}`,
              `  Valid: ${c.validFrom} -> ${c.validTo}`,
              `  Key: ${c.keyType}${c.keySize ? ` (${c.keySize})` : ''} | CA=${c.ca}`,
              `  SHA-256: ${c.fingerprint256}`,
            );
            if (c.subjectAltName) lines.push(`  SANs: ${c.subjectAltName}`);
          }
          for (const pk of r.publicKeys) {
            lines.push(`Public Key (${pk.label}): ${pk.keyType}, ${pk.byteLength} bytes`);
          }
          return { kind: r.hasPrivateKey ? 'error' : 'success', text: lines.join('\n') };
        } catch (err) {
          return { kind: 'error', text: `PEM inspect error: ${err.message}` };
        }
      },
    }), 'ssl-pem-inspector: /cert-info');
  });
}
