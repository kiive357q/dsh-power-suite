/**
 * Pure OpenAPI 3.x / Swagger 2.0 JSON spec parser and cURL / fetch code generator.
 */

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];

export function parseOpenApiSpec(input) {
  const spec = typeof input === 'string' ? JSON.parse(input) : input;
  if (!spec || typeof spec !== 'object' || (!spec.openapi && !spec.swagger)) {
    throw new Error('Not a valid OpenAPI 3.x or Swagger 2.0 JSON document');
  }
  const title = spec.info?.title || 'Untitled API';
  const version = spec.info?.version || '0.0.0';
  const baseUrl = spec.servers?.[0]?.url
    || (spec.host ? `${spec.schemes?.[0] || 'https'}://${spec.host}${spec.basePath || ''}` : 'http://127.0.0.1:8000');

  const endpoints = [];
  for (const [path, pathItem] of Object.entries(spec.paths || {})) {
    if (!pathItem || typeof pathItem !== 'object') continue;
    const sharedParams = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];
    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!op || typeof op !== 'object') continue;
      const params = [...sharedParams, ...(Array.isArray(op.parameters) ? op.parameters : [])].map((p) => ({
        name: p.name || '',
        in: p.in || 'query',
        required: Boolean(p.required),
      }));
      const hasJsonBody = Boolean(op.requestBody?.content?.['application/json']) || params.some((p) => p.in === 'body');
      endpoints.push({
        id: `${method.toUpperCase()} ${path}`,
        method: method.toUpperCase(),
        path,
        summary: op.summary || op.operationId || '',
        tags: Array.isArray(op.tags) && op.tags.length ? op.tags : ['default'],
        params,
        hasJsonBody,
        responses: Object.keys(op.responses || {}),
      });
    }
  }
  return {
    specVersion: spec.openapi || spec.swagger,
    title,
    version,
    baseUrl: baseUrl.replace(/\/+$/, ''),
    endpointCount: endpoints.length,
    endpoints,
  };
}

export function buildEndpointSnippets(ep, baseUrl = 'http://127.0.0.1:8000') {
  const url = `${baseUrl.replace(/\/+$/, '')}${ep.path}`;
  const curlParts = [`curl -X ${ep.method} ${JSON.stringify(url)}`];
  if (ep.hasJsonBody) {
    curlParts.push(`-H "Content-Type: application/json"`);
    curlParts.push(`-d '{}'`);
  }
  const curl = curlParts.join(' \\\n  ');
  const fetchSnippet = ep.hasJsonBody
    ? `const res = await fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(ep.method)},\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({}),\n});\nconst data = await res.json();`
    : `const res = await fetch(${JSON.stringify(url)}, { method: ${JSON.stringify(ep.method)} });\nconst data = await res.json();`;
  return { curl, fetch: fetchSnippet };
}
