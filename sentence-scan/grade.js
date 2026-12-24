// Shows the AI's marks. In class the student sees only the score. At home: first where and what kind of mistake,
// then (after「我改好了」) the right answer.
const Grade = (() => {
  const API = 'https://keeivmcunyygkgnnpyus.supabase.co/functions/v1/sentence-grade';
  const NAMES = { S: '拼字', V: '動詞', N: '名詞', O: '語序', W: '用錯字', M: '漏字多字', P: '大小寫標點' };
  const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
  const by = (id) => document.getElementById(id);

  // Splits a sentence into plain and underlined parts. Overlapping mistakes share one line.
  function parts(text, errors) {
    const hit = Array(text.length).fill(false);
    for (const { wrong } of errors) {
      if (!wrong) continue;
      const edge = (k) => k < 0 || k >= text.length || !/[A-Za-z0-9']/.test(text[k]);
      let at = -1;
      do at = text.indexOf(wrong, at + 1); while (at >= 0 && !(edge(at - 1) && edge(at + wrong.length)));
      if (at < 0) at = text.indexOf(wrong);
      if (at >= 0) hit.fill(true, at, at + wrong.length);
    }
    const out = [];
    for (let i = 0; i < text.length; i++) {
      if (!out.length || out.at(-1).bad !== hit[i]) out.push({ bad: hit[i], text: '' });
      out.at(-1).text += text[i];
    }
    return out;
  }

  // 語意 5, 文法 4, 書寫 1. Hidden when the teacher changed the points, because the parts no longer add up.
  function split(item) {
    const p = item.parts;
    return p && p.meaning + p.grammar + p.writing === item.points ? `語意 ${p.meaning}/5　文法 ${p.grammar}/4　書寫 ${p.writing}/1` : '';
  }
  function card(item, i, row, cut) {
    const good = !item.blank && !item.codes.length;
    const mark = item.blank ? '沒寫' : good ? '✓' : item.codes.join(' ');
    const line = el('p', 'line', ...(item.blank ? ['（沒有寫）'] : parts(item.text, item.errors).map((p) => p.bad ? el('u', '', p.text) : p.text)));
    const li = el('li', good ? 'good' : 'bad', el('div', 'top', el('b', 'no', String(i + 1)), el('span', 'mark', mark), el('span', 'pts', `${item.points} 分`)), ...(cut ? [cut] : []), line);
    if (!good && split(item)) li.append(el('p', 'split', split(item)));
    if (item.errors.length) li.append(el('ul', 'hints', ...item.errors.map((e) => el('li', '', el('b', '', `${e.code} ${NAMES[e.code]}`), e.hint))));
    if (row.paper !== row.ai) li.append(el('p', 'note', `你改過 AI 認的字。AI 原本認成：${row.ai || '（空白）'}`));
    if (!good) {
      const box = el('div', 'answer', el('p', '', el('b', '', '正確句子　'), item.corrected));
      if (item.answer !== item.corrected) box.append(el('p', '', el('b', '', '課本句子　'), item.answer));
      if (item.errors.length) box.append(el('ul', '', ...item.errors.map((e) => el('li', '', e.reason))));
      box.hidden = true; li.append(box);
    }
    return li;
  }
  const steps = (...list) => by('steps').replaceChildren(...list.map((t) => el('li', '', t)));

  let id = null;
  async function run(auth, rows, cuts) {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...auth, lines: rows.map((r) => r.paper) }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'network');
    exam(data.score);
    // With the test code the teacher can look at the home stage right away. Students get no marks here at all.
    by('toFix').hidden = !data.items;
    by('toFix').onclick = () => { draw(data, rows, cuts); show('marks'); scrollTo(0, 0); };
  }
  const exam = (score) => { by('examScore').textContent = score; by('toFix').hidden = true; };
  function draw(data, rows, cuts) {
    const perfect = data.items.every((x) => !x.blank && !x.codes.length);
    by('score').textContent = data.score;
    by('cards').replaceChildren(...data.items.map((x, i) => card(x, i, rows[i], cuts[i])));
    by('fixed').hidden = perfect; by('another').hidden = !perfect;
    if (perfect) steps('全對，太棒了！這次不用訂正。');
    else steps('看紅線和提示，用藍筆在紙的右邊改寫錯的句子。', '全部改完，再按最下面的「我改好了」看正解。');
  }
  // The home stage: the sheet the student handed in at school.
  function restore(last) {
    id = last.id;
    draw(last, last.items.map((x) => ({ paper: x.text, ai: x.text })), []);
    by('another').hidden = true;
    by('reading').hidden = true;
    if (last.fixed && !by('fixed').hidden) reveal();
  }
  function reveal() {
    by('cards').querySelectorAll('.answer').forEach((n) => { n.hidden = false; });
    by('fixed').hidden = true; by('another').hidden = Boolean(Student.me);
    steps('對照正解和你的藍筆句子。', '還有錯的地方，用紅筆改在同一格。');
    scrollTo({ top: 0, behavior: 'smooth' });
  }
  by('fixed').onclick = () => { reveal(); if (Student.me && id) rpc('student_sentences_fixed', { p_token: Student.me.token, p_id: id }).catch(() => {}); };
  return { run, restore, exam, parts };
})();
