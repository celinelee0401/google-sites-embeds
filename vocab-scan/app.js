// Trial page. In class: photo -> the student checks the English and part of speech -> provisional marks, with no answers.
// At home, once the paper is handed in: doubtful Chinese next to the printed word -> marks and answers. Nothing is kept.
// The page never shows how the AI read the Chinese before that: an AI tends to "read" the right word and would give the answer away.
const API = 'https://keeivmcunyygkgnnpyus.supabase.co/functions/v1/vocab-scan';
// squares: the page has a black square in each corner. printed: questions whose part of speech and Chinese are on the paper.
const QUIZZES = {
  'B5-U4-T2': { title: '九年級 B5 U4 Test-2 單字聽寫', printed: [] },
  'B4-U1-V1': { title: '八下 B4 U1 Test-1 單字聽寫', printed: [19, 20], squares: true },
  'B4-U1-V2': { title: '八下 B4 U1 Test-2 單字聽寫', printed: [], squares: true },
  'B4-U2-V1': { title: '八下 B4 U2 Test-1 單字聽寫', printed: [19, 20], nouns: [18], squares: true },
  'B4-U2-V2': { title: '八下 B4 U2 Test-2 單字聽寫', printed: [], nouns: [20], squares: true },
  'B4-U3-V1': { title: '八下 B4 U3 Test-1 單字聽寫', printed: [], nouns: [20], squares: true },
  'B4-U3-V2': { title: '八下 B4 U3 Test-2 單字聽寫', printed: [], squares: true },
  'B4-U4-V1': { title: '八下 B4 U4 Test-1 單字聽寫', printed: [17, 18, 19, 20], squares: true },
  'B4-U4-V2': { title: '八下 B4 U4 Test-2 單字聽寫', printed: [], squares: true },
  'B4-U5-V1': { title: '八下 B4 U5 Test-1 單字聽寫', printed: [18, 19], nouns: [20], squares: true },
  'B4-U5-V2': { title: '八下 B4 U5 Test-2 單字聽寫', printed: [20], nouns: [19], squares: true },
  'B4-U6-V1': { title: '八下 B4 U6 Test-1 單字聽寫', printed: [17, 18, 19, 20], squares: true },
  'B4-U6-V2': { title: '八下 B4 U6 Test-2 單字聽寫', printed: [16, 17, 18, 19, 20], squares: true },
};
const asked = (location.hash.match(/q=([^&]+)/) || [])[1], QUIZ = Object.hasOwn(QUIZZES, asked) ? asked : 'B5-U4-T2', ITEMS = 20;
const TITLE = QUIZZES[QUIZ].title, NO_POS = new Set(QUIZZES[QUIZ].printed), PRINTED = new Set([...NO_POS, ...(QUIZZES[QUIZ].nouns ?? [])]); // nouns: the Chinese is printed, the part of speech is asked
const MAX_SIDE = 3600; // keeps an iPad photo sharp without running out of memory
const CELLS = [['english', '英文'], ['pos', '詞性'], ['chinese', '中文']];
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let code = '', cuts = null, readings = null, chinese = null, graded = null, choices = null;

function show(name) {
  for (const s of ['gate', 'shoot', 'check', 'score', 'chars', 'result']) $(s).hidden = s !== name;
  $('steps').hidden = name === 'gate';
  for (const li of $('steps').children) li.className = li.dataset.s === name ? 'now' : '';
  scrollTo(0, 0);
}
function say(text, bad) { $('status').textContent = text || ''; $('status').className = bad ? 'bad' : ''; }
const ERRORS = {
  code: '測試碼不對，請用老師給的連結重新打開。', not_ready: 'AI 還沒設定好，請告訴老師。', busy: 'AI 現在很忙，請等一分鐘再試。', credit: 'AI 的使用額度用完了，再試也沒有用。請馬上告訴老師，考卷先留著。',
  input: '照片格式有問題，請重拍一張。', unavailable: 'AI 沒有回應，請再試一次。',
};
async function call(body) {
  let res; try { res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, quiz: QUIZ, ...body }) }); } catch { throw new Error('network'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'network');
  return data;
}
const trouble = (e) => { say(ERRORS[e.message] || '沒有連上 AI，請檢查網路再試一次。', true); if (e.message === 'code') show('gate'); };

$('title').textContent = document.title = TITLE;
if (QUIZZES[QUIZ].squares) $('shootSay').innerHTML = '把整頁拍進去，<b>四個角的 ■</b> 都要拍到。';
code = decodeURIComponent((location.hash.match(/k=([^&]+)/) || [])[1] || '');
show(code ? 'shoot' : 'gate');
$('gateForm').onsubmit = (e) => { e.preventDefault(); code = $('code').value.trim(); if (code) { say(''); show('shoot'); } };

const paint = () => new Promise((r) => setTimeout(r, 60)); // lets the message appear before the heavy work
let working = false;
// With squares the page is flattened first and the lines are followed on the flat page, so a page that curls up is still cut well.
// A covered square or a sheet without squares: the lines alone.
function findTable(photo) {
  const corners = QUIZZES[QUIZ].squares && Corners.find(photo);
  if (corners) { const flat = Corners.flatten(photo, corners); return { page: flat.canvas, grid: Grid.find(flat.canvas, ITEMS) ?? Corners.layout(flat) }; }
  const grid = Grid.find(photo, ITEMS);
  return grid && { page: photo, grid };
}
async function load(file) {
  if (!file || working) return;
  working = true; for (const id of ['camera', 'album']) $(id).disabled = true;
  say('正在找表格的格線…'); await paint();
  try {
    let photo;
    try {
      const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      photo = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      photo.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, photo.width, photo.height);
    } catch { return say('這張照片打不開，請重拍一張。', true); }
    const found = findTable(photo);
    if (!found) return say(QUIZZES[QUIZ].squares ? '找不到四個角的 ■。請把四個 ■ 都拍進去，再拍一次。' : '找不到表格的格線。請把整張表格和最上面的標題列都拍進去，紙放平，再拍一次。', true);
    cuts = Grid.cut(found.page, found.grid, ITEMS);
    if (cuts[0].row.width < 900) return say('紙在照片裡太小了，靠近一點再拍一次。', true);
    say('AI 認字中，大約 10 到 20 秒…');
    const images = cuts.map((c) => c.row.toDataURL('image/jpeg', 0.88));
    chinese = readChinese();
    const parts = await Promise.all([images.slice(0, 10), images.slice(10)].map((part) => call({ action: 'read', images: part })));
    readings = parts.flatMap((p) => p.rows);
    drawCheck(); say('');
  } catch (e) { trouble(e); } finally { working = false; for (const id of ['camera', 'album']) $(id).disabled = false; }
}
for (const id of ['camera', 'album']) $(id).onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; load(f); };
$('again').onclick = () => { say(''); show('shoot'); };

// The Chinese cells on their own, read while the student checks the English. Questions with printed Chinese are left out.
function readChinese() {
  const mine = cuts, need = mine.map((_, i) => i).filter((i) => !PRINTED.has(i + 1)), parts = []; for (let i = 0; i < need.length; i += 5) parts.push(need.slice(i, i + 5));
  const cells = mine.map(() => [[], []]);
  const all = Promise.all(parts.map(async (p) => { const got = await call({ action: 'chinese', images: p.map((i) => mine[i].zh.toDataURL('image/jpeg', 0.88)) }); p.forEach((i, k) => { cells[i] = got.cells[k]; }); })).then(() => { if (mine === cuts) markUnread(cells); return cells; });
  all.catch(() => {}); return all;
}
// Nothing readable in either reading: say so and leave it empty. No guess is shown.
const unread = (reads) => reads.every((r) => r.length && r.filter((c) => /[^\s；;，,、/／。.．…·・]/.test(c.char)).every((c) => c.char === '?'));
function markUnread(cells) { [...$('rows').children].forEach((li, i) => { li.querySelector('.zh').hidden = !unread(cells[i]); }); }

function drawCheck() {
  $('rows').replaceChildren(...cuts.map((cut, i) => {
    const cells = el('div', { className: 'cells' }, ...CELLS.filter(([key]) => key === 'english' || (key === 'pos' && !NO_POS.has(i + 1))).map(([key, name]) => {
      const { text, unsure } = readings[i][key], box = el('input', { type: 'text', value: text, spellcheck: false, autocomplete: 'off', placeholder: name });
      box.setAttribute('autocorrect', 'off'); box.setAttribute('autocapitalize', 'off'); box.setAttribute('aria-label', `第 ${i + 1} 題${name}${unsure ? '，AI 不確定' : ''}`);
      box.dataset.key = key; if (unsure) box.className = 'unsure';
      box.oninput = () => box.classList.toggle('changed', box.value !== text);
      return box;
    }));
    return el('li', {}, el('b', { textContent: i + 1 }), cut.row, cells, el('p', { className: 'zh', hidden: true, textContent: '中文看不清楚。可以重拍一張，或直接交，之後再確認。' }));
  }));
  show('check'); chinese.then(markUnread, () => {});
}

$('done').onclick = async () => {
  const rows = [...$('rows').children].map((li) => ({ english: '', pos: '', chinese: '', ...Object.fromEntries([...li.querySelectorAll('input')].map((b) => [b.dataset.key, b.value.trim()])) }));
  $('done').disabled = $('again').disabled = true; for (const b of $('rows').querySelectorAll('input')) b.disabled = true;
  say('AI 批改中，大約 20 到 40 秒…');
  try {
    const reads = await chinese.catch(() => (chinese = readChinese())); // one more try when the first did not get through
    graded = await call({ action: 'grade', reads, rows, ai: readings.map((r, i) => Object.fromEntries(CELLS.map(([k]) => [k, k === 'english' || !(k === 'pos' ? NO_POS : PRINTED).has(i + 1) ? r[k].text : '']))), zh: cuts.map((c) => c.zh.toDataURL('image/jpeg', 0.88)) });
    say(''); drawScore();
  } catch (e) { trouble(e); for (const b of $('rows').querySelectorAll('input')) b.disabled = false; }
  $('done').disabled = $('again').disabled = false;
};

// Each meaning whose Chinese is in doubt, with the points that wait for it.
function doubts() {
  const words = new Map();
  for (const f of graded.flags) {
    const sense = graded.items[f.n - 1].senses.find((s) => s.i === f.sense); if (!sense) continue;
    const key = `${f.n}|${f.sense}`; if (!words.has(key)) words.set(key, { n: f.n, text: sense.text, points: sense.points, flags: [] });
    words.get(key).flags.push(f);
  }
  return [...words.values()];
}
// End of the exam: marks only. No answers, no marks per question, nothing about which character is in doubt.
function drawScore() {
  choices = doubts();
  const all = graded.items.reduce((a, it) => a + it.got.english + it.got.pos + it.got.chinese, 0), wait = choices.reduce((a, c) => a + c.points, 0);
  $('sure').textContent = show2(all - wait); $('waiting').hidden = !choices.length;
  const list = [...new Set(choices.map((c) => c.n))], blind = new Set(choices.filter((c) => c.flags.some((f) => f.unread)).map((c) => c.n));
  $('waitSay').textContent = `有 ${list.length} 題的中文還不確定，確認後最多再加 ${show2(wait)} 分。`;
  $('waitList').replaceChildren(...list.map((n) => el('li', { textContent: `第 ${n} 題${blind.has(n) ? '：看不清楚' : ''}` })));
  show('score');
}
$('home').onclick = () => drawChars();
// One card for each doubtful word. The student's own writing is next to the printed word.
function drawChars() {
  if (!choices.length) return drawResult();
  $('cards').replaceChildren(...choices.map((w) => {
    const chars = [...new Set(w.flags.map((f) => f.char).filter(Boolean))], looks = w.flags.filter((f) => f.written).map((f) => `「${f.char}」像「${f.written}」`).join('、');
    const model = el('div', { className: 'model' }, ...[...w.text].map((c) => (chars.includes(c) ? el('mark', { textContent: c }) : c)));
    const pick = el('div', { className: 'pick' }, ...[['same', '一樣，我寫對了'], ['different', '不一樣，我寫錯了'], ['teacher', '請老師看']].map(([value, label]) => {
      const b = el('button', { type: 'button', className: 'plain', textContent: label }); b.setAttribute('aria-pressed', 'false');
      b.onclick = () => { w.choice = value; for (const x of pick.children) x.setAttribute('aria-pressed', String(x === b)); $('finish').disabled = choices.some((c) => !c.choice); };
      return b;
    }));
    const copy = el('canvas', { width: cuts[w.n - 1].zh.width, height: cuts[w.n - 1].zh.height }); copy.getContext('2d').drawImage(cuts[w.n - 1].zh, 0, 0);
    return el('li', {}, el('div', { className: 'pair' }, el('figure', {}, el('figcaption', { textContent: `第 ${w.n} 題，你寫的` }), inkOnly(copy)), el('figure', {}, el('figcaption', { textContent: '標準字' }), model)),
      el('p', { className: 'ask', textContent: chars.length ? `看黃色的「${chars.join('」「')}」，筆畫和部件一樣嗎？${looks ? `AI 覺得你寫的${looks}。` : ''}` : 'AI 看不清楚這一格。你寫的是這個字嗎？' }), pick);
  }));
  $('finish').disabled = true; show('chars');
}
// Cuts the empty paper off the right side, so the writing is shown large.
function inkOnly(c) {
  const { width: w, height: h } = c, px = c.getContext('2d').getImageData(0, 0, w, h).data; let last = Math.min(w, 260), gap = 0, begun = false;
  for (let x = 6; x < w; x++) {
    const v = []; for (let y = Math.round(h * 0.2); y < h * 0.8; y++) v.push(px[(y * w + x) * 4 + 1]);
    const paper = [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.75)], dark = v.filter((g) => g < paper - 45).length;
    if (dark > 1) { begun = true; gap = 0; last = x + 20; } else if (begun && ++gap > h * 1.1) break; // far-off practice writing is left out
  }
  const out = el('canvas', { width: Math.min(w, last), height: h }); out.getContext('2d').drawImage(c, 0, 0); return out;
}
$('finish').onclick = () => drawResult();

const show2 = (n) => String(Math.round(n * 100) / 100);
function drawResult() {
  const look = [];
  let total = 0;
  $('items').replaceChildren(...graded.items.map((it) => {
    const got = { ...it.got }, notes = [...it.teacher]; let zh = it.wrote.chinese; // a reading may show the right word where the ink does not
    for (const w of choices.filter((c) => c.n === it.n)) {
      const chars = w.flags.map((f) => f.char ? `「${f.char}」${f.written ? `（像「${f.written}」）` : ''}` : '（AI 看不清楚）').join('、');
      if (w.choice === 'different') { got.chinese -= w.points; for (const f of w.flags) if (f.written) zh = zh.replaceAll(f.char, f.written); }
      else if (w.choice === 'teacher') notes.push(`學生請老師看中文${chars}，先算對`);
      else if (w.flags.some((f) => f.strong)) notes.push(`AI 兩次都覺得${chars}寫錯，學生說沒錯，先算對`);
      else if (w.flags.some((f) => f.unread)) notes.push('中文 AI 看不清楚，學生說寫對了，先算對');
    }
    if (got.chinese < 0.02) got.chinese = 0; // three meanings: the shares do not add up exactly
    for (const n of notes) look.push(`第 ${it.n} 題　${n}`);
    const sum = got.english + got.pos + got.chinese, full = it.max.english + it.max.pos + it.max.chinese; total += sum;
    const cell = (key) => el('td', { className: got[key] === it.max[key] ? '' : got[key] ? 'half' : 'no', textContent: (key === 'chinese' ? zh : it.wrote[key]) || (key !== 'english' && (!it.max[key] || (key === 'chinese' && it.given)) ? '（題目有印）' : '（空白）') });
    const pos = cell('pos'); if (it.why) pos.append(el('div', { className: 'small', textContent: it.why }));
    return el('tr', {}, el('td', { textContent: it.n }), cell('english'), pos, cell('chinese'), el('td', { className: 'answer', textContent: sum === full ? '' : `${it.answer.english} ${it.answer.pos} ${it.answer.chinese}` }), el('td', { className: 'pts', textContent: `${show2(sum)} / ${full}` }));
  }));
  $('total').textContent = show2(total);
  $('teacher').hidden = !look.length; $('teacherList').replaceChildren(...look.map((t) => el('li', { textContent: t })));
  show('result');
}
$('next').onclick = $('next2').onclick = () => { cuts = readings = chinese = graded = choices = null; say(''); show('shoot'); };
