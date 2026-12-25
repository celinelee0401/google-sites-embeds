// Shows the AI's marks. In class the student sees only the score. At home: first where and what kind of mistake,
// then, after a photo of the blue-pen corrections, which ones are right now and the right sentence for the others.
const Grade = (() => {
  const API = 'https://keeivmcunyygkgnnpyus.supabase.co/functions/v1/sentence-grade';
  const NAMES = { S: '拼字', V: '動詞', N: '名詞', O: '語序', W: '用錯字', M: '漏字多字', P: '大小寫標點' };
  const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
  const by = (id) => document.getElementById(id);

  // Where each mistake is in the sentence, in reading order. The number on the red line is the number of its hint.
  // A mistake about the whole sentence (word order) or with no place in it comes last, with at = -1 and no line.
  function number(text, errors) {
    const edge = (k) => k < 0 || k >= text.length || !/[A-Za-z0-9']/.test(text[k]);
    const list = errors.map((e) => {
      let at = -1;
      const all = errors.length > 1 && e.wrong && e.wrong.length > text.length * 0.6;
      if (e.wrong && !all) {
        do at = text.indexOf(e.wrong, at + 1); while (at >= 0 && !(edge(at - 1) && edge(at + e.wrong.length)));
        if (at < 0) at = text.indexOf(e.wrong);
      }
      return { ...e, at, end: at < 0 ? -1 : at + e.wrong.length };
    }).sort((x, y) => (x.at < 0) - (y.at < 0) || x.at - y.at || x.end - y.end);
    // Mistakes that share words get lines at different heights, the shorter one closer to the word.
    [...list].sort((x, y) => (x.end - x.at) - (y.end - y.at)).forEach((e, i, all) => {
      const taken = all.slice(0, i).filter((x) => x.at < e.end && e.at < x.end).map((x) => x.row);
      e.row = [0, 1, 2].find((r) => !taken.includes(r)) ?? 2;
    });
    return list.map((e, i) => ({ ...e, no: i + 1 }));
  }
  // Splits a sentence where a line starts or ends: { text, rows: which lines run under it, starts: numbers that begin here }.
  function parts(text, errors) {
    const list = number(text, errors).filter((e) => e.at >= 0);
    const cuts = [...new Set([0, text.length, ...list.flatMap((e) => [e.at, e.end])])].sort((x, y) => x - y);
    return cuts.slice(0, -1).map((from, i) => ({
      text: text.slice(from, cuts[i + 1]),
      rows: list.filter((e) => e.at <= from && from < e.end).map((e) => e.row),
      starts: list.filter((e) => e.at === from).map((e) => e.no),
    }));
  }
  const badge = (no) => el('b', 'num', String(no));

  // 語意 5, 文法 4, 書寫 1. Hidden when the teacher changed the points, because the parts no longer add up.
  function split(item) {
    const p = item.parts;
    return p && p.meaning + p.grammar + p.writing === item.points ? `語意 ${p.meaning}/5　文法 ${p.grammar}/4　書寫 ${p.writing}/1` : '';
  }
  const written = (cls, name, text, errors, numbers = true) => el('p', `line ${cls}`, ...(name ? [el('b', 'tag', name)] : []), ...(text ? parts(text, errors).flatMap((p) => {
    if (!p.rows.length) return [p.text];
    // The number stays with the first word, also at the end of a line.
    const [first, ...rest] = p.text.split(/(?<= )/), under = (t) => el('u', p.rows.map((r) => `r${r}`).join(' '), t);
    return numbers && p.starts.length ? [el('span', 'first', ...p.starts.map(badge), under(first)), ...(rest.length ? [under(rest.join(''))] : [])] : [under(p.text)];
  }) : ['（沒有寫）']));

  // Before the photo of the corrections a card has the red line and the hint. After it: right or not yet, and the right sentence.
  function card(item, n, fix, cut) {
    const good = !todo.includes(n);
    const mark = item.blank ? '沒寫' : good ? '✓' : item.errors.length ? `改 ${item.errors.length} 個地方` : '再看一次';
    const li = el('li', good ? 'good' : 'bad', el('div', 'top', el('b', 'no', String(n)), el('span', 'mark', mark), el('span', 'pts', `${item.points} 分`)), ...(cut ? [cut] : []), ...(item.zh ? [el('p', 'zh', item.zh)] : []),
      written('', '', item.text, item.errors, !fix || Boolean(fix.blank)));
    if (good) return li;
    if (split(item)) li.append(el('p', 'split', split(item)));
    if (!fix) {
      if (item.errors.length) li.append(el('ul', 'hints', ...number(item.text, item.errors).map((e) => el('li', '', badge(e.no), el('span', '', el('b', '', `${NAMES[e.code]} ${e.code}`), ...(e.at < 0 ? ['（看整句）'] : []), e.hint)))));
      else if (!item.blank) li.append(el('p', 'hints', '老師覺得這句還要改。對照中文再想一次。'));
    }
    if (!fix && !done) return li;
    if (fix) li.append(written(fix.ok ? 'fix yes' : 'fix no', fix.ok ? '✓ 改對了' : '✗ 還有錯', fix.text, fix.errors));
    const box = el('div', 'answer');
    if (!fix || !fix.ok) {
      const right = fix?.corrected || item.corrected, from = fix && !fix.blank ? fix : item, errors = number(from.text, from.errors);
      box.append(el('p', '', el('b', '', '正確句子　'), right));
      if (item.answer && item.answer !== right) box.append(el('p', '', el('b', '', '課本句子　'), item.answer));
      if (errors.some((e) => e.reason)) box.append(el('ul', 'hints', ...errors.map((e) => el('li', '', badge(e.no), el('span', '', e.reason)))));
      li.append(box);
    }
    return li;
  }
  const steps = (...list) => by('steps').replaceChildren(...list.map((t) => el('li', '', ...t.split(/([①②])/).map((x) => (x === '①' ? badge(1) : x === '②' ? badge(2) : x)))));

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
    else if (!done) steps(`要改的是第 ${todo.join('、')} 題。`, '號碼對號碼：看 ① 的紅線，再看 ① 的提示。接著看 ②。', '每個號碼都想好了，用藍筆在紙的右邊把整句重寫一次。', '全部改完，按最下面的「我改好了，拍右邊」。');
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
