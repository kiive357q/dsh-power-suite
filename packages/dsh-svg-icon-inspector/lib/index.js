// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/svg-core.mjs
var JSX_ATTR_MAP = Object.freeze({
  class: "className",
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-dasharray": "strokeDasharray",
  "stroke-dashoffset": "strokeDashoffset",
  "stroke-miterlimit": "strokeMiterlimit",
  "stroke-opacity": "strokeOpacity",
  "fill-rule": "fillRule",
  "clip-rule": "clipRule",
  "fill-opacity": "fillOpacity",
  "stop-color": "stopColor",
  "stop-opacity": "stopOpacity",
  "xmlns:xlink": "xmlnsXlink",
  "xlink:href": "xlinkHref"
});
function sanitizeAndOptimizeSvg(rawSvg) {
  const src = String(rawSvg || "");
  const warnings = [];
  let out = src;
  if (/<script\b/i.test(out)) warnings.push("Stripped <script> tag");
  if (/<foreignObject\b/i.test(out)) warnings.push("Stripped <foreignObject> tag");
  if (/\son[a-z]+\s*=/i.test(out)) warnings.push("Stripped inline event handler attribute(s)");
  if (/javascript:/i.test(out)) warnings.push("Neutralized javascript: URI");
  out = out.replace(/<\?xml[\s\S]*?\?>/gi, "").replace(/<!DOCTYPE[\s\S]*?>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, "").replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|xlink:href)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, "").replace(/>\s+</g, "><").replace(/\s{2,}/g, " ").trim();
  const origBytes = src.length;
  const cleanBytes = out.length;
  const savedPct = origBytes > 0 ? Number(((origBytes - cleanBytes) / origBytes * 100).toFixed(1)) : 0;
  const viewBox = /viewBox=["']([^"']+)["']/i.exec(out)?.[1] || "";
  return {
    ok: out.startsWith("<svg"),
    svg: out,
    viewBox,
    origBytes,
    cleanBytes,
    savedPct,
    warnings
  };
}
function svgToReactJsx(rawSvg, componentName = "CustomIcon") {
  const { svg } = sanitizeAndOptimizeSvg(rawSvg);
  const safeName = String(componentName || "CustomIcon").replace(/[^A-Za-z0-9_]/g, "") || "CustomIcon";
  let jsx = svg;
  for (const [k, v] of Object.entries(JSX_ATTR_MAP)) {
    const re = new RegExp(`\\b${k.replace(":", "\\:")}=`, "g");
    jsx = jsx.replace(re, `${v}=`);
  }
  jsx = jsx.replace(/^<svg\b/, "<svg {...props}");
  return `export function ${safeName}(props) {
  return (
    ${jsx}
  );
}
`;
}
function svgToDataUri(rawSvg) {
  const { svg } = sanitizeAndOptimizeSvg(rawSvg);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// src/index.mjs
var name = "svg-icon-inspector";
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
    path: "/svg-lab-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/svg-lab-api".length) || "/";
        if (req.method === "GET" && sub === "/read") {
          const file = url.searchParams.get("file") || "";
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: "file parameter required" });
            return;
          }
          const raw = await readFile(resolve(file), "utf8");
          const resObj = sanitizeAndOptimizeSvg(raw);
          sendJson(res, 200, { ...resObj, raw, jsx: svgToReactJsx(raw), dataUri: svgToDataUri(raw) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "svg-icon-inspector: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "svg-clean",
      description: "Sanitize and minify a local .svg file (strips scripts/event handlers, zero tokens)",
      input: "<file.svg>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /svg-clean <path-to-file.svg>" };
        try {
          const out = sanitizeAndOptimizeSvg(await readFile(resolve(file), "utf8"));
          return {
            kind: "success",
            text: `Cleaned (${out.origBytes}B -> ${out.cleanBytes}B, -${out.savedPct}% \xB7 warnings=${out.warnings.length}):
${out.svg}`
          };
        } catch (err) {
          return { kind: "error", text: `SVG clean error: ${err.message}` };
        }
      }
    }), "svg-icon-inspector: /svg-clean");
    cmdCtx.effect(() => commands.register({
      name: "svg-jsx",
      description: "Convert a local .svg file to a sanitized React JSX icon component (zero tokens)",
      input: "<file.svg> [ComponentName]",
      handler: async (inv) => {
        const [file, comp = "CustomIcon"] = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (!file) return { kind: "error", text: "Usage: /svg-jsx <file.svg> [ComponentName]" };
        try {
          const raw = await readFile(resolve(file), "utf8");
          return { kind: "success", text: svgToReactJsx(raw, comp) };
        } catch (err) {
          return { kind: "error", text: `SVG JSX error: ${err.message}` };
        }
      }
    }), "svg-icon-inspector: /svg-jsx");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
