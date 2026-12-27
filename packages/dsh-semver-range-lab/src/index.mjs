import { compareSemver, computeBumps, evaluateVersions, parseSemver, satisfiesSemver } from './semver-core.mjs';

export const name = 'semver-range-lab';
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

async function readJsonBody(req, maxBytes = 64 * 1024) {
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
    path: '/semver-lab-api',
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, 'http://127.0.0.1').pathname.slice('/semver-lab-api'.length) || '/';
        if (req.method === 'POST' && sub === '/eval') {
          const body = await readJsonBody(req);
          const result = evaluateVersions(body.versions ?? [], body.range ?? '*', {
            includePrerelease: Boolean(body.includePrerelease),
          });
          sendJson(res, 200, { ok: true, ...result });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'semver-range-lab: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'semver-check',
      description: 'Check if a SemVer 2.0.0 version satisfies a range expression offline (zero tokens)',
      input: { hint: '<version> <range>' },
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const sp = raw.search(/\s/);
        if (sp === -1) return { kind: 'error', text: 'Usage: /semver-check <version> <range>' };
        const ver = raw.slice(0, sp).trim();
        const range = raw.slice(sp + 1).trim();
        const parsed = parseSemver(ver);
        if (!parsed) return { kind: 'error', text: `Invalid SemVer: ${ver}` };
        const ok = satisfiesSemver(parsed.version, range);
        const bumps = computeBumps(parsed.version);
        return {
          kind: ok ? 'success' : 'error',
          text: `${parsed.version} ${ok ? 'SATISFIES' : 'DOES NOT SATISFY'} "${range}"\nNext bumps: patch=${bumps.patch}, minor=${bumps.minor}, major=${bumps.major}`,
        };
      },
    }), 'semver-range-lab: /semver-check');

    cmdCtx.effect(() => commands.register({
      name: 'semver-sort',
      description: 'Sort a space/comma-separated list of SemVer 2.0.0 versions descending (zero tokens)',
      input: { hint: '<v1> <v2> [v3 ...]' },
      handler: async (inv) => {
        const list = String(inv?.rawInput ?? '').split(/[\s,]+/).filter(Boolean);
        if (!list.length) return { kind: 'error', text: 'Usage: /semver-sort 1.0.0-rc.1 1.0.0 0.9.5' };
        const valid = [];
        const bad = [];
        for (const v of list) {
          const p = parseSemver(v);
          if (p) valid.push(p);
          else bad.push(v);
        }
        valid.sort((a, b) => compareSemver(b, a));
        const out = [
          `Sorted (${valid.length} valid, desc): ${valid.map((v) => v.version).join(' > ')}`,
        ];
        if (bad.length) out.push(`Invalid skipped: ${bad.join(', ')}`);
        return { kind: valid.length ? 'success' : 'error', text: out.join('\n') };
      },
    }), 'semver-range-lab: /semver-sort');
  });
}
