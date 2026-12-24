const $ = (id) => document.getElementById(id);
const KEY = 'word-finder-teacher-code';
const RANGES = [['最近 50 分', '50'], ['今天', 'day'], ['最近 7 天', 'week']];
const VIEWS = [['看學生', 'seat'], ['看單字', 'word'], ['看時間', 'time'], ['看寫作', 'writing']];
const FEATURES = [['整個工具', 'tool'], ['英翻中', 'english'], ['Daily Affirmation', 'affirmation'], ['Movie Poster', 'poster']];
let features = null; // class -> open features, once the server has answered
let writing = { drafts: [], turns: [] };
let code = null;
let cls = CONFIG.classes[0];
let range = 'day';
let view = 'seat';
let rows = [];
let ticket = 0;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
function since() {
  const d = new Date();
  if (range === '50') return new Date(d - 50 * 60000);
  d.setHours(0, 0, 0, 0);
  if (range === 'week') d.setDate(d.getDate() - 6);
  return d;
}
const hhmm = (t) => new Date(t).toLocaleString('zh-TW', range === 'week'
  ? { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }
  : { hour: '2-digit', minute: '2-digit', hour12: false });
const kind = (r) => (r.found ? '' : (r.result || '').includes('不雅') ? '不雅' : (r.result || '').includes('擋下') ? '擋下' : '查不到');

function buttons(id, items, get, set) {
  $(id).replaceChildren(...items.map(([label, value]) => {
    const b = el('button', '', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(get() === value));
    b.onclick = () => { set(value); drawControls(); };
    return b;
  }));
}
function drawControls() {
  buttons('cls', CONFIG.classes.map((c) => [c, c]), () => cls, (v) => { cls = v; load(true); });
  buttons('range', RANGES, () => range, (v) => { range = v; load(true); });
  buttons('view', VIEWS, () => view, (v) => { view = v; if (v === 'writing') load(true); else draw(); });
}
function drawFeatures() {
  if (!features) { $('features').replaceChildren(); return; }
  $('features').replaceChildren(table(['班級', ...FEATURES.map(([label]) => label)], CONFIG.classes.map((c) => [c, ...FEATURES.map(([label, name]) => {
    const on = (features[c] || []).includes(name);
    const b = el('button', 'switch', on ? '開啟中' : '已關閉');
    b.type = 'button';
    b.setAttribute('role', 'switch');
    b.setAttribute('aria-checked', String(on));
    b.setAttribute('aria-label', `${c} 班 ${label}`);
    b.onclick = async () => {
      b.disabled = true;
      try {
        await rpc('teacher_set_feature', { p_code: code, p_class: c, p_feature: name, p_on: !on });
        features[c] = (features[c] || []).filter((x) => x !== name).concat(on ? [] : name);
        $('featureState').textContent = `${c} 班已${on ? '關閉' : '開啟'} ${label}，學生頁約 20 秒內會自動更新。`;
      } catch { $('featureState').textContent = `${c} 班的 ${label} 沒有切換成功，請再按一次。`; }
      drawFeatures();
    };
    return [b];
  })])));
}
async function loadFeatures() {
  try { features = (await rpc('teacher_features', { p_code: code })) || {}; }
  catch { if (!features) $('featureState').textContent = '功能開關沒有讀到，請重新整理網頁。'; return; }
  drawFeatures();
}
// An English lookup is saved as "[英翻中] full query = result".
const enParts = (r) => (r.result || '').match(/^\[英翻中\] (.+?) = (.*)$/s);
const asked = (r) => enParts(r)?.[1] || r.query;
const seen = (r) => (r.found ? (enParts(r)?.[2] ?? r.result).replace('[拆詞] ', '') : '');
function word(r, n) {
  const s = el('span', 'w');
  s.append(el('span', r.found ? '' : 'bad', asked(r)));
  const extra = [n > 1 ? `×${n}` : '', kind(r)].filter(Boolean).join(' ');
  if (extra) s.append(' ', el('small', '', extra));
  return s;
}
function table(head, body) {
  const t = el('table'), h = el('tr');
  head.forEach((x) => h.append(el('th', '', x)));
  const thead = el('thead'), tbody = el('tbody');
  thead.append(h);
  body.forEach((cells) => {
    const tr = el('tr');
    cells.forEach((c) => {
      const td = el('td', typeof c === 'object' ? '' : 'num');
      if (Array.isArray(c)) td.append(...c); else td.append(c);
      tr.append(td);
    });
    tbody.append(tr);
  });
  t.append(thead, tbody);
  return t;
}
function group(list, key) {
  const m = new Map();
  list.forEach((r) => { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
  return m;
}
const IDEA_LABELS = { where: '逃去哪裡', who: '遇到誰', problem: '困難', malcolm: 'Malcolm', how: '怎麼當上國王' };
function draftText(d) {
  if (d.task === 'affirmation') return d.data.text || '';
  const ideas = Object.entries(IDEA_LABELS).filter(([k]) => d.data.ideas?.[k]).map(([k, zh]) => `${zh}：${d.data.ideas[k]}`);
  const text = ['title', 'genre', 'setting', 'characters', 'plot', 'ending'].filter((k) => d.data[k]).map((k) => `${k[0].toUpperCase() + k.slice(1)}: ${d.data[k]}`);
  return [...ideas, ...text].join('\n');
}
function turnText(t) {
  const a = t.reply || {};
  const say = t.kind === 'idea' ? [a.praise, a.question, ...(a.directions || []).map((x) => '・' + x)]
    : [...(a.good || []).map((g) => `好：${g.quote}（${g.why}）`), ...(a.fixes || []).map((f) => `改 ${f.code}：${f.quote || '缺少這部分'} ${f.note}`), a.think];
  return `${hhmm(t.created_at)} ${t.kind === 'idea' ? 'AI 提問' : 'AI 檢查'}\n` + say.filter(Boolean).join('\n');
}
const FLAG = { concern: '請關心這位學生', off_topic: '內容離題或不雅' };
function drawWriting() {
  if (!writing.drafts.length) { $('table').replaceChildren(el('p', '', '這段時間還沒有寫作紀錄。')); return; }
  $('table').replaceChildren(table(['座號', '任務', '寫了什麼', 'AI 對話'], writing.drafts.map((d) => {
    const turns = d.task === 'poster' ? writing.turns.filter((t) => t.seat === d.seat) : [];
    const cell = [];
    turns.filter((t) => FLAG[t.reply?.flag]).forEach((t) => cell.push(el('p', 'bad', `${hhmm(t.created_at)} ${FLAG[t.reply.flag]}`), el('div', 'pre', t.text)));
    if (turns.length) {
      const box = el('details'); box.append(el('summary', '', `${turns.length} 次`));
      turns.forEach((t) => box.append(el('div', 'pre turn', turnText(t))));
      cell.push(box);
    }
    return [String(d.seat), [d.task === 'affirmation' ? 'Affirmation' : 'Movie Poster'], [el('div', 'pre', draftText(d))], cell];
  })));
}
function draw() {
  if (view === 'writing') { drawWriting(); return; }
  if (!rows.length) { $('table').replaceChildren(el('p', '', '這段時間還沒有查詢紀錄。')); return; }
  let t;
  if (view === 'seat') {
    t = table(['座號', '次數', '查了什麼'], [...group(rows, (r) => r.seat)].sort((a, b) => a[0] - b[0])
      .map(([seat, list]) => [String(seat), String(list.length),
        [...group([...list].reverse(), asked)].map(([, same]) => word(same[0], same.length))]));
  } else if (view === 'word') {
    t = table(['單字或片語', '人數', '次數', '座號'], [...group(rows, asked)]
      .map(([, list]) => ({ list, seats: [...new Set(list.map((r) => r.seat))].sort((a, b) => a - b) }))
      .sort((a, b) => b.seats.length - a.seats.length || b.list.length - a.list.length)
      .map(({ list, seats }) => [[word(list[0], 1)], String(seats.length), String(list.length), seats.join('、')]));
  } else {
    t = table(['時間', '座號', '查了什麼', '看到的結果'], rows.map((r) => [hhmm(r.created_at), String(r.seat), [word(r, 1)], [seen(r)]]));
  }
  $('table').replaceChildren(t);
}
async function load(clear) {
  const mine = ++ticket;
  if (clear) { rows = []; $('table').replaceChildren(); $('state').textContent = '讀取中…'; }
  try {
    const data = await rpc('teacher_lookups', { p_code: code, p_class: cls, p_from: since().toISOString() });
    if (view === 'writing') writing = await rpc('teacher_writing', { p_code: code, p_class: cls, p_from: since().toISOString() });
    if (mine !== ticket) return true;
    rows = data || [];
    const seats = new Set(rows.map((r) => r.seat)).size;
    $('state').textContent = `${cls} 班：${seats} 人查過，共 ${rows.length} 次。${new Date().toLocaleTimeString('zh-TW', { hour12: false })} 更新，每 10 秒自動更新。`;
    draw();
    return true;
  } catch (e) {
    if (mine !== ticket) return false;
    if (e.detail && e.detail.code === '28000') { signOut('密碼不對，請再輸入一次。'); return false; }
    $('state').textContent = '現在連不上，10 秒後自動再試。';
    return false;
  }
}
function signOut(msg) {
  code = null; rows = []; features = null; drawFeatures();
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
  toggleChange(false);
  $('code').value = '';
  $('board').hidden = true; $('gate').hidden = false; $('gateError').textContent = msg || '';
}
async function enter() {
  $('gate').hidden = true; $('board').hidden = false; drawControls();
  if (!(await load(true))) return false;
  await loadFeatures();
  return true;
}
$('gateForm').onsubmit = async (e) => {
  e.preventDefault();
  code = $('code').value.trim();
  if (!code) return;
  if (await enter()) { try { localStorage.setItem(KEY, code); } catch { /* private mode */ } }
};
$('out').onclick = () => signOut();
function toggleChange(open) {
  $('changeForm').hidden = !open;
  $('change').setAttribute('aria-expanded', String(open));
  $('new1').value = ''; $('new2').value = ''; $('changeError').textContent = '';
  if (open) $('new1').focus();
}
$('change').onclick = () => toggleChange($('changeForm').hidden);
$('changeForm').onsubmit = async (e) => {
  e.preventDefault();
  const next = $('new1').value.trim();
  if (next.length < 6) { $('changeError').textContent = '新密碼至少要 6 個字。'; return; }
  if (next !== $('new2').value.trim()) { $('changeError').textContent = '兩次輸入的密碼不一樣。'; return; }
  try {
    await rpc('teacher_change_code', { p_code: code, p_new: next });
    code = next;
    try { localStorage.setItem(KEY, code); } catch { /* private mode */ }
    toggleChange(false);
    $('state').textContent = '密碼已更新，下次請用新密碼。';
  } catch { $('changeError').textContent = '沒有改成功，請再試一次。'; }
};
$('csv').onclick = () => {
  const safe = (v) => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const lines = [['時間', '班級', '座號', '查詢', '結果'], ...rows.map((r) => [new Date(r.created_at).toLocaleString('zh-TW', { hour12: false }), r.class_code, r.seat, asked(r), r.result])];
  const a = el('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(safe).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = `查詞紀錄_${cls}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
setInterval(() => { if (code && !document.hidden && !document.querySelector('details[open]')) load(false); }, 10000);
document.addEventListener('visibilitychange', () => { if (code && !document.hidden) loadFeatures(); });
try { code = localStorage.getItem(KEY); } catch { /* private mode */ }
if (code) enter(); else $('gate').hidden = false;
