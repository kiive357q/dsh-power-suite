// Consolidated CSS Flexbox/Grid + Tailwind generator & fluid clamp() calculator

const r4 = (n) => Math.round(n * 10000) / 10000;

export function computeFluidClamp({ minPx = 16, maxPx = 32, minVw = 375, maxVw = 1440, rootPx = 16 } = {}) {
  const base = Number(rootPx) || 16;
  const lo = Number(minPx);
  const hi = Number(maxPx);
  const vwLo = Number(minVw) || 375;
  const vwHi = Number(maxVw) || 1440;
  if (vwHi <= vwLo) throw new Error('maxVw must be greater than minVw');

  const slope = (hi - lo) / (vwHi - vwLo);
  const interceptPx = lo - slope * vwLo;
  const minRem = r4(lo / base);
  const maxRem = r4(hi / base);
  const interceptRem = r4(interceptPx / base);
  const vwCoeff = r4(slope * 100);
  const sign = vwCoeff >= 0 ? '+' : '-';

  const expression = `clamp(${minRem}rem, ${interceptRem}rem ${sign} ${Math.abs(vwCoeff)}vw, ${maxRem}rem)`;
  return { minRem, maxRem, interceptRem, vwCoeff, expression };
}

export function convertPxRem(valuePx, rootPx = 16) {
  const px = Number(valuePx);
  const base = Number(rootPx) || 16;
  if (!Number.isFinite(px)) throw new Error('Invalid pixel value');
  return {
    px,
    rem: `${r4(px / base)}rem`,
    em: `${r4(px / base)}em`,
    tailwindSpacing: Number.isInteger(px / 4) ? `p-${px / 4} / gap-${px / 4}` : `p-[${px}px]`,
  };
}

export function generateLayoutCode({
  mode = 'grid',
  cols = 3,
  minColPx = 220,
  gapPx = 16,
  justify = 'space-between',
  align = 'center',
  wrap = true,
} = {}) {
  if (mode === 'flex') {
    const css = [
      '.container {',
      '  display: flex;',
      `  flex-wrap: ${wrap ? 'wrap' : 'nowrap'};`,
      `  justify-content: ${justify};`,
      `  align-items: ${align};`,
      `  gap: ${gapPx}px;`,
      '}',
    ].join('\n');
    const twJ = { 'flex-start': 'justify-start', center: 'justify-center', 'space-between': 'justify-between', 'flex-end': 'justify-end' }[justify] || 'justify-start';
    const twA = { stretch: 'items-stretch', center: 'items-center', 'flex-start': 'items-start', 'flex-end': 'items-end' }[align] || 'items-center';
    const tailwind = `flex ${wrap ? 'flex-wrap' : 'flex-nowrap'} ${twJ} ${twA} gap-[${gapPx}px]`;
    return { css, tailwind };
  }

  const template = minColPx > 0
    ? `repeat(auto-fit, minmax(min(100%, ${minColPx}px), 1fr))`
    : `repeat(${Math.max(1, cols)}, minmax(0, 1fr))`;
  const css = [
    '.grid-container {',
    '  display: grid;',
    `  grid-template-columns: ${template};`,
    `  gap: ${gapPx}px;`,
    `  align-items: ${align};`,
    '}',
  ].join('\n');
  const tailwind = minColPx > 0
    ? `grid grid-cols-[repeat(auto-fit,minmax(min(100%,${minColPx}px),1fr))] gap-[${gapPx}px]`
    : `grid grid-cols-${Math.max(1, cols)} gap-[${gapPx}px]`;
  return { css, tailwind };
}
