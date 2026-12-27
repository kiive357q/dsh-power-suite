import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sealPayload, unsealPayload } from './seal-core.mjs';

export const name = 'dotenv-crypto-seal';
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
    path: '/crypto-seal-api',
    handler: async (_req, res) => {
      sendJson(res, 200, { ok: true, algorithm: 'PBKDF2-SHA256 (210k) + AES-256-GCM', browserLocalOnly: true });
    },
  }), 'dotenv-crypto-seal: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'seal-file',
      description: 'Encrypt a local config file with AES-256-GCM into a .seal envelope (zero echo, zero tokens)',
      input: { hint: '<input-file> <output.seal> <passphrase>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 3) return { kind: 'error', text: 'Usage: /seal-file <.env> <.env.seal> <passphrase(>=8chars)>' };
        try {
          const [inPath, outPath, ...passParts] = parts;
          const raw = await readFile(resolve(inPath), 'utf8');
          const sealed = await sealPayload(raw, passParts.join(' '));
          await writeFile(resolve(outPath), sealed + '\n', 'utf8');
          return { kind: 'success', text: `Sealed ${resolve(inPath)} -> ${resolve(outPath)} (${sealed.length} chars, AES-256-GCM).` };
        } catch (err) {
          return { kind: 'error', text: `Seal error: ${err.message}` };
        }
      },
    }), 'dotenv-crypto-seal: /seal-file');

    cmdCtx.effect(() => commands.register({
      name: 'unseal-file',
      description: 'Decrypt a .seal AES-256-GCM envelope directly to a local file without echoing secrets to chat (zero tokens)',
      input: { hint: '<input.seal> <output-file> <passphrase>' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (parts.length < 3) return { kind: 'error', text: 'Usage: /unseal-file <.env.seal> <.env.restored> <passphrase>' };
        try {
          const [inPath, outPath, ...passParts] = parts;
          const envStr = await readFile(resolve(inPath), 'utf8');
          const pt = await unsealPayload(envStr, passParts.join(' '));
          await writeFile(resolve(outPath), pt, 'utf8');
          return { kind: 'success', text: `Unsealed ${resolve(inPath)} -> ${resolve(outPath)} (${pt.length} chars, zero chat echo).` };
        } catch (err) {
          return { kind: 'error', text: `Unseal error: ${err.message}` };
        }
      },
    }), 'dotenv-crypto-seal: /unseal-file');
  });
}
