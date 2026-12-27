const API = 'https://keeivmcunyygkgnnpyus.supabase.co/functions/v1/sentence-scan';
const MAX_SIDE = 3600; // keeps an iPad photo sharp without running out of memory
const $ = (id) => document.getElementById(id);
let QUIZ = Student.quiz; // with a quiz the page also grades
const who = () => (Student.me ? { token: Student.me.token, quiz: QUIZ } : { code, quiz: QUIZ });
let code = '', photo = null, corners = null, reading = null;
let fixing = null; // { id, todo, before } while the student sends the blue-pen corrections

function show(name) { for (const s of ['gate', 'login', 'choose', 'closed', 'shoot', 'check', 'result', 'scored', 'demo', 'marks']) $(s).hidden = s !== name; }
function say(text, bad) { $('status').textContent = text || ''; $('status').className = bad ? 'bad' : ''; }

function enter(value) {
  code = value.trim();
  try { if (code) sessionStorage.setItem('scan-code', code); } catch {}
  show(code ? 'shoot' : 'gate');
}
function setQuiz(key, title = QUIZZES[key].title) { QUIZ = Student.quiz = key; $('title').textContent = document.title = title; }
if (QUIZ) setQuiz(QUIZ, Student.title);
const fail = (word) => { if (word === 'signin') Student.out('登入時間到了，請再登入一次。'); else if (word === 'closed') show('closed'); };
{
  const fromLink = decodeURIComponent((location.hash.match(/k=([^&]+)/) || [])[1] || '');
  let kept = ''; try { kept = sessionStorage.getItem('scan-code') || ''; } catch {}
  // A quiz link without a test code is the student page: PIN sign-in, and the marks go to the teacher.
  if (Student.quiz && !fromLink) Student.start(); else enter(fromLink || kept);
}
function startFix(info) { fixing = info; shootText(); say(''); show('shoot'); scrollTo(0, 0); }
function shootText() { $('shootSay').hidden = Boolean(fixing); $('shootFix').hidden = $('toHints').hidden = !fixing; }
$('toHints').onclick = () => { fixing = null; shootText(); say(''); show('marks'); scrollTo(0, 0); };
$('gateForm').onsubmit = (e) => { e.preventDefault(); enter($('code').value); };

async function load(file) {
  if (!file) return;
  say('照片處理中…');
  try {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
    photo = document.createElement('canvas');
    photo.width = Math.round(img.width * k); photo.height = Math.round(img.height * k);
    photo.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, photo.width, photo.height);
  } catch { say('這張照片打不開，請重拍一張。', true); return; }
  corners = Scan.findCorners(photo, fixing ? 'right' : 'left');
  const ok = Boolean(corners);
  if (!ok) { const w = photo.width, h = photo.height; corners = [[.12, .1], [.88, .1], [.88, .9], [.12, .9]].map(([x, y]) => ({ x: x * w, y: y * h })); }
  $('checkSay').textContent = ok ? '四個圓圈都在 ■ 上面嗎？沒對準就用手指拖過去。' : '找不到四個 ■。請重拍，或用手指把四個圓圈拖到 ■ 上面。';
  drawCheck();
  const tall = Math.hypot(corners[0].x - corners[3].x, corners[0].y - corners[3].y);
  say(ok && tall < 1300 ? '紙在照片裡有點小，靠近一點重拍會認得更準。' : '', true);
}
for (const id of ['camera', 'album']) $(id).onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; load(f); };

function drawCheck() {
  show('check');
  const view = $('photo'), k = Math.min(1, 1400 / Math.max(photo.width, photo.height));
  view.width = Math.round(photo.width * k); view.height = Math.round(photo.height * k);
  view.getContext('2d').drawImage(photo, 0, 0, view.width, view.height);
  $('quad').setAttribute('viewBox', `0 0 ${photo.width} ${photo.height}`);
  $('quad').setAttribute('preserveAspectRatio', 'none');
  $('stage').querySelectorAll('.grip').forEach((n) => n.remove());
  const place = () => $('quad').firstElementChild.setAttribute('points', corners.map((p) => `${p.x},${p.y}`).join(' '));
  corners.forEach((p, i) => {
    const g = document.createElement('button');
    g.type = 'button'; g.className = 'grip'; g.setAttribute('aria-label', `第 ${i + 1} 個角`);
    const put = () => { g.style.left = `${p.x / photo.width * 100}%`; g.style.top = `${p.y / photo.height * 100}%`; place(); };
    g.onpointerdown = (e) => g.setPointerCapture(e.pointerId);
    g.onpointermove = (e) => {
      if (!g.hasPointerCapture(e.pointerId)) return;
      const box = $('stage').getBoundingClientRect();
      p.x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * photo.width;
      p.y = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)) * photo.height;
      put();
    };
    put(); $('stage').append(g);
  });
}
$('again').onclick = $('again3').onclick = () => { say(''); show('shoot'); };

const ERRORS = {
  code: '測試碼不對，請用老師給的連結重新打開。', not_ready: 'AI 金鑰還沒設定好，請告訴老師。',
  input: '照片格式有問題，請重拍一張。', busy: 'AI 現在很忙，請等一分鐘再試。',
  signin: '登入時間到了，請再登入一次。', closed: '老師現在沒有開放這份測驗。', limit: '今天拍太多次了，請找老師幫忙。', done: '你已經交過了。請重新整理這一頁。',
};
async function read() {
  $('read').disabled = true;
  say('AI 認字中，大約需要半分鐘…');
  try {
    const flat = Scan.flatten(photo, corners), rows = Scan.findRows(flat), cuts = Scan.cutRows(flat, rows);
    if (!rows.found) throw new Error('grid');
    const began = performance.now();
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...who(), ...(fixing?.id ? { fix: fixing.id } : {}), boxes: cuts.map((c) => c.toDataURL('image/jpeg', 0.9)) }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'network');
    reading = { id: data.id, cuts, lines: data.lines, usage: data.usage, model: data.model, seconds: (performance.now() - began) / 1000 };
    const wrongSide = fixing && sameAsBefore();
    if (wrongSide) { show('shoot'); say(wrongSide, true); } else { drawResult(); say(''); }
  } catch (e) {
    say(e.message === 'grid' ? '找不到作答的格線。請確認四個圓圈都在 ■ 上面，或重拍一張。' : ERRORS[e.message] || '沒有連上 AI，請檢查網路再試一次。', true);
    fail(e.message);
  }
  $('read').disabled = false;
}
$('read').onclick = read;

// The left half photographed again, or a right half with nothing in it. The second time the student's word is taken.
function sameAsBefore() {
  const plain = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, ''), now = fixing.todo.map((n) => plain(reading.lines[n - 1].text));
  const old = fixing.todo.map((n) => plain(fixing.before[n - 1]));
  if (now.every((t) => !t)) return '右邊的訂正欄還沒有字。用藍筆寫好錯的句子，再拍一次。';
  const same = now.filter((t, i) => t && t === old[i]).length;
  if (fixing.warned || same < now.filter(Boolean).length * 0.7) return '';
  fixing.warned = true;
  return '這些句子和考試時一樣。請拍紙的「右邊」，拍藍筆改過的句子。';
}

const fit = (box) => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 4}px`; };
function drawResult() {
  show('result'); $('report').hidden = true;
  $('done').textContent = QUIZ ? (fixing ? '核對完了，看結果' : '核對完了，看分數') : '核對完了，看結果';
  $('rows').replaceChildren(...reading.cuts.flatMap((cut, i) => {
    if (fixing && !fixing.todo.includes(i + 1)) return [];
    const li = document.createElement('li'), n = document.createElement('b'), box = document.createElement('textarea'), line = reading.lines[i];
    n.textContent = i + 1;
    Object.assign(box, { rows: 1, value: line.text, spellcheck: false, autocomplete: 'off' });
    box.setAttribute('autocorrect', 'off'); box.setAttribute('autocapitalize', 'off'); box.setAttribute('aria-label', `第 ${i + 1} 題`);
    box.oninput = () => { fit(box); box.classList.toggle('changed', box.value !== line.text); $('report').hidden = true; };
    box.dataset.n = i + 1;
    li.append(n, cut, box);
    return [li];
  }));
  $('rows').querySelectorAll('textarea').forEach(fit);
  scrollTo(0, 0);
}

let summary = '';
async function doneFix() {
  const boxes = [...$('rows').querySelectorAll('textarea')], empty = boxes.filter((b) => !b.value.trim()).map((b) => b.dataset.n);
  if (empty.length && fixing.empty !== empty.join()) { fixing.empty = empty.join(); return say(`第 ${empty.join('、')} 題還沒有寫。寫好再按「重拍」；真的不會寫，就再按一次「看結果」。`, true); }
  const lines = Array(10).fill(''); for (const b of boxes) lines[b.dataset.n - 1] = b.value;
  $('done').disabled = true; say('AI 檢查中，大約需要 10 秒…');
  try { await Grade.sendFix(who(), lines); fixing = null; shootText(); say(''); }
  catch (e) { say(ERRORS[e.message] || '沒有連上 AI，請檢查網路，再按一次「看結果」。', true); fail(e.message); }
  $('done').disabled = false;
}
$('done').onclick = async () => {
  if (fixing) return doneFix();
  const rows = [...$('rows').querySelectorAll('textarea')].map((b, i) => ({ paper: b.value, ai: reading.lines[i].text }));
  const s = Score.sheet(rows), pct = s.total ? Math.round(s.right / s.total * 1000) / 10 : 0;
  $('headline').textContent = `AI 認對 ${s.right} / ${s.total} 個字（${pct}%）`;
  $('detail').textContent = `${s.rows} 句裡有 ${s.same} 句完全一樣。大小寫和標點也算在內。用時 ${reading.seconds.toFixed(0)} 秒。`;
  $('wrong').replaceChildren(...s.wrong.map((w) => { const li = document.createElement('li'); li.textContent = `第 ${w.n} 題：紙上寫「${w.paper ?? '（沒有這個字）'}」，AI 認成「${w.ai ?? '（漏掉）'}」`; return li; }));
  summary = [$('headline').textContent, $('detail').textContent, ...[...$('wrong').children].map((n) => n.textContent),
    `模型 ${reading.model}，用量 ${reading.usage.input}＋${reading.usage.output}`, ...rows.map((r, i) => `${i + 1}. 紙上：${r.paper}\n   AI：${r.ai}`)].join('\n');
  if (QUIZ) {
    $('done').disabled = true; say('AI 批改中，大約需要 10 到 20 秒…');
    try { await Grade.run({ ...who(), id: reading.id }, rows, reading.cuts); $('readingText').textContent = summary; show('scored'); say(''); scrollTo(0, 0); }
    catch (e) { say(ERRORS[e.message] || '沒有連上 AI，請檢查網路，再按一次「看分數」。', true); fail(e.message); }
    $('done').disabled = false;
    return;
  }
  $('report').hidden = false; $('report').scrollIntoView({ behavior: 'smooth' });
};
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(summary); say('已複製，可以貼到對話裡。'); } catch { say('沒有複製成功，請用截圖。', true); } };
$('next').onclick = $('another').onclick = () => { photo = corners = reading = fixing = null; shootText(); say(''); if (Student.me) Student.home(); else show('shoot'); scrollTo(0, 0); };
