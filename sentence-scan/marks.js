// Works out the class table from the saved sheets. No page code here, so it can be tested on its own.
const Marks = (() => {
  // Letters and digits only: a changed comma or capital is not something the teacher has to check on paper.
  const words = (s) => String(s || '').toLowerCase().replace(/[‘’`´]/g, "'").match(/[a-z0-9]+(?:'[a-z]+)?/g) || [];
  const mine = (row, n) => row.teacher?.[n];
  const seen = (row, n) => row.teacher && String(n) in row.teacher;
  // The teacher's points win over the AI's. null means the teacher agreed with the AI.
  const points = (row, i) => mine(row, i + 1) ?? row.items[i].points;
  const score = (row) => row.items.reduce((sum, _, i) => sum + points(row, i), 0);

  // The student changed what the AI read, and the change brought in a right word the AI had not seen on the paper.
  function helped(item, ai) {
    if (ai === undefined || ai === null || ai === item.text) return false;
    const before = words(ai), right = new Set([...words(item.answer), ...words(item.corrected)]);
    return words(item.text).some((w) => right.has(w) && !before.includes(w));
  }
  function review(row) {
    return row.items.map((item, i) => ({ n: i + 1, item, ai: row.ai?.[i], why: helped(item, row.ai?.[i]) ? 'changed' : item.ask ? 'unsure' : '' }))
      .filter((x) => x.why && !seen(row, x.n));
  }
  // First sheet that is not cancelled counts.
  function bySeat(rows) {
    const seats = new Map();
    for (const r of rows) { if (!seats.has(r.seat)) seats.set(r.seat, { seat: r.seat, row: null, sheets: 0 }); const s = seats.get(r.seat); if (!r.void) { s.sheets++; s.row ??= r; } }
    return [...seats.values()].filter((s) => s.row).sort((a, b) => a.seat - b.seat);
  }
  // The blue-pen corrections: 'free' nothing was wrong, 'todo' no photo yet, 'left' still wrong sentences, 'ok' all right now.
  function fixing(row) {
    const todo = row.items.flatMap((_, i) => (points(row, i) < 10 ? [i + 1] : []));
    if (!todo.length) return { state: 'free', left: [] };
    if (!row.fixed) return { state: 'todo', left: todo };
    const left = (row.fix?.items ?? []).filter((x) => !x.ok).map((x) => x.n);
    return { state: left.length ? 'left' : 'ok', left };
  }
  function hard(list) {
    return Array.from({ length: list[0]?.row.items.length ?? 0 }, (_, i) => {
      const codes = {}; let wrong = 0;
      for (const { row } of list) { if (points(row, i) < 10) wrong++; for (const c of row.items[i].codes) codes[c] = (codes[c] || 0) + 1; }
      return { n: i + 1, wrong, answer: list[0].row.items[i].answer, codes: Object.entries(codes).sort((a, b) => b[1] - a[1]) };
    }).filter((x) => x.wrong).sort((a, b) => b.wrong - a.wrong);
  }
  return { points, score, helped, review, bySeat, hard, fixing };
})();
if (typeof module !== 'undefined') module.exports = Marks;
