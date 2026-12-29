'use strict';
// Scores and names come only after sign-in, from the edge function "gradebook" (Supabase nwgmaejtmsktdxatlsei). The server works every score out again before it writes.
const API = 'https://nwgmaejtmsktdxatlsei.supabase.co/functions/v1/gradebook', KEY = 'gradebook-token';
const CLASSES = ['801', '816', '905', '912'], STATES = { ready: '可以登記', new: '有新分數', check: '請核對', done: '已登記' };
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const say = (text, bad) => { $('say').textContent = text; $('say').className = bad ? 'bad' : ''; };
let token = null, data = null, cls = '全部', now = null, turn = 0;
const paste = { cls: '801', text: '' };

async function call(body) {
  let res, out;
  try { res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, token }) }); out = await res.json(); } catch { throw new Error('現在連不上，請稍後再試。'); }
  if (res.status === 401 && body.action !== 'login') signOut();
  if (!res.ok) throw new Error(out.error || '目前讀不到成績，請稍後再試。');
  return out;
}
function signOut() { token = null; data = now = null; try { sessionStorage.removeItem(KEY); } catch {} $('board').hidden = $('out').hidden = true; $('gate').hidden = false; $('code').value = ''; $('list').replaceChildren(); $('panel').replaceChildren(); }

async function load(period) {
  say('讀取成績中，大約 10 秒…'); $('again').disabled = $('period').disabled = true;
  try {
    data = await call({ action: 'overview', period });
    $('period').value = data.period; $('gate').hidden = true; $('board').hidden = $('out').hidden = false; say('');
    const same = now?.row && data.rows.find((r) => r.id === now.row.id);
    drawList();
    if (now?.paste) openPaste(); else open(same ?? data.rows.find((r) => r.state !== 'done' && (cls === '全部' || r.classCode === cls)));
  } catch (e) { say(e.message, true); }
  $('again').disabled = $('period').disabled = false;
}

const day = (at) => at ? new Date(at).toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric' }) : '';
function about(r) {
  const to = r.header ? `「${r.header}」` : data.connected.sheet ? '欄位要自己選' : '';
  if (r.counts) {
    const more = r.units.filter((u) => !r.before.includes(u) && r.counts[u]).map((u) => `U${u} 已有 ${r.counts[u]} 位有紀錄`);
    return [to, r.before.length ? `目前算 ${r.before.map((u) => `U${u}`).join('＋')}` : `${r.count} 位`, r.changed && r.before.length ? `${r.changed} 位分數不同` : '', ...(r.before.length ? more : [])];
  }
  return [to, r.state === 'new' ? `${r.changed} 位要更新` : `${r.count} 位`, r.state === 'done' && r.at ? `${day(r.at)} 登記` : ''];
}
function drawList() {
  $('tabs').replaceChildren(...['全部', ...CLASSES].map((c) => { const b = el('button', { type: 'button', textContent: c, onclick: () => { cls = c; drawList(); } }); b.setAttribute('aria-pressed', c === cls); return b; }));
  const warn = [...data.problems];
  if (!data.connected.sheet) warn.push('還沒連接成績表，所以現在只看得到清單，不能預覽；單字大師也要連接後才會出現。');
  if (!data.connected.coach) warn.push('還沒連接朗讀教練，所以看不到口說成績。');
  $('warn').replaceChildren(...warn.map((text) => el('p', { className: 'warn', textContent: text })));
  const item = (on, title, text, label, go) => el('li', { className: on ? 'on' : '' }, el('div', {}, el('b', { textContent: title }), el('small', { textContent: text })), el('button', { type: 'button', textContent: label, onclick: go }));
  const rows = data.rows.filter((r) => cls === '全部' || r.classCode === cls), blocks = [];
  for (const [state, name] of Object.entries(STATES)) {
    const part = rows.filter((r) => r.state === state);
    if (part.length) blocks.push(el('h3', { textContent: `${name}（${part.length}）` }), el('ul', {}, ...part.map((r) => item(now?.row?.id === r.id, `${r.classCode}　${r.title}`, about(r).filter(Boolean).join('・'), state === 'done' ? '查看' : '預覽', () => { open(r); if (innerWidth <= 760) $('panel').scrollIntoView(); }))));
  }
  if (!rows.length) blocks.push(el('p', { className: 'note', textContent: '這裡目前沒有成績。' }));
  $('list').replaceChildren(...blocks, el('h3', { textContent: '其他成績' }), el('ul', {}, item(now?.paste, '貼上座號和分數', '大卷、習作等沒有網站紀錄的成績', '開啟', () => { openPaste(); if (innerWidth <= 760) $('panel').scrollIntoView(); })));
}

const columnPicker = (classCode, column, onchange) => {
  const s = el('select', { id: 'col', onchange: () => onchange(s.value) }, el('option', { value: '', textContent: '請選擇欄位' }),
    ...(data.columns[classCode] ?? []).map((c) => el('option', { value: c.column, textContent: `${c.column} 欄｜${c.header}${c.group ? `（${c.group}）` : ''}${c.filled ? `・已有 ${c.filled} 筆` : '・空白'}` })));
  s.value = column; return [el('label', { htmlFor: 'col', textContent: `寫入「${data.tabs[classCode]}」的欄位` }), s];
};
function open(r) {
  if (!r) { now = null; $('panel').replaceChildren(el('h2', { textContent: '請從清單選一筆成績' })); return drawList(); }
  now = { row: r, column: r.column, request: structuredClone(r.request) }; drawList(); draw();
}
function draw() {
  const { row: r, request } = now, parts = [el('h2', { textContent: `${r.classCode}　${r.title}` })];
  if (data.connected.sheet) parts.push(...columnPicker(r.classCode, now.column, (v) => { now.column = v; look(); }));
  if (r.counts) {
    const box = (u) => { const i = el('input', { type: 'checkbox', id: `u${u}`, checked: request.units.includes(u), disabled: !r.counts[u], onchange: () => {
      const next = r.units.filter((x) => x === u ? i.checked : request.units.includes(x));
      if (next.length) { request.units = next; look(); } else i.checked = true;
    } }); return el('label', {}, i, `U${u}（${r.counts[u] ?? 0} 位有紀錄）`); };
    parts.push(el('label', { textContent: '這次計算哪些單元' }), el('div', { className: 'units' }, ...r.units.map(box)), el('p', { className: 'note', textContent: '新單元等全班完成再勾；沒做的活動算 0 分。' }));
  }
  $('panel').replaceChildren(...parts, el('div', { id: 'result' })); look();
}
async function look() {
  const my = ++turn, box = $('result');
  const { classCode, request, column } = now.paste ? { classCode: paste.cls, request: now.request, column: now.column } : { classCode: now.row.classCode, request: now.request, column: now.column };
  const notes = (list) => list.map((text) => el('p', { className: 'note', textContent: text }));
  if (!data.connected.sheet) return box.replaceChildren(...notes(now.row?.notes ?? []), el('p', { className: 'sum', textContent: now.row ? `${now.row.count} 位有分數。連接成績表後就能預覽。` : '連接成績表後就能預覽。' }));
  const header = data.columns[classCode]?.find((c) => c.column === column)?.header;
  if (!header || !request) return box.replaceChildren(el('p', { className: 'note', textContent: request ? '請先選擇要寫入的欄位。' : '' }));
  box.replaceChildren(el('p', { className: 'sum', textContent: '讀取成績表中…' }));
  try {
    const out = await call({ action: 'preview', classCode, period: data.period, column, header, request });
    if (my !== turn) return;
    const n = (s) => out.plan.filter((x) => x.status === s).length, detail = out.plan.some((x) => x.detail);
    const TEXT = { write: '將寫入', same: '已是這個分數', conflict: '已有不同分數', 'no-score': '沒有成績，保留原樣', 'no-row': '成績表沒有這個座號的姓名，不寫入' };
    const LOOK = { write: '', same: 'mute', conflict: 'bad', 'no-score': 'mute', 'no-row': 'bad' };
    const td = (text, className = '') => el('td', { textContent: text, className });
    box.replaceChildren(
      el('p', { className: 'sum' }, el('mark', { textContent: `可寫入 ${n('write')} 筆` }), ...(n('conflict') ? [' ', el('span', { className: 'bad', textContent: `${n('conflict')} 筆已有不同分數` })] : [])),
      el('p', { className: 'note', textContent: `已相同 ${n('same')} 筆・沒有成績 ${n('no-score')} 筆` }), ...notes(out.notes),
      el('div', { className: 'box' }, el('table', {}, el('thead', {}, el('tr', {}, ...['座號', '姓名', '成績表現在', '新分數', ...(detail ? ['明細'] : []), '說明'].map((t) => el('th', { textContent: t })))),
        el('tbody', {}, ...out.plan.map((x) => el('tr', {}, td(x.seat), td(x.name || '—'), td(x.current || '空白'), td(x.score ?? '—', 'n'), ...(detail ? [td(x.detail, 'mute')] : []), td((x.zero && x.status !== 'no-score' ? '沒有紀錄（算 0 分）・' : '') + TEXT[x.status], LOOK[x.status])))))),
      writeBox({ classCode, period: data.period, column, header, request }, out.plan, () => my === turn));
  } catch (e) { if (my === turn) box.replaceChildren(el('p', { className: 'bad', textContent: e.message })); }
}

// Two presses to write. The server works the scores out again and stops if they are not the ones shown here.
function writeBox(target, plan, current) {
  const box = el('div', { className: 'write' }), blank = plan.filter((x) => x.status === 'write'), other = plan.filter((x) => x.status === 'conflict');
  if (!data.writes) return box;
  if (!blank.length && !other.length) { box.append(el('p', { className: 'note', textContent: '沒有要寫入的分數。' })); return box; }
  let overwrite = false;
  const cells = () => plan.filter((x) => x.status === 'write' || (overwrite && x.status === 'conflict'));
  const lower = () => cells().filter((x) => x.status === 'conflict' && x.score < Number(x.current)).length;
  const ask = () => {
    const n = cells().length, parts = [];
    if (other.length) {
      const i = el('input', { type: 'checkbox', id: 'over', checked: overwrite, onchange: () => { overwrite = i.checked; ask(); $('over').focus(); } });
      parts.push(el('div', { className: 'units' }, el('label', {}, i, `已有不同分數的 ${other.length} 筆，也用新分數更新`)));
      if (lower()) parts.push(el('p', { className: 'bad', textContent: `其中 ${lower()} 位的分數會變低，請先看表格。` }));
    }
    if (n) parts.push(el('button', { type: 'button', className: 'go', textContent: `寫入這 ${n} 筆`, onclick: confirm }));
    box.replaceChildren(...parts);
  };
  const confirm = () => {
    const n = cells().length, changed = overwrite ? other.length : 0;
    const yes = el('button', { type: 'button', className: 'go', textContent: `確定寫入 ${n} 筆`, onclick: send }), no = el('button', { type: 'button', textContent: '先不要', onclick: ask });
    box.replaceChildren(el('p', { className: 'sum', textContent: `要把 ${n} 筆分數寫進「${data.tabs[target.classCode]}」${target.column} 欄「${target.header}」嗎？` }),
      el('p', { className: changed ? 'bad' : 'note', textContent: changed ? `會取代 ${changed} 筆原本的分數${lower() ? `，其中 ${lower()} 位變低` : ''}。寫入後沒有「一鍵復原」。` : '只寫空白格，其他格子不會動。寫入後沒有「一鍵復原」。' }), el('div', { className: 'units' }, yes, no)); no.focus();
  };
  const send = async () => {
    if (!current()) return;
    const seen = cells().map(({ seat, score, current }) => ({ seat, score, current })), held = [...document.querySelectorAll('#board button, #board select, #board input, #board textarea, #out')].filter((x) => !x.disabled);
    for (const x of held) x.disabled = true;
    say('寫入中，請不要關掉網頁…');
    let text, bad = false;
    try { const out = await call({ action: 'write', ...target, overwrite, seen }); text = `${target.classCode}「${target.header}」已寫入 ${out.written} 筆。${out.logged ? '' : '但寫入紀錄沒有存到，請告訴 Claude。'}`; }
    catch (e) { text = e.message; bad = true; }
    for (const x of held) x.disabled = false;
    if (!token) return say(text, true);
    if (!bad) { await load(data.period); if ($('say').className) text += ' 清單沒有更新成功，請按「重新整理」。'; } else box.replaceChildren(el('p', { className: 'bad', textContent: text }));
    say(text, bad); scrollTo({ top: 0 });
  };
  ask(); return box;
}

// One student a line: "5 88". Same rules as the old page.
function parse(text) {
  const entries = [], seen = new Set();
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim(); if (!line) continue;
    const m = /^(\d{1,2})(?:\s*[,，\t ]\s*(\d{1,3}(?:\.\d{1,2})?)?)?$/.exec(line);
    if (!m) { if (i === 0 && /座號|seat/i.test(line)) continue; return { error: `第 ${i + 1} 行「${line.slice(0, 20)}」看不懂，請寫「座號 分數」，例如「5 88」。` }; }
    const seat = Number(m[1]);
    if (seat < 1 || seen.has(seat)) return { error: `第 ${i + 1} 行的座號 ${seat} ${seat < 1 ? '不正確' : '重複了'}。` };
    seen.add(seat); if (m[2] !== undefined) entries.push({ seat, score: Number(m[2]) });
  }
  return entries.length > 60 ? { error: '一次最多 60 位。' } : { entries };
}
function openPaste() {
  now = { paste: true, column: '', request: null }; drawList();
  const status = el('p', { className: 'note' }), text = el('textarea', { id: 'px', rows: 7, value: paste.text, placeholder: '1 88\n2 92\n3 75' });
  const read = () => { paste.text = text.value; const p = parse(text.value); now.request = p.entries?.length ? { source: 'paste', entries: p.entries } : null; status.textContent = p.error ?? (p.entries.length ? `讀到 ${p.entries.length} 位學生的分數。` : ''); status.className = p.error ? 'bad' : 'note'; clearTimeout(read.t); turn++; read.t = setTimeout(() => { if (now?.paste) look(); }, 600); };
  text.oninput = read;
  const pick = el('div'), c = el('select', { id: 'pc', onchange: () => { paste.cls = c.value; now.column = ''; cols(); look(); } }, ...CLASSES.map((k) => el('option', { value: k, textContent: k }))); c.value = paste.cls;
  const cols = () => pick.replaceChildren(...(data.connected.sheet ? columnPicker(paste.cls, now.column, (v) => { now.column = v; look(); }) : []));
  cols(); $('panel').replaceChildren(el('h2', { textContent: '貼上座號和分數' }), el('label', { htmlFor: 'pc', textContent: '班級' }), c, el('label', { htmlFor: 'px', textContent: '每行一位：座號 分數' }), text, status, pick, el('div', { id: 'result' })); read();
}

$('gate').onsubmit = async (e) => {
  e.preventDefault(); say('登入中…');
  try { token = (await call({ action: 'login', code: $('code').value })).token; try { sessionStorage.setItem(KEY, token); } catch {} $('gate').hidden = true; await load(); if (!data) $('gate').hidden = false; } catch (err) { say(err.message, true); }
};
$('out').onclick = () => { signOut(); say(''); };
$('again').onclick = () => load(data?.period);
$('period').onchange = () => { now = null; load(Number($('period').value)); };
try { token = sessionStorage.getItem(KEY); } catch {}
if (token) load().then(() => { if (!data) $('gate').hidden = false; }); else $('gate').hidden = false;
