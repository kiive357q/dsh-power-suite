// Offline RAG document chunking simulator (fixed, sentence, markdown-heading)

export function chunkDocument(rawText, { strategy = 'markdown', chunkSize = 400, overlap = 60 } = {}) {
  const text = String(rawText ?? '').trim();
  if (!text) return { strategy, chunkCount: 0, minChars: 0, maxChars: 0, avgChars: 0, inflationPct: 0, chunks: [] };

  const size = Math.max(40, Number(chunkSize) || 400);
  const ov = Math.max(0, Math.min(Math.floor(size / 2), Number(overlap) || 0));
  const rawChunks = [];

  if (strategy === 'fixed') {
    const step = Math.max(1, size - ov);
    for (let i = 0; i < text.length; i += step) {
      rawChunks.push(text.slice(i, i + size));
      if (i + size >= text.length) break;
    }
  } else if (strategy === 'sentence') {
    const sentences = text.split(/(?<=[.!?。！？])\s+|\r?\n+/).filter(Boolean);
    let cur = '';
    for (const s of sentences) {
      if (cur && (cur.length + 1 + s.length) > size) {
        rawChunks.push(cur);
        const tail = ov > 0 ? cur.slice(-ov) : '';
        cur = tail ? `${tail} ${s}` : s;
      } else {
        cur = cur ? `${cur} ${s}` : s;
      }
    }
    if (cur) rawChunks.push(cur);
  } else {
    // Markdown heading recursive split
    const sections = text.split(/(?=^#{1,4}\s+)/m).map((s) => s.trim()).filter(Boolean);
    for (const sec of sections) {
      if (sec.length <= size) {
        rawChunks.push(sec);
      } else {
        const sub = chunkDocument(sec, { strategy: 'sentence', chunkSize: size, overlap: ov });
        for (const c of sub.chunks) rawChunks.push(c.text);
      }
    }
  }

  const chunks = rawChunks.map((c, idx) => ({
    id: `chunk_${idx + 1}`,
    chars: c.length,
    approxTokens: Math.ceil(c.length / 3.6),
    text: c,
  }));

  const lengths = chunks.map((c) => c.chars);
  const totalChunkChars = lengths.reduce((a, b) => a + b, 0);
  const inflationPct = Math.round(((totalChunkChars - text.length) / text.length) * 1000) / 10;

  return {
    strategy,
    chunkCount: chunks.length,
    minChars: Math.min(...lengths),
    maxChars: Math.max(...lengths),
    avgChars: Math.round(totalChunkChars / chunks.length),
    approxTotalTokens: chunks.reduce((a, c) => a + c.approxTokens, 0),
    inflationPct,
    chunks,
  };
}
