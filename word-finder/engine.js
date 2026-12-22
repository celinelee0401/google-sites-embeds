// Word lookup and "is this a whole sentence?" check. Works in the browser and in Node (for tests).
(function (root) {
  const set = (s) => new Set(s.split(' '));
  const PRON = set('我 你 妳 您 他 她 牠 它 我們 你們 妳們 您們 他們 她們 牠們 它們 咱們 大家 有人 每個人 誰 這 那 這個 那個 這些 那些 這裡 那裡 某人 有些人');
  const POSS = set('我的 你的 妳的 他的 她的 牠的 它的 我們的 你們的 他們的 她們的');
  const OBJ_LEAD = set('讓 使 給 幫 幫助 幫忙 跟 和 與 對 對於 陪 教 告訴 向 為 替 帶 謝謝 感謝 照顧 關於 像 除了 比');
  const CLAUSE = set('因為 所以 如果 假如 要是 雖然 但是 可是 不過 然而 當 而且');
  const MARK = set('很 太 會 將 將會 要 想 想要 在 正在 是 不是 有 沒有 沒 可以 可能 可能會 能 能夠 不 不會 不能 不要 不想 都 也 就 應該 必須 一定 一定要 把 被 真 真的 好 非常 已經 最 更 變 變得 說 覺得 認為 喜歡 需要 希望 還 還是 又 再 常 常常 總是 有點 一直 讓 使');
  const PERSON = set('媽媽 爸爸 爺爺 奶奶 阿公 阿嬤 哥哥 姊姊 姐姐 弟弟 妹妹 老師 同學 朋友 學生 小孩 孩子 動物 人 人們 家人 父母 爸媽 狗 貓');
  const STOP = set('的 了 著 過 嗎 呢 吧 啊 喔 把 被 個 很 地 得 是');
  const VERB_ONE = set('去 來 看 吃 喝 買 賣 玩 做 寫 讀 聽 說 走 跑 坐 站 拿 帶 給 找 等 住 睡 叫 問 用 開 關 穿 送 收 打 騎 搭 學 教 煮 洗 飛 掉 哭 笑 死 到 下 上 變 餵');
  // Not looked up in class; the attempt still goes to the teacher page.
  const RUDE = '幹你 幹您 幹妳 操你 操妳 肏 他媽的 你媽的 媽的 屁眼 雞掰 機掰 雞巴 雞雞 懶叫 懶覺 小鳥鳥 陰莖 陰道 陰部 性交 性愛 做愛 打炮 約炮 色情 自慰 手淫 打手槍 強姦 強暴 妓女 婊子 賤人 賤貨 白痴 白癡 智障 低能 腦殘 王八蛋 混蛋 去死 靠北 靠腰 靠邀 靠杯 三小 啥小 屌 奶子 裸體 蕩婦 淫 破麻 色狼 射精 保險套 白目 肛'.split(' ');
  const RUDE_ALONE = ['幹', '操', '靠', '賤', '姦', '屄'];
  const TAIL = /[了嗎呢吧啊喔耶啦]+$/;

  function create(curated, dict) {
    const cur = new Map();
    curated.forEach((e) => e[0].forEach((k) => { if (!cur.has(k)) cur.set(k, e); }));
    const known = (w) => cur.has(w) || Object.prototype.hasOwnProperty.call(dict, w) ||
      PRON.has(w) || MARK.has(w) || CLAUSE.has(w) || STOP.has(w);

    function pos(w) {
      if (cur.has(w)) return cur.get(w)[1];
      if (!Object.prototype.hasOwnProperty.call(dict, w)) return '';
      return dict[w].split('|')[0];
    }
    const isNoun = (w) => { const p = pos(w); return p[0] === 'n' && !VERB_ONE.has(w); };
    const isVerb = (w) => VERB_ONE.has(w) || (pos(w)[0] === 'v' && pos(w) !== 'vn');
    const isAdj = (w) => pos(w) === 'a';
    const isTime = (w) => pos(w)[0] === 't';

    // Fewest pieces wins; on a tie, prefer fewer single characters.
    function segment(text) {
      const n = text.length;
      const best = Array(n + 1).fill(null);
      best[0] = { cost: 0, prev: -1 };
      for (let i = 0; i < n; i++) {
        if (!best[i]) continue;
        for (let len = 1; len <= Math.min(8, n - i); len++) {
          const w = text.slice(i, i + len);
          if (len > 1 && !known(w)) continue;
          const cost = best[i].cost + 1 + (len === 1 ? 0.2 : 0) + (known(w) ? 0 : 0.5) - (cur.has(w) ? 0.15 : 0);
          if (!best[i + len] || cost < best[i + len].cost - 1e-9) best[i + len] = { cost, prev: i };
        }
      }
      const out = [];
      for (let i = n; i > 0; i = best[i].prev) out.unshift(text.slice(best[i].prev, i));
      return out;
    }

    function clean(raw) {
      return raw.normalize('NFKC').replace(/\s+/g, '').replace(/^[「『"'(]+|[」』"')]+$/g, '').replace(TAIL, '') || raw.trim();
    }

    // Returns a reason string when the input is a sentence, otherwise ''.
    function sentenceReason(raw) {
      const compact = raw.normalize('NFKC').replace(/\s+/g, '');
      if (/[,。!?;:、…]/.test(compact.replace(/[。!?]+$/, '')) || /[。!?]$/.test(compact)) return 'punct';
      const q = clean(raw);
      if (cur.has(q)) return '';
      if (q.length > 8) return 'long';
      if (Object.prototype.hasOwnProperty.call(dict, q)) return '';
      const t = segment(q);
      if (t.length < 2) return '';
      if (CLAUSE.has(t[0])) return 'clause';
      const last = t.length - 1;
      const endsAsNounPhrase = t.lastIndexOf('的') > 0 && t.lastIndexOf('的') < last &&
        !t.slice(t.lastIndexOf('的') + 1).some((w) => isVerb(w) || isAdj(w) || MARK.has(w));
      const acts = (w) => isVerb(w) || isAdj(w) || MARK.has(w);

      for (let i = 0; i < t.length; i++) {
        if (!PRON.has(t[i]) || i === last || t[i + 1] === '的') continue;
        if (i === 1 && OBJ_LEAD.has(t[0])) continue;
        if (t.slice(i + 1).some(acts) && !endsAsNounPhrase) return 'subject';
      }
      if (endsAsNounPhrase) return '';
      if (isTime(t[0]) && t.slice(1).some((w) => isVerb(w) || MARK.has(w))) return 'subject';

      let i = 0;
      while (i < last && (isTime(t[i]) || isAdj(t[i]) || t[i] === '的' || PRON.has(t[i]) || POSS.has(t[i]))) i++;
      if (!isNoun(t[i]) && !PERSON.has(t[i])) return '';
      while (i < last && (isNoun(t[i + 1]) || t[i + 1] === '的' || PERSON.has(t[i + 1]))) i++;
      if (t.slice(i + 1).some(acts)) return 'subject';
      return '';
    }

    function card(w) {
      if (cur.has(w)) {
        const e = cur.get(w);
        return { zh: w, pos: e[1], en: e[2], ex: e[3], tip: e[4], src: 'curated' };
      }
      if (Object.prototype.hasOwnProperty.call(dict, w)) {
        const [p, g] = dict[w].split(/\|(.*)/s);
        return { zh: w, pos: p[0], en: g.replace(/(^|; )to (?=[a-z])/g, '$1'), ex: '', tip: '', src: 'dict' };
      }
      return null;
    }

    function pieces(q) {
      return [...new Set(segment(q))].filter((w) => !STOP.has(w) && !PRON.has(w)).map(card).filter(Boolean);
    }

    function related(q, taken) {
      const seen = new Set(taken.map((c) => c.en));
      const out = [];
      for (const [k, e] of cur) {
        if (k === q || seen.has(e[2])) continue;
        const hit = k.includes(q) || (k.length > 1 && q.includes(k));
        if (hit) { seen.add(e[2]); out.push(card(e[0][0])); }
        if (out.length === 4) break;
      }
      return out;
    }

    function lookup(raw) {
      const q = clean(raw);
      if (!/[\u4e00-\u9fff]/.test(q) || /[A-Za-z]/.test(q)) return { status: 'notzh', q };
      const letters = raw.normalize('NFKC').replace(/[^\u4e00-\u9fff]/g, '');
      if (RUDE.some((w) => letters.includes(w)) || RUDE_ALONE.includes(letters.replace(TAIL, ''))) return { status: 'rude', q };
      const reason = sentenceReason(raw);
      if (reason) return { status: 'blocked', q, reason, hints: pieces(q.slice(0, 20)).filter((c) => c.zh.length > 1 || VERB_ONE.has(c.zh)).slice(0, 4).map((c) => c.zh) };
      // 「成功的」「很真實」：the exact words first, then without 的 or 很.
      const bare = q.replace(/^(很|非常|超級|超|真的|好)(?=.{2})/, '');
      const hit = card(q) || [q.replace(/的$/, ''), bare, bare.replace(/的$/, '')].map(card).find(Boolean);
      if (hit) return { status: 'found', q, cards: [hit], related: related(q, [hit]) };
      const parts = pieces(q);
      if (parts.length) return { status: 'parts', q, cards: parts, related: related(q, parts) };
      return { status: 'none', q, cards: [], related: related(q, []) };
    }
    return { lookup, segment, sentenceReason };
  }
  root.WordFinder = { create };
  if (typeof module !== 'undefined') module.exports = { create };
})(typeof self !== 'undefined' ? self : globalThis);
