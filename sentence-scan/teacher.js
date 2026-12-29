const $ = (id) => document.getElementById(id);
const KEY = 'word-finder-teacher-code'; // same password as the word finder, so one sign-in is enough
const NAMES = { S: '拼字', V: '動詞', N: '名詞', O: '語序', W: '用錯字', M: '漏字多字', P: '大小寫標點' };
// The link decides, then the test this browser showed last.
const LAST = 'sentence-scan-quiz';
let last = null; try { last = localStorage.getItem(LAST); } catch {}
const QUIZ = [(location.hash.match(/q=([\w-]+)/) || [])[1], last].find((q) => Object.hasOwn(QUIZZES, q ?? '')) || Object.keys(QUIZZES)[0];
const TEST = new URLSearchParams(location.search).has('test');
const CLASSES = [...QUIZZES[QUIZ].classes, ...(TEST ? ['999'] : [])];
let code = null, cls = CLASSES[0], data = { stage: 'closed', rows: [] }, shown = null, ticket = 0;

const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const button = (cls, text, onclick) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = onclick; return b; };
const say = (text, bad) => { $('status').textContent = text || ''; $('status').className = bad ? 'bad' : ''; };
const table = (head, body) => el('table', '', el('thead', '', el('tr', '', ...head.map((h) => el('th', '', h)))), el('tbody', '', ...body));
const STAGES = {
  closed: ['關閉', '學生現在不能拍照，也看不到成績和訂正。'],
  exam: ['考試中', '學生可以拍照交卷，交完只看到分數，看不到錯在哪裡。'],
  fix: ['回家訂正', '學生登入會看到紅線和提示，用藍筆改好、拍右邊，AI 檢查後才看到正解。考試分數不會變。'],
};
const mark = (item) => (item.blank ? '沒寫' : item.codes.join(' ') || '✓');
// The teacher's points win: a sentence she lowered must not show a tick, one she raised to 10 must.
const cell = (row, i) => { const p = Marks.points(row, i), x = row.items[i]; return p === 10 ? '✓' : x.blank || x.codes.length ? mark(x) : `${p} 分`; };

const FIX = { free: () => '免', todo: () => '', left: (n) => `差 ${n} 句`, ok: () => '✓' };
const fixLine = (row, n) => { const x = row.fix?.items?.find((y) => y.n === n); return x ? [el('p', `small ${x.ok ? 'ok' : 'no2'}`, `${x.ok ? '✓' : '✗'} 訂正：${x.text || '（沒有寫）'}`)] : []; };

function signOut(text) {
  code = null; try { localStorage.removeItem(KEY); } catch {}
  $('board').hidden = true; $('gate').hidden = false; $('code').value = ''; say(text, Boolean(text));
}
async function load() {
  const my = ++ticket;
  try {
    const now = await rpc('teacher_sentences', { p_code: code, p_quiz: QUIZ, p_class: cls });
    if (my !== ticket) return false;
    data = now; $('gate').hidden = true; $('board').hidden = false; draw(); say('');
    return true;
  } catch (e) {
    if (my !== ticket) return false;
    if (e.detail?.code === '28000') signOut('密碼不對，請再輸入一次。'); else say('現在連不上，等一下會自動再試。', true);
    return false;
  }
}
function setStage(stage) {
  if (stage === data.stage) return;
  const others = CLASSES.filter((c) => c !== cls && c !== '999').join('、');
  // Opening the corrections shows the answers, so it takes a second tap.
  if (stage === 'fix' && $('stages').dataset.sure !== cls) { $('stages').dataset.sure = cls; $('stageText').textContent = `學生會看到正解。${others} 班也考完了嗎？確定要開放，請再按一次「回家訂正」。`; return; }
  $('stages').dataset.sure = '';
  send('teacher_sentences_stage', { p_quiz: QUIZ, p_class: cls, p_stage: stage }, `${cls} 班已改成「${STAGES[stage][0]}」。`);
}
async function send(name, args, done) {
  try { await rpc(name, { p_code: code, ...args }); await load(); if (done) say(done); } catch { say('沒有存成功，請再按一次。', true); }
}
const setPoints = (row, n, points) => send('teacher_sentences_mark', { p_id: row.id, p_n: n, p_points: points }, `${row.seat} 號第 ${n} 題已更新。`);
function pick(row, i) {
  const s = el('select', '', ...[10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((p) => { const o = el('option', '', `${p} 分`); o.value = p; return o; }));
  s.value = Marks.points(row, i); s.setAttribute('aria-label', `${row.seat} 號第 ${i + 1} 題分數`);
  s.onchange = () => { s.blur(); setPoints(row, i + 1, Number(s.value)); };
  return s;
}

function draw() {
  $('tabs').replaceChildren(...CLASSES.map((c) => { const b = button(c === cls ? 'go' : 'plain', `${c} 班`, () => { cls = c; shown = null; $('board').hidden = true; say('讀取中…'); load(); }); b.setAttribute('aria-pressed', c === cls); return b; }));
  $('stages').replaceChildren(...Object.entries(STAGES).map(([key, [name]]) => { const b = button(key === data.stage ? 'go' : 'plain', name, () => setStage(key)); b.setAttribute('aria-pressed', key === data.stage); return b; }));
  $('stageText').textContent = `${cls} 班：${STAGES[data.stage][1]}`;
  $('stages').dataset.sure = '';
  const list = Marks.bySeat(data.rows), seats = new Set(list.map((s) => s.seat)), max = Math.max(0, ...seats);
  const none = Array.from({ length: max }, (_, i) => i + 1).filter((n) => !seats.has(n));
  const fix = list.map(({ seat, row }) => ({ seat, ...Marks.fixing(row) })), of = (state) => fix.filter((f) => f.state === state);
  const mean = list.length ? Math.round(list.reduce((n, s) => n + Marks.score(s.row), 0) / list.length * 10) / 10 : 0;
  $('sum').textContent = list.length ? `已交 ${list.length} 人，平均 ${mean} 分。${none.length ? `還沒看到的座號：${none.join('、')}。` : ''}` : '還沒有人交。';

  const names = (l, show = (f) => f.seat) => l.map(show).join('、') || '沒有';
  $('fixSum').hidden = !list.length || (data.stage !== 'fix' && !list.some((s) => s.row.fixed));
  $('fixSum').replaceChildren(el('h2', '', '回家訂正'), el('p', of('todo').length ? 'late' : '', el('b', '', '還沒交　'), names(of('todo'))),
    el('p', '', el('b', '', '還有錯　'), names(of('left'), (f) => `${f.seat}（第 ${f.left.join('、')} 題）`)), el('p', '', el('b', '', '全部改對　'), names(of('ok'))));

  const todo = list.flatMap(({ row }) => Marks.review(row).map((x) => ({ row, ...x })));
  $('reviewBox').hidden = !todo.length;
  $('review').replaceChildren(...todo.map(({ row, n, item, ai, why }) => el('li', '',
    el('p', 'line', el('b', '', `${row.seat} 號第 ${n} 題　`), item.text || '（空白）'),
    el('p', 'small', why === 'changed' ? `學生改過 AI 認的字，AI 原本認成「${ai || '空白'}」。請看紙上寫的是哪一個。` : `AI 批改兩次，分數差很多。先給 ${item.points} 分（${mark(item)}），改成：${item.corrected}`),
    el('div', 'row', button('go', `同意 ${item.points} 分`, () => setPoints(row, n, null)), pick(row, n - 1)))));

  $('table').replaceChildren(list.length ? table(['座號', '分數', ...Array.from({ length: 10 }, (_, i) => String(i + 1)), '訂正'], list.flatMap(({ seat, row, sheets }) => {
    const open = shown === seat, name = button('link', String(seat), () => { shown = open ? null : seat; draw(); });
    name.setAttribute('aria-expanded', open);
    const line = el('tr', '', el('td', '', name), el('td', 'total', String(Marks.score(row))),
      ...row.items.map((_, i) => el('td', Marks.points(row, i) === 10 ? 'ok' : 'no2', cell(row, i))), el('td', '', FIX[Marks.fixing(row).state](Marks.fixing(row).left.length)));
    if (!open) return [line];
    const box = el('td', 'detail',
      ...row.items.map((x, i) => el('div', 'one', el('b', '', `${i + 1}`), el('div', '', el('p', '', x.text || '（空白）'),
        ...(Marks.points(row, i) === 10 && !x.codes.length ? [] : [el('p', 'small', `${x.codes.map((c) => NAMES[c]).join('、')}${x.parts ? `（語意 ${x.parts.meaning}、文法 ${x.parts.grammar}、書寫 ${x.parts.writing}）` : ''}${x.lost ? '整句意思沒有傳達，最多 2 分' : ''}　→ ${x.corrected}`)]),
        ...fixLine(row, i + 1),
        ...(row.ai?.[i] !== undefined && row.ai[i] !== x.text ? [el('p', 'small', `AI 原本認成：${row.ai[i] || '（空白）'}`)] : [])), pick(row, i))),
      el('p', 'small', sheets > 1 ? `這位學生交了 ${sheets} 次，這是第一次的。` : ''),
      button('plain', '這張不算，讓學生重交', () => { if (box.dataset.sure) send('teacher_sentences_void', { p_id: row.id, p_void: true }, `${seat} 號這張已取消。`); else { box.dataset.sure = '1'; box.lastElementChild.textContent = `確定取消 ${seat} 號這張？再按一次`; } }));
    box.colSpan = 13;
    return [line, el('tr', '', box)];
  })) : el('p', 'small', '學生交了以後，這裡會自動出現。'));

  const hard = Marks.hard(list);
  $('hard').replaceChildren(hard.length ? table(['題', '錯的人數', '錯誤類型（人數）', '課本句子'], hard.map((h) => el('tr', '', el('td', '', String(h.n)), el('td', '', `${h.wrong} / ${list.length}`),
    el('td', '', h.codes.map(([c, k]) => `${NAMES[c]} ${k}`).join('、')), el('td', 'left', h.answer)))) : el('p', 'small', '目前沒有。'));
}

$('csv').onclick = () => {
  const safe = (v) => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = `'${v}`; return `"${v.replace(/"/g, '""')}"`; };
  const lines = [['班級', '座號', '分數', ...Array.from({ length: 10 }, (_, i) => `第${i + 1}題`), ...Array.from({ length: 10 }, (_, i) => `第${i + 1}題錯誤`), '回家訂正'],
    ...Marks.bySeat(data.rows).map(({ seat, row }) => [cls, seat, Marks.score(row), ...row.items.map((_, i) => Marks.points(row, i)), ...row.items.map((_, i) => cell(row, i)), ({ free: '不用訂正', todo: '還沒交', ok: '全部改對', left: `還有錯：第 ${Marks.fixing(row).left.join('、')} 題` })[Marks.fixing(row).state]])];
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(safe).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = `${QUIZ}_${cls}_成績.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('out').onclick = () => signOut('');
$('gate').onsubmit = async (e) => { e.preventDefault(); code = $('code').value.trim(); if (code && await load()) { try { localStorage.setItem(KEY, code); } catch {} } };
setInterval(() => { if (code && !document.hidden && !shown && document.activeElement?.tagName !== 'SELECT') load(); }, 15000);
$('quiz').replaceChildren(...Object.entries(QUIZZES).map(([key, { title }]) => { const o = el('option', '', title); o.value = key; return o; }));
$('quiz').value = QUIZ;
$('quiz').onchange = () => { try { localStorage.setItem(LAST, $('quiz').value); } catch {} location.hash = `q=${$('quiz').value}`; location.reload(); };
document.querySelector('h1').textContent = `${QUIZZES[QUIZ].title}　成績`;
try { code = localStorage.getItem(KEY); } catch {}
if (code) load(); else $('gate').hidden = false;
