// Consolidated SRE Reliability Calculator: Exponential Backoff, Jitter & SLA Error Budgets

function fmtDuration(sec) {
  if (sec < 1) return `${Math.round(sec * 1000)}ms`;
  if (sec < 60) return `${Math.round(sec * 100) / 100}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ${Math.round(sec % 60)}s`;
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

export function computeSlaBudget(uptimePctInput) {
  const pct = Number(String(uptimePctInput ?? '99.9').replace(/%$/, ''));
  if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) {
    throw new Error('SLA uptime percentage must be between 0 and 100 (e.g. 99.95)');
  }
  const errFrac = (100 - pct) / 100;
  return {
    uptimePct: pct,
    daily: fmtDuration(86_400 * errFrac),
    weekly: fmtDuration(604_800 * errFrac),
    monthly: fmtDuration(2_629_746 * errFrac),
    yearly: fmtDuration(31_556_952 * errFrac),
    failedPerMillionReq: Math.round(1_000_000 * errFrac),
  };
}

export function simulateBackoff({ baseMs = 200, maxMs = 10_000, attempts = 6, factor = 2 } = {}) {
  const base = Math.max(10, Number(baseMs) || 200);
  const cap = Math.max(base, Number(maxMs) || 10_000);
  const n = Math.max(1, Math.min(20, Math.floor(Number(attempts) || 6)));
  const mult = Math.max(1.1, Number(factor) || 2);

  const steps = [];
  let maxCumulativeMs = 0;
  let expectedFullJitterMs = 0;

  for (let i = 0; i < n; i++) {
    const ceiling = Math.round(Math.min(cap, base * Math.pow(mult, i)));
    const fullJitterAvg = Math.round(ceiling / 2);
    const equalJitterMin = Math.round(ceiling / 2);
    maxCumulativeMs += ceiling;
    expectedFullJitterMs += fullJitterAvg;
    steps.push({
      attempt: i + 1,
      ceilingMs: ceiling,
      fullJitterRange: `0..${ceiling}ms (avg ${fullJitterAvg}ms)`,
      equalJitterRange: `${equalJitterMin}..${ceiling}ms`,
    });
  }

  return {
    baseMs: base,
    maxMs: cap,
    attempts: n,
    maxCumulativeMs,
    expectedFullJitterMs,
    steps,
  };
}
