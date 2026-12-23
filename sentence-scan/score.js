// Compares what the AI read with what is really on the paper.
const Score = (() => {
  const words = (s) => String(s || '').replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').trim().split(/\s+/).filter(Boolean);
  // Lines up two word lists and returns the pairs: [paper word or null, AI word or null].
  function align(paper, ai) {
    const n = paper.length, m = ai.length, d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (paper[i - 1] === ai[j - 1] ? 0 : 1));
    const pairs = [];
    for (let i = n, j = m; i || j;) {
      if (i && j && d[i][j] === d[i - 1][j - 1] + (paper[i - 1] === ai[j - 1] ? 0 : 1)) pairs.push([paper[--i], ai[--j]]);
      else if (i && d[i][j] === d[i - 1][j] + 1) pairs.push([paper[--i], null]);
      else pairs.push([null, ai[--j]]);
    }
    return pairs.reverse();
  }
  function sheet(rows) {
    let total = 0, right = 0, same = 0;
    const wrong = [];
    rows.forEach(({ paper, ai }, i) => {
      const pairs = align(words(paper), words(ai)), bad = pairs.filter(([p, a]) => p !== a);
      total += pairs.filter(([p]) => p !== null).length;
      right += pairs.length - bad.length;
      if (!bad.length) same++;
      bad.forEach(([p, a]) => wrong.push({ n: i + 1, paper: p, ai: a }));
    });
    return { total, right, same, rows: rows.length, wrong };
  }
  return { words, align, sheet };
})();
if (typeof module !== 'undefined') module.exports = Score;
