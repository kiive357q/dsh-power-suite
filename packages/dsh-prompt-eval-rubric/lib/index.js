// src/index.mjs
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// src/eval-core.mjs
function tryExtractJson(text) {
  const trimmed = String(text ?? "").trim();
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      try {
        return { ok: true, value: JSON.parse(fenced[1].trim()) };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    }
    return { ok: false, error: "Output is not valid JSON" };
  }
}
function evaluateRubric(outputText, rules) {
  const text = String(outputText ?? "");
  const list = Array.isArray(rules) ? rules : [];
  const lower = text.toLowerCase();
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const jsonParsed = tryExtractJson(text);
  let totalWeight = 0;
  let earnedWeight = 0;
  const results = [];
  for (let i = 0; i < list.length; i++) {
    const rule = list[i] || {};
    const type = String(rule.type || "").toLowerCase();
    const weight = Math.max(0, Number(rule.weight ?? 1));
    const label = rule.label || `${type}:${rule.value ?? ""}`;
    totalWeight += weight;
    let pass = false;
    let detail = "";
    if (type === "contains") {
      const needle = String(rule.value ?? "");
      pass = lower.includes(needle.toLowerCase());
      detail = pass ? `Found "${needle}"` : `Missing "${needle}"`;
    } else if (type === "not_contains") {
      const needle = String(rule.value ?? "");
      pass = !lower.includes(needle.toLowerCase());
      detail = pass ? `Clean (no "${needle}")` : `Forbidden phrase found: "${needle}"`;
    } else if (type === "regex") {
      try {
        const re = new RegExp(String(rule.value ?? ""), rule.flags || "i");
        pass = re.test(text);
        detail = pass ? `Matched /${rule.value}/` : `Did not match /${rule.value}/`;
      } catch (e) {
        pass = false;
        detail = `Invalid regex: ${e.message}`;
      }
    } else if (type === "valid_json") {
      pass = jsonParsed.ok;
      detail = pass ? "Valid JSON payload" : jsonParsed.error;
    } else if (type === "json_keys") {
      const reqKeys = Array.isArray(rule.value) ? rule.value : String(rule.value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      if (!jsonParsed.ok || !jsonParsed.value || typeof jsonParsed.value !== "object" || Array.isArray(jsonParsed.value)) {
        pass = false;
        detail = "Not a JSON object";
      } else {
        const missing = reqKeys.filter((k) => !Object.prototype.hasOwnProperty.call(jsonParsed.value, k));
        pass = missing.length === 0;
        detail = pass ? `All ${reqKeys.length} key(s) present` : `Missing key(s): ${missing.join(", ")}`;
      }
    } else if (type === "max_chars") {
      const lim = Number(rule.value) || 0;
      pass = text.length <= lim;
      detail = `${text.length} / ${lim} chars`;
    } else if (type === "min_chars") {
      const lim = Number(rule.value) || 0;
      pass = text.length >= lim;
      detail = `${text.length} chars (min ${lim})`;
    } else if (type === "max_words") {
      const lim = Number(rule.value) || 0;
      pass = words <= lim;
      detail = `${words} / ${lim} words`;
    } else if (type === "has_code_block") {
      pass = /```[\s\S]*?```/.test(text);
      detail = pass ? "Contains fenced code block" : "No fenced code block found";
    } else {
      detail = `Unknown assertion type "${type}"`;
    }
    if (pass) earnedWeight += weight;
    results.push({ index: i + 1, label, type, weight, pass, detail });
  }
  const scorePct = totalWeight === 0 ? 100 : Math.round(earnedWeight / totalWeight * 1e3) / 10;
  const passedCount = results.filter((r) => r.pass).length;
  const mdLines = [
    `### Eval Scorecard: **${scorePct}%** (${passedCount}/${results.length} passed, ${earnedWeight}/${totalWeight} pts)`,
    "",
    "| # | Check | Status | Weight | Detail |",
    "| --- | --- | --- | --- | --- |",
    ...results.map((r) => `| ${r.index} | ${r.label} | ${r.pass ? "PASS" : "FAIL"} | ${r.weight} | ${r.detail} |`)
  ];
  return {
    scorePct,
    earnedWeight,
    totalWeight,
    passedCount,
    totalChecks: results.length,
    allPassed: passedCount === results.length,
    results,
    markdown: mdLines.join("\n")
  };
}

// src/index.mjs
var name = "prompt-eval-rubric";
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
async function readJsonBody(req, maxBytes = 512 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/eval-rubric-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/eval-rubric-api".length) || "/";
        if (req.method === "POST" && sub === "/score") {
          const body = await readJsonBody(req);
          const rules = typeof body.rules === "string" ? JSON.parse(body.rules) : body.rules;
          sendJson(res, 200, { ok: true, ...evaluateRubric(body.output ?? "", rules) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "prompt-eval-rubric: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "eval-output",
      description: "Score an LLM output file against a deterministic JSON rubric offline (zero tokens)",
      input: "<rubric.json> <output.txt>",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        if (parts.length < 2) return { kind: "error", text: "Usage: /eval-output <rubric.json> <output.txt>" };
        try {
          const [rRaw, oRaw] = await Promise.all([readFile(resolve(parts[0]), "utf8"), readFile(resolve(parts[1]), "utf8")]);
          const rep = evaluateRubric(oRaw, JSON.parse(rRaw));
          return { kind: rep.allPassed ? "success" : "error", text: rep.markdown };
        } catch (err) {
          return { kind: "error", text: `Eval error: ${err.message}` };
        }
      }
    }), "prompt-eval-rubric: /eval-output");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
