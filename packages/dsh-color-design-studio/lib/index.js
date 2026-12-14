// src/color-core.mjs
function parseHex(raw) {
  let s = String(raw || "").trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) {
    s = s.split("").map((c) => c + c).join("");
  }
  if (!/^[0-9a-f]{6}$/i.test(s)) {
    throw new Error(`Invalid HEX color: "${raw}"`);
  }
  const n = parseInt(s, 16);
  return {
    hex: `#${s.toLowerCase()}`,
    r: n >> 16 & 255,
    g: n >> 8 & 255,
    b: n & 255
  };
}
function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return "#" + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = (gn - bn) / d % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}
function hslToHex(h, s, l) {
  const hn = (Number(h) % 360 + 360) % 360;
  const sn = Math.max(0, Math.min(100, Number(s))) / 100;
  const ln = Math.max(0, Math.min(100, Number(l))) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(hn / 60 % 2 - 1));
  const m = ln - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hn < 60) [r1, g1, b1] = [c, x, 0];
  else if (hn < 120) [r1, g1, b1] = [x, c, 0];
  else if (hn < 180) [r1, g1, b1] = [0, c, x];
  else if (hn < 240) [r1, g1, b1] = [0, x, c];
  else if (hn < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return rgbToHex((r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255);
}
function relativeLuminance({ r, g, b }) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function checkContrast(fgHex, bgHex) {
  const fg = parseHex(fgHex);
  const bg = parseHex(bgHex);
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const ratio = Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
  return {
    fg: fg.hex,
    bg: bg.hex,
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5
  };
}
function generateTonalScale(baseHex, tokenPrefix = "brand") {
  const rgb = parseHex(baseHex);
  const { h, s } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const stops = [
    [50, 96],
    [100, 91],
    [200, 82],
    [300, 71],
    [400, 60],
    [500, 50],
    [600, 42],
    [700, 34],
    [800, 26],
    [900, 18],
    [950, 11]
  ];
  const scale = stops.map(([step, light]) => ({
    step,
    hex: hslToHex(h, Math.min(100, s), light)
  }));
  const cssVars = `:root {
${scale.map((x) => `  --${tokenPrefix}-${x.step}: ${x.hex};`).join("\n")}
}`;
  const harmonies = {
    complementary: hslToHex(h + 180, s, 50),
    analogousA: hslToHex(h - 30, s, 50),
    analogousB: hslToHex(h + 30, s, 50),
    triadicA: hslToHex(h + 120, s, 50),
    triadicB: hslToHex(h + 240, s, 50)
  };
  return { base: rgb.hex, hsl: rgbToHsl(rgb.r, rgb.g, rgb.b), rgb, scale, harmonies, cssVars };
}

// src/index.mjs
var name = "color-design-studio";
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
    path: "/color-studio-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/color-studio-api".length) || "/";
        if (req.method === "GET" && sub === "/contrast") {
          const fg = url.searchParams.get("fg") || "#e6edf8";
          const bg = url.searchParams.get("bg") || "#0f1624";
          sendJson(res, 200, { ok: true, ...checkContrast(fg, bg) });
          return;
        }
        if (req.method === "GET" && sub === "/palette") {
          const hex = url.searchParams.get("hex") || "#3b82f6";
          const prefix = url.searchParams.get("prefix") || "brand";
          sendJson(res, 200, { ok: true, ...generateTonalScale(hex, prefix) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "color-design-studio: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "contrast",
      description: "Check WCAG 2.1 AA/AAA color contrast ratio offline: /contrast #ffffff #1e293b",
      input: "<#fg> <#bg>",
      handler: async (inv) => {
        const [fg, bg] = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (!fg || !bg) return { kind: "error", text: "Usage: /contrast <#fg-hex> <#bg-hex>" };
        try {
          const c = checkContrast(fg, bg);
          return {
            kind: "success",
            text: `Contrast ${c.fg} on ${c.bg}: ${c.ratio}:1 | AA Normal: ${c.aaNormal ? "PASS" : "FAIL"} | AA Large: ${c.aaLarge ? "PASS" : "FAIL"} | AAA Normal: ${c.aaaNormal ? "PASS" : "FAIL"}`
          };
        } catch (err) {
          return { kind: "error", text: err.message };
        }
      }
    }), "color-design-studio: /contrast");
    cmdCtx.effect(() => commands.register({
      name: "palette",
      description: "Generate an 11-step CSS variable tonal scale from a HEX color: /palette #3b82f6 [prefix]",
      input: "<#hex> [prefix]",
      handler: async (inv) => {
        const [hex, prefix = "brand"] = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (!hex) return { kind: "error", text: "Usage: /palette <#hex> [prefix]" };
        try {
          const p = generateTonalScale(hex, prefix);
          return { kind: "success", text: p.cssVars };
        } catch (err) {
          return { kind: "error", text: err.message };
        }
      }
    }), "color-design-studio: /palette");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
