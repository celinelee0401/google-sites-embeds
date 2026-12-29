(() => {
  const KINDS = { dialogue: 'Dialogue', reading: 'Reading' };
  const SPEEDS = [[0.6, '0.6 很慢'], [0.75, '0.75 慢'], [1, '1.0 原速']];
  const units = Object.keys(window.TRACKS).map(Number);
  const q = new URLSearchParams(location.search);
  const state = {
    kind: KINDS[q.get('type')] ? q.get('type') : 'dialogue',
    unit: units.includes(Number(q.get('u'))) ? Number(q.get('u')) : Math.max(...units),
    speed: 1,
  };
  const $ = (id) => document.getElementById(id);
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  let players = [];

  const button = (text, onClick, pressed) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
    b.addEventListener('click', onClick);
    return b;
  };

  function choose(change) {
    Object.assign(state, change);
    const url = new URL(location.href);
    url.searchParams.set('type', state.kind);
    url.searchParams.set('u', state.unit);
    history.replaceState(null, '', url);
    render();
  }

  function setSpeed(value) {
    state.speed = value;
    players.forEach((a) => { a.defaultPlaybackRate = value; a.playbackRate = value; });
    drawSpeed();
  }

  function drawSpeed() {
    $('speed').querySelectorAll('button').forEach((b) => b.remove());
    SPEEDS.forEach(([v, t]) => $('speed').append(button(t, () => setSpeed(v), v === state.speed)));
  }

  function track(seconds, i, total) {
    const name = `${KINDS[state.kind]}${total > 1 ? ` 第 ${i + 1} 段` : ''}`;
    const box = document.createElement('article');
    box.className = 'track';
    const h = document.createElement('h2');
    h.textContent = `Unit ${state.unit} ${name}`;
    const audio = new Audio();
    audio.preload = 'none';
    audio.src = `audio/u${state.unit}-${state.kind[0]}${i + 1}.mp3`;
    audio.preservesPitch = true;
    audio.webkitPreservesPitch = true;
    audio.defaultPlaybackRate = state.speed;
    audio.playbackRate = state.speed;

    const bar = document.createElement('div');
    bar.className = 'bar';
    const range = document.createElement('input');
    Object.assign(range, { type: 'range', min: 0, max: seconds, step: 0.1, value: 0 });
    range.setAttribute('aria-label', `${name} 播放位置`);
    const time = document.createElement('span');
    time.className = 'time';
    bar.append(range, time);
    const err = document.createElement('p');
    err.className = 'err';
    err.hidden = true;
    err.textContent = '音檔沒有載入。請檢查網路，再按一次播放。';

    const show = () => {
      range.value = audio.currentTime;
      time.textContent = `${clock(audio.currentTime)} / ${clock(seconds)}`;
    };
    const jump = (t) => { audio.currentTime = Math.max(0, Math.min(t, seconds)); show(); };
    const start = () => {
      players.forEach((a) => { if (a !== audio) a.pause(); });
      if (audio.error) audio.load();
      err.hidden = true;
      audio.playbackRate = state.speed;
      audio.play().catch((e) => { if (e.name !== 'AbortError') err.hidden = false; });
    };
    const play = button('▶ 播放', () => (audio.paused ? start() : audio.pause()));
    play.className = 'play';
    const loop = button('🔁 重複播放', () => {
      audio.loop = !audio.loop;
      loop.setAttribute('aria-pressed', String(audio.loop));
    }, false);
    const ctrl = document.createElement('div');
    ctrl.className = 'ctrl';
    ctrl.append(play, button('↺ 倒退 5 秒', () => jump(audio.currentTime - 5)),
      button('⏮ 從頭聽', () => { jump(0); start(); }), loop);

    range.addEventListener('input', () => jump(Number(range.value)));
    audio.addEventListener('timeupdate', show);
    audio.addEventListener('play', () => { play.textContent = '⏸ 暫停'; box.classList.add('on'); });
    audio.addEventListener('pause', () => { play.textContent = '▶ 播放'; box.classList.remove('on'); });
    audio.addEventListener('ended', () => { audio.currentTime = 0; show(); });
    audio.addEventListener('error', () => { err.hidden = false; });
    show();
    players.push(audio);
    box.append(h, bar, ctrl, err);
    return box;
  }

  function render() {
    players.forEach((a) => a.pause());
    players = [];
    $('kinds').replaceChildren(...Object.entries(KINDS).map(([k, t]) =>
      button(t, () => choose({ kind: k }), k === state.kind)));
    $('units').replaceChildren(...units.map((u) =>
      button(`U${u}`, () => choose({ unit: u }), u === state.unit)));
    const list = window.TRACKS[state.unit][state.kind];
    $('tracks').replaceChildren(...list.map((s, i) => track(s, i, list.length)));
    document.title = `Unit ${state.unit} ${KINDS[state.kind]}｜課文朗讀`;
  }

  drawSpeed();
  render();
})();
