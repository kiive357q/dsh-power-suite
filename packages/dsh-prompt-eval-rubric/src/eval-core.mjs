// Offline deterministic LLM output rubric evaluator & Markdown scorecard builder

function tryExtractJson(text) {
  const trimmed = String(text ?? '').trim();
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
    return { ok: false, error: 'Output is not valid JSON' };
  }
}

export function evaluateRubric(outputText, rules) {
  const text = String(outputText ?? '');
  const list = Array.isArray(rules) ? rules : [];
  const lower = text.toLowerCase();
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const jsonParsed = tryExtractJson(text);

  let totalWeight = 0;
  let earnedWeight = 0;
  const results = [];

  for (let i = 0; i < list.length; i++) {
    const rule = list[i] || {};
    const type = String(rule.type || '').toLowerCase();
    const weight = Math.max(0, Number(rule.weight ?? 1));
    const label = rule.label || `${type}:${rule.value ?? ''}`;
    totalWeight += weight;

    let pass = false;
    let detail = '';

    if (type === 'contains') {
      const needle = String(rule.value ?? '');
      pass = lower.includes(needle.toLowerCase());
      detail = pass ? `Found "${needle}"` : `Missing "${needle}"`;
    } else if (type === 'not_contains') {
      const needle = String(rule.value ?? '');
      pass = !lower.includes(needle.toLowerCase());
      detail = pass ? `Clean (no "${needle}")` : `Forbidden phrase found: "${needle}"`;
    } else if (type === 'regex') {
      try {
        const re = new RegExp(String(rule.value ?? ''), rule.flags || 'i');
        pass = re.test(text);
        detail = pass ? `Matched /${rule.value}/` : `Did not match /${rule.value}/`;
      } catch (e) {
        pass = false;
        detail = `Invalid regex: ${e.message}`;
      }
    } else if (type === 'valid_json') {
      pass = jsonParsed.ok;
      detail = pass ? 'Valid JSON payload' : jsonParsed.error;
    } else if (type === 'json_keys') {
      const reqKeys = Array.isArray(rule.value) ? rule.value : String(rule.value ?? '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!jsonParsed.ok || !jsonParsed.value || typeof jsonParsed.value !== 'object' || Array.isArray(jsonParsed.value)) {
        pass = false;
        detail = 'Not a JSON object';
      } else {
        const missing = reqKeys.filter((k) => !Object.prototype.hasOwnProperty.call(jsonParsed.value, k));
        pass = missing.length === 0;
        detail = pass ? `All ${reqKeys.length} key(s) present` : `Missing key(s): ${missing.join(', ')}`;
      }
    } else if (type === 'max_chars') {
      const lim = Number(rule.value) || 0;
      pass = text.length <= lim;
      detail = `${text.length} / ${lim} chars`;
    } else if (type === 'min_chars') {
      const lim = Number(rule.value) || 0;
      pass = text.length >= lim;
      detail = `${text.length} chars (min ${lim})`;
    } else if (type === 'max_words') {
      const lim = Number(rule.value) || 0;
      pass = words <= lim;
      detail = `${words} / ${lim} words`;
    } else if (type === 'has_code_block') {
      pass = /```[\s\S]*?```/.test(text);
      detail = pass ? 'Contains fenced code block' : 'No fenced code block found';
    } else {
      detail = `Unknown assertion type "${type}"`;
    }

    if (pass) earnedWeight += weight;
    results.push({ index: i + 1, label, type, weight, pass, detail });
  }

  const scorePct = totalWeight === 0 ? 100 : Math.round((earnedWeight / totalWeight) * 1000) / 10;
  const passedCount = results.filter((r) => r.pass).length;
  const mdLines = [
    `### Eval Scorecard: **${scorePct}%** (${passedCount}/${results.length} passed, ${earnedWeight}/${totalWeight} pts)`,
    '',
    '| # | Check | Status | Weight | Detail |',
    '| --- | --- | --- | --- | --- |',
    ...results.map((r) => `| ${r.index} | ${r.label} | ${r.pass ? 'PASS' : 'FAIL'} | ${r.weight} | ${r.detail} |`),
  ];

  return {
    scorePct,
    earnedWeight,
    totalWeight,
    passedCount,
    totalChecks: results.length,
    allPassed: passedCount === results.length,
    results,
    markdown: mdLines.join('\n'),
  };
}
