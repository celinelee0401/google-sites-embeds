// Shows the AI's marks. In class the student sees only the score. At home: first where and what kind of mistake,
// then, after a photo of the blue-pen corrections, which ones are right now and the right sentence for the others.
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
  const written = (cls, name, text, errors) => el('p', `line ${cls}`, ...(name ? [el('b', 'tag', name)] : []), ...(text ? parts(text, errors).map((p) => p.bad ? el('u', '', p.text) : p.text) : ['（沒有寫）']));

  // Before the photo of the corrections a card has the red line and the hint. After it: right or not yet, and the right sentence.
  function card(item, n, fix, cut) {
    const good = !todo.includes(n);
    const mark = item.blank ? '沒寫' : good ? '✓' : item.codes.join(' ') || '再看一次';
    const li = el('li', good ? 'good' : 'bad', el('div', 'top', el('b', 'no', String(n)), el('span', 'mark', mark), el('span', 'pts', `${item.points} 分`)), ...(cut ? [cut] : []),
      written('', '', item.text, item.errors));
    if (good) return li;
    if (split(item)) li.append(el('p', 'split', split(item)));
    if (!fix) {
      if (item.errors.length) li.append(el('ul', 'hints', ...item.errors.map((e) => el('li', '', el('b', '', `${e.code} ${NAMES[e.code]}`), e.hint))));
      else if (!item.blank) li.append(el('p', 'hints', '老師覺得這句還要改。對照中文再想一次。'));
    }
    if (!fix && !done) return li;
    if (fix) li.append(written(fix.ok ? 'fix yes' : 'fix no', fix.ok ? '✓ 改對了' : '✗ 還有錯', fix.text, fix.errors));
    const box = el('div', 'answer');
    if (!fix || !fix.ok) {
      const right = fix?.corrected || item.corrected, errors = (fix && !fix.blank ? fix : item).errors;
      box.append(el('p', '', el('b', '', '正確句子　'), right));
      if (item.answer && item.answer !== right) box.append(el('p', '', el('b', '', '課本句子　'), item.answer));
      if (errors.some((e) => e.reason)) box.append(el('ul', '', ...errors.map((e) => el('li', '', e.reason))));
      li.append(box);
    }
    return li;
  }
  const steps = (...list) => by('steps').replaceChildren(...list.map((t) => el('li', '', t)));

  let id = null, todo = [], done = false, sheet = null;
  async function post(body) {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'network');
    return data;
  }
  async function run(auth, rows, cuts) {
    const data = await post({ ...auth, lines: rows.map((r) => r.paper) });
    exam(data.score);
    // With the test code the teacher can look at the home stage right away. Students get no marks here at all.
    by('toFix').hidden = !data.items;
    by('toFix').onclick = () => { restore(data, cuts); show('marks'); scrollTo(0, 0); };
  }
  const exam = (score) => { by('examScore').textContent = score; by('toFix').hidden = true; };
  // The home stage: the sheet the student handed in at school.
  function restore(last, cuts = []) {
    id = last.id ?? null; sheet = { ...last, cuts };
    todo = last.todo ?? last.items.flatMap((x, i) => (x.points < 10 ? [i + 1] : []));
    done = Boolean(last.fixed) || !todo.length;
    draw();
    by('reading').hidden = Boolean(Student.me);
    demo(false);
  }
  function draw() {
    const fixes = new Map((sheet.fix ?? []).map((x) => [x.n, x])), left = todo.filter((n) => !fixes.get(n)?.ok);
    by('score').textContent = sheet.score;
    by('cards').replaceChildren(...sheet.items.map((x, i) => card(x, i + 1, fixes.get(i + 1), sheet.cuts[i])));
    by('fixed').hidden = by('howto').hidden = done; by('another').hidden = !done || Boolean(Student.me);
    if (!todo.length) steps('全對，太棒了！這次不用訂正。');
    else if (!done) steps('看紅線和提示，用藍筆在紙的右邊重寫錯的句子。', '全部改完，按最下面的「我改好了，拍右邊」。');
    else if (!fixes.size) steps('對照正確句子和你的藍筆句子。', '還有錯的地方，用紅筆改在同一格。');
    else if (!left.length) steps(`${todo.length} 句全部改對了，太棒了！訂正完成。`);
    else steps(`改對了 ${todo.length - left.length} 句，還有 ${left.length} 句要再看：第 ${left.join('、')} 題。`, '看正確句子，用紅筆寫在同一格。');
  }
  // The demo plays by itself the first time a student corrects on this device.
  function demo(again) {
    if (done) return;
    const key = `sentence-demo-${Student.me ? `${Student.me.cls}-${Student.me.seat}` : 'trial'}`;
    let seen = ''; try { seen = localStorage.getItem(key); localStorage.setItem(key, '1'); } catch {}
    if (seen && !again) return;
    setTimeout(() => { show('demo'); scrollTo(0, 0); Demo.open(by('demo'), { done: () => { show('marks'); scrollTo(0, 0); } }); });
  }
  // Sends what the student wrote in blue. The right answers come back with the result.
  async function sendFix(auth, lines) {
    const { items } = await post({ ...auth, fix: true, ...(id ? { id } : { todo }), lines });
    const now = Student.me ? (await rpc('student_sentences', { p_token: Student.me.token, p_quiz: Student.quiz })).last : null;
    sheet = now ? { ...now, cuts: [] } : { ...sheet, fix: items };
    done = true; draw(); show('marks'); scrollTo({ top: 0 });
  }
  by('howto').onclick = () => demo(true);
  by('fixed').onclick = () => startFix({ id, todo, before: sheet.items.map((x) => x.text) });
  return { run, restore, exam, parts, sendFix };
})();
