// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/openapi-core.mjs
var HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];
function parseOpenApiSpec(input) {
  const spec = typeof input === "string" ? JSON.parse(input) : input;
  if (!spec || typeof spec !== "object" || !spec.openapi && !spec.swagger) {
    throw new Error("Not a valid OpenAPI 3.x or Swagger 2.0 JSON document");
  }
  const title = spec.info?.title || "Untitled API";
  const version = spec.info?.version || "0.0.0";
  const baseUrl = spec.servers?.[0]?.url || (spec.host ? `${spec.schemes?.[0] || "https"}://${spec.host}${spec.basePath || ""}` : "http://127.0.0.1:8000");
  const endpoints = [];
  for (const [path, pathItem] of Object.entries(spec.paths || {})) {
    if (!pathItem || typeof pathItem !== "object") continue;
    const sharedParams = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];
    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!op || typeof op !== "object") continue;
      const params = [...sharedParams, ...Array.isArray(op.parameters) ? op.parameters : []].map((p) => ({
        name: p.name || "",
        in: p.in || "query",
        required: Boolean(p.required)
      }));
      const hasJsonBody = Boolean(op.requestBody?.content?.["application/json"]) || params.some((p) => p.in === "body");
      endpoints.push({
        id: `${method.toUpperCase()} ${path}`,
        method: method.toUpperCase(),
        path,
        summary: op.summary || op.operationId || "",
        tags: Array.isArray(op.tags) && op.tags.length ? op.tags : ["default"],
        params,
        hasJsonBody,
        responses: Object.keys(op.responses || {})
      });
    }
  }
  return {
    specVersion: spec.openapi || spec.swagger,
    title,
    version,
    baseUrl: baseUrl.replace(/\/+$/, ""),
    endpointCount: endpoints.length,
    endpoints
  };
}
function buildEndpointSnippets(ep, baseUrl = "http://127.0.0.1:8000") {
  const url = `${baseUrl.replace(/\/+$/, "")}${ep.path}`;
  const curlParts = [`curl -X ${ep.method} ${JSON.stringify(url)}`];
  if (ep.hasJsonBody) {
    curlParts.push(`-H "Content-Type: application/json"`);
    curlParts.push(`-d '{}'`);
  }
  const curl = curlParts.join(" \\\n  ");
  const fetchSnippet = ep.hasJsonBody ? `const res = await fetch(${JSON.stringify(url)}, {
  method: ${JSON.stringify(ep.method)},
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({}),
});
const data = await res.json();` : `const res = await fetch(${JSON.stringify(url)}, { method: ${JSON.stringify(ep.method)} });
const data = await res.json();`;
  return { curl, fetch: fetchSnippet };
}

// src/index.mjs
var name = "openapi-explorer";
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
    path: "/openapi-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/openapi-api".length) || "/";
        if (req.method === "GET" && sub === "/read") {
          const file = url.searchParams.get("file") || "";
          if (!file.trim()) {
            sendJson(res, 400, { ok: false, error: "file parameter required" });
            return;
          }
          const raw = await readFile(resolve(file), "utf8");
          sendJson(res, 200, { ok: true, raw, ...parseOpenApiSpec(raw) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "openapi-explorer: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "openapi-list",
      description: "List all endpoints in a local OpenAPI / Swagger JSON file (zero tokens)",
      input: "<openapi.json>",
      handler: async (inv) => {
        const file = String(inv?.rawInput ?? "").trim();
        if (!file) return { kind: "error", text: "Usage: /openapi-list <path-to-openapi.json>" };
        try {
          const parsed = parseOpenApiSpec(await readFile(resolve(file), "utf8"));
          const rows = parsed.endpoints.slice(0, 40).map((e) => `\u2022 ${e.method.padEnd(6)} ${e.path}${e.summary ? ` \u2014 ${e.summary}` : ""}`);
          return {
            kind: "success",
            text: `${parsed.title} v${parsed.version} (${parsed.endpointCount} endpoints \xB7 base ${parsed.baseUrl}):
${rows.join("\n")}`
          };
        } catch (err) {
          return { kind: "error", text: `OpenAPI parse error: ${err.message}` };
        }
      }
    }), "openapi-explorer: /openapi-list");
  });
}
export {
  apply,
  buildEndpointSnippets,
  inject,
  name
};
//# sourceMappingURL=index.js.map
