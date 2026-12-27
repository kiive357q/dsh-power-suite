import { auditIcuPluralMessage, formatLocaleMatrix, inspectPluralLocale } from './cldr-core.mjs';

export const name = 'i18n-plural-cldr';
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
    path: '/cldr-intl-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/cldr-intl-api'.length) || '/';
        if (req.method === 'GET' && sub === '/matrix') {
          sendJson(res, 200, {
            ok: true,
            ...formatLocaleMatrix({
              number: url.searchParams.get('number') || 128500.5,
              currency: url.searchParams.get('currency') || 'CNY',
            }),
          });
          return;
        }
        if (req.method === 'GET' && sub === '/plural') {
          const locale = url.searchParams.get('locale') || 'ar-SA';
          const icu = url.searchParams.get('icu');
          sendJson(res, 200, {
            ok: true,
            ...inspectPluralLocale(locale),
            ...(icu ? { icuAudit: auditIcuPluralMessage(locale, icu) } : {}),
          });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'i18n-plural-cldr: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'intl-fmt',
      description: 'Compare CLDR currency, compact number & plural category across 8 global locales offline (zero tokens)',
      input: { hint: '<number> [currency=CNY]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: 'error', text: 'Usage: /intl-fmt 128500.5 CNY' };
        try {
          const r = formatLocaleMatrix({ number: parts[0], currency: parts[1] || 'CNY' });
          const lines = r.rows.map((row) =>
            `  ${row.locale.padEnd(6)} | ${row.currency.padEnd(16)} | compact: ${row.compact.padEnd(10)} | plural: ${row.cardinalCategory}`);
          return { kind: 'success', text: `CLDR Matrix (${r.number} ${r.currency}):\n${lines.join('\n')}` };
        } catch (err) {
          return { kind: 'error', text: String(err?.message ?? err) };
        }
      },
    }), 'i18n-plural-cldr: /intl-fmt');

    cmdCtx.effect(() => commands.register({
      name: 'cldr-plural',
      description: 'Inspect required CLDR cardinal & ordinal plural categories for a locale offline (zero tokens)',
      input: { hint: '<locale> [samples=0,1,2,3,5,11,21,100]' },
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return { kind: 'error', text: 'Usage: /cldr-plural ar-SA 0,1,2,3,11,100' };
        try {
          const r = inspectPluralLocale(parts[0], parts[1] || '0,1,2,3,5,11,21,100');
          const samples = r.mappings.map((m) => `${m.value}→${m.cardinal}`).join(', ');
          return {
            kind: 'success',
            text: `Locale: ${r.locale} | Cardinal categories (${r.requiredCategories.length}): [${r.requiredCategories.join(', ')}]\n  Samples: ${samples}`,
          };
        } catch (err) {
          return { kind: 'error', text: String(err?.message ?? err) };
        }
      },
    }), 'i18n-plural-cldr: /cldr-plural');
  });
}
