// Finds the printed table on a vocabulary sheet (no corner marks needed), takes the red pen out
// and cuts the page into one strip a word. Everything here runs on the iPad; the page header is never sent.
const Grid = (() => {
  const LONG = 2000;              // working size for finding lines
  const RATIO = [1.95, 2.5, 2.2]; // width of the English column / width of the part-of-speech column: lowest, highest, usual
  const ROW_H = 104, PAD = 14;    // height of a strip in the output, and how much of the neighbouring rows it shows

  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
  const pixels = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);

  function turned(src, degrees, long) {
    const k = Math.min(1, long / Math.max(src.width, src.height)), t = degrees * Math.PI / 180, cos = Math.abs(Math.cos(t)), sin = Math.abs(Math.sin(t));
    const w = src.width * k, h = src.height * k, c = make(w * cos + h * sin, w * sin + h * cos), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.translate(c.width / 2, c.height / 2); g.rotate(t); g.imageSmoothingQuality = 'high'; g.drawImage(src, -w / 2, -h / 2, w, h);
    return c;
  }

  // Dark compared with its surroundings, so shadows across the page do not matter.
  function darkMask(canvas, radius, drop) {
    const { data: px } = pixels(canvas), w = canvas.width, h = canvas.height, g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
    const sum = new Float64Array((w + 1) * (h + 1)), m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += g[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; }
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - radius), y1 = Math.min(h, y + radius + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - radius), x1 = Math.min(w, x + radius + 1);
        const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
        m[y * w + x] = g[y * w + x] < mean - drop ? 1 : 0;
      }
    }
    return { m, w, h };
  }

  // The angle that makes the long vertical lines stand straightest.
  function tilt(canvas) {
    const small = turned(canvas, 0, 1000), { m, w, h } = darkMask(small, 8, 12);
    let best = { score: -1, angle: 0 };
    for (let a = -18; a <= 18; a += 0.5) {
      const s = Math.tan(a * Math.PI / 180), col = new Float64Array(w);
      for (let y = 0; y < h; y += 2) { const d = Math.round(s * (y - h / 2)); for (let x = Math.max(0, -d); x < Math.min(w, w - d); x++) col[x] += m[y * w + x + d]; }
      let score = 0; for (const v of col) if (v > h * 0.12) score += v * v;
      if (score > best.score) best = { score, angle: a };
    }
    return best;
  }

  // Keeps only the pixels that lie in a dark run at least `len` long.
  function runs({ m, w, h }, len, vertical) {
    const out = new Uint8Array(w * h), outer = vertical ? w : h, inner = vertical ? h : w, step = vertical ? w : 1, jump = vertical ? 1 : w;
    for (let o = 0; o < outer; o++) for (let i = 0, start = -1; i <= inner; i++) {
      const on = i < inner && m[o * jump + i * step];
      if (on && start < 0) start = i;
      if (!on && start >= 0) { if (i - start >= len) for (let k = start; k < i; k++) out[o * jump + k * step] = 1; start = -1; }
    }
    return out;
  }

  // Long vertical lines: where each one is, top and bottom, and its x at any height.
  function verticals(mask) {
    const { w, h } = mask, v = runs(mask, Math.round(h * 0.02), true), lines = [], seen = new Uint8Array(w * h);
    const GAP = Math.round(h * 0.012);
    for (let s = 0; s < v.length; s++) {
      if (!v[s] || seen[s]) continue;
      const stack = [s], xs = new Map(); let y0 = h, y1 = 0; seen[s] = 1;
      while (stack.length) {
        const p = stack.pop(), x = p % w, y = (p - x) / w;
        const e = xs.get(y); if (e) { e[0] += x; e[1]++; } else xs.set(y, [x, 1]);
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dx = -1; dx <= 1; dx++) for (const dy of [-1, 0, 1]) push(x + dx, y + dy);
        if (y + 1 < h && !v[p + w]) for (let d = 2; d <= GAP; d++) for (let dx = -2; dx <= 2; dx++) push(x + dx, y + d); // over a small break
      }
      function push(x, y) { if (x < 0 || y < 0 || x >= w || y >= h) return; const q = y * w + x; if (v[q] && !seen[q]) { seen[q] = 1; stack.push(q); } }
      if (y1 - y0 < h * 0.08) continue;
      const pts = [...xs].map(([y, [a, n]]) => [y, a / n]).sort((a, b) => a[0] - b[0]);
      lines.push({ y0, y1, pts, len: y1 - y0 });
    }
    // Pieces of one broken line are joined when they continue each other.
    lines.sort((a, b) => b.len - a.len);
    const joined = [];
    for (const l of lines) {
      const host = joined.find((j) => (l.y0 > j.y1 - 5 || l.y1 < j.y0 + 5) && Math.abs(at(j, (l.y0 + l.y1) / 2) - at(l, (l.y0 + l.y1) / 2)) < w * 0.008);
      if (host) { host.pts = [...host.pts, ...l.pts].sort((a, b) => a[0] - b[0]); host.y0 = Math.min(host.y0, l.y0); host.y1 = Math.max(host.y1, l.y1); host.len += l.len; } else joined.push({ ...l });
    }
    return joined.filter((l) => l.len > h * 0.3).map((l) => ({ ...l, at: (y) => at(l, y) }));
  }
  function at(line, y) { // straight line through its points, steadier than the points themselves
    if (!line.fit) { let n = 0, a = 0, b = 0, c = 0, d = 0; for (const [q, x] of line.pts) { n++; a += q; b += x; c += q * q; d += q * x; } const k = (n * d - a * b) / (n * c - a * a || 1); line.fit = { k, m: (b - k * a) / n }; }
    return line.fit.k * y + line.fit.m;
  }

  // No | English | part of speech | Chinese: the three lines between the columns have a fixed proportion.
  function columns(lines, w, h) {
    const y = h / 2, sorted = [...lines].sort((p, q) => p.at(y) - q.at(y)); let best = null;
    for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) for (let k = j + 1; k < sorted.length; k++) {
      const [a, b, c] = [sorted[i], sorted[j], sorted[k]], r = (b.at(y) - a.at(y)) / (c.at(y) - b.at(y));
      if (r < RATIO[0] || r > RATIO[1] || c.at(y) - a.at(y) < w * 0.17) continue;
      const between = sorted.slice(i + 1, k).some((l) => l !== b && l.len > b.len * 0.8 && Math.min(l.at(y) - a.at(y), Math.abs(l.at(y) - b.at(y)), c.at(y) - l.at(y)) > w * 0.015); // an upside-down page has a line in between
      const score = (a.len + b.len + c.len) / h - Math.abs(r - RATIO[2]) * 2 - (between ? 1.5 : 0);
      if (!best || score > best.score) best = { a, b, c, score, right: sorted[k + 1] && sorted.slice(k + 1).filter((l) => l.at(y) - c.at(y) > (b.at(y) - a.at(y)) * 0.9 && l.at(y) - c.at(y) < (b.at(y) - a.at(y)) * 1.75).at(0) };
    }
    return best;
  }

  // The n + 1 lines around the n answer rows, at the left end of the part-of-speech column.
  function rowLines(H, w, h, cols, n) {
    const width = cols.c.at(h / 2) - cols.b.at(h / 2), dark = new Float64Array(h);
    for (let y = 0; y < h; y++) {
      const x0 = Math.round(cols.b.at(y) + 3), x1 = Math.round(x0 + width * 0.16);
      let s = 0; for (let x = x0; x < x1; x++) if (H[y * w + x] || (y && H[(y - 1) * w + x]) || (y + 1 < h && H[(y + 1) * w + x])) s++;
      dark[y] = s / (x1 - x0);
    }
    const found = []; for (let y = 0; y < h; y++) if (dark[y] > 0.6) { let e = y; while (e + 1 < h && dark[e + 1] > 0.6) e++; found.push((y + e) / 2); y = e; }
    const top = Math.min(cols.b.y0, cols.c.y0), bottom = Math.max(cols.b.y1, cols.c.y1), first = (bottom - top) / (n + 1);
    let best = null;
    for (const start of [...found.filter((y) => Math.abs(y - bottom) < first * 1.3), bottom]) {
      const ys = [start]; let p = first, hits = found.includes(start) ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const want = ys[0] - p, near = found.filter((y) => Math.abs(y - want) < p * 0.16).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
        ys.unshift(near ?? want); if (near !== undefined) { hits++; p = p * 0.6 + (ys[1] - ys[0]) * 0.4; }
      }
      const head = ys[0] - top, score = hits / (n + 1) - Math.max(0, 0.85 - head / p, head / p - 1.35) * 0.8; // a header row, no more and no less
      if (!best || score > best.score) best = { ys, score, hits, head: head / p };
    }
    return best;
  }

  // Follows each line to both sides: pages of a bound book are curved.
  function trace(H, w, h, cols, ys) {
    const step = 10, xs = []; for (let x = 5; x < w; x += step) xs.push(x);
    return ys.map((y0) => {
      const line = new Float64Array(xs.length), s = Math.min(xs.length - 1, Math.max(0, Math.round((cols.b.at(y0) + 12 - 5) / step)));
      for (const dir of [1, -1]) for (let i = s, p = y0, slope = 0; i >= 0 && i < xs.length; i += dir) {
        const q = p + slope; let sw = 0, sy = 0;
        for (let y = Math.max(0, Math.round(q) - 4); y <= Math.min(h - 1, Math.round(q) + 4); y++) { let c = 0; for (let x = Math.max(0, xs[i] - 7); x <= Math.min(w - 1, xs[i] + 7); x++) c += H[y * w + x]; if (c > 5) { sw += c; sy += c * y; } }
        const now = sw ? sy / sw : q; if (i !== s) slope = slope * 0.8 + (now - p) * 0.2; p = now; line[i] = p;
      }
      return (x) => { const t = Math.min(xs.length - 1.001, Math.max(0, (x - 5) / step)), i = t | 0; return line[i] * (1 - t + i) + line[i + 1] * (t - i); };
    });
  }

  // Finds the table in whichever way the photo is turned. Null when it cannot be found.
  function find(photo, n) {
    let best = null;
    const flat = [0, 90].map((d) => ({ d, ...tilt(d ? turned(photo, d, 1000) : photo) })); // a page on its side has few long upright lines
    for (const { d, angle } of flat.sort((a, b) => b.score - a.score)) {
      for (const base of [d, d + 180]) {
        const turn = base + angle, view = turned(photo, turn, LONG), mask = darkMask(view, 10, 9), { w, h } = mask;
        const cols = columns(verticals(mask), w, h); if (!cols) continue;
        const H = runs(mask, Math.round(w * 0.018), false), rows = rowLines(H, w, h, cols, n);
        if (rows.hits / (n + 1) < 0.88 || rows.head < 0.6 || rows.head > 1.55) continue;
        const total = rows.score + cols.score; if (!best || total > best.total) best = { total, turn, w, h, cols, rows, lines: trace(H, w, h, cols, rows.ys), view };
      }
      if (best) break;
    }
    return best;
  }

  // Red pen out: marks, circles and corrections made after the test. Black, blue and pencil stay.
  function withoutRed(canvas) {
    const im = pixels(canvas), px = im.data, w = canvas.width, h = canvas.height, red = new Uint8Array(w * h), keep = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < red.length; i++, j += 4) {
      const r = px[j], g = px[j + 1], b = px[j + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, sat = hi ? d / hi : 0;
      let hue = 0; if (d) hue = hi === r ? ((g - b) / d) * 30 : hi === g ? 60 + ((b - r) / d) * 30 : 120 + ((r - g) / d) * 30; if (hue < 0) hue += 180;
      if (hi > 70 && sat > 0.18 && (hue <= 14 || hue >= 158)) red[i] = 1;
      if ((hue > 95 && hue < 135 && sat > 0.27) || (hi < 100 && sat < 0.24)) keep[i] = 1;
    }
    const grow = (m, r) => { const t = new Uint8Array(w * h), o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0, last = -99; x < w + r; x++) { if (x < w && m[y * w + x]) last = x; const c = x - r; if (c >= 0 && last >= c - r) t[y * w + c] = 1; } for (let x = 0; x < w; x++) for (let y = 0, last = -99; y < h + r; y++) { if (y < h && t[y * w + x]) last = y; const c = y - r; if (c >= 0 && last >= c - r) o[c * w + x] = 1; } return o; };
    const one = new Uint8Array(w * h); // single specks are camera noise, not pen
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (red[i] && red[i - 1] + red[i + 1] + red[i - w] + red[i + w] + red[i - w - 1] + red[i - w + 1] + red[i + w - 1] + red[i + w + 1] >= 4) one[i] = 1; }
    const out = grow(one, 4);
    // Paper colour nearby: the middle value of the bright pixels in blocks.
    const B = 48, bw = Math.ceil(w / B), bh = Math.ceil(h / B), paper = new Float32Array(bw * bh * 3);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const list = []; for (let v = y * B; v < Math.min(h, (y + 1) * B); v += 4) for (let u = x * B; u < Math.min(w, (x + 1) * B); u += 4) { const i = v * w + u; if (!out[i]) { const j = i * 4; list.push([px[j] + px[j + 1] + px[j + 2], j]); } }
      list.sort((p, q) => p[0] - q[0]); const j = list.length ? list[Math.floor(list.length * 0.6)][1] : -1; for (let c = 0; c < 3; c++) paper[(y * bw + x) * 3 + c] = j < 0 ? 225 : px[j + c];
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!out[i] || (keep[i] && !red[i])) continue;
      const fx = Math.min(bw - 1.001, Math.max(0, x / B - 0.5)), fy = Math.min(bh - 1.001, Math.max(0, y / B - 0.5)), x0 = fx | 0, y0 = fy | 0, a = fx - x0, b = fy - y0, x1 = Math.min(bw - 1, x0 + 1), y1 = Math.min(bh - 1, y0 + 1);
      for (let c = 0; c < 3; c++) px[i * 4 + c] = (paper[(y0 * bw + x0) * 3 + c] * (1 - a) + paper[(y0 * bw + x1) * 3 + c] * a) * (1 - b) + (paper[(y1 * bw + x0) * 3 + c] * (1 - a) + paper[(y1 * bw + x1) * 3 + c] * a) * b;
    }
    canvas.getContext('2d').putImageData(im, 0, 0);
    return canvas;
  }

  // One strip a row, straightened, and the Chinese cell on its own (larger) for the character check.
  function cut(photo, g, n) {
    const big = withoutRed(turned(photo, g.turn, Math.max(photo.width, photo.height))), k = big.width / g.w;
    const S = pixels(big).data, sw = big.width, sh = big.height, { a, b, c, right } = g.cols;
    const strip = (r, left, end, scale) => {
      const x0 = left, x1 = end, W = Math.round((x1 - x0) * k * scale), HH = Math.round((ROW_H + 2 * PAD) * scale), out = new ImageData(W, HH), D = out.data;
      for (let x = 0; x < W; x++) {
        const gx = x0 + x / (k * scale), top = g.lines[r](gx), tall = g.lines[r + 1](gx) - top;
        for (let y = 0; y < HH; y++) {
          const u = gx * k, v = (top + tall * (y / scale - PAD) / ROW_H) * k, o = (y * W + x) * 4; D[o + 3] = 255;
          if (u < 0 || v < 0 || u >= sw - 1 || v >= sh - 1) { D[o] = D[o + 1] = D[o + 2] = 235; continue; }
          const xi = u | 0, yi = v | 0, fx = u - xi, fy = v - yi, i = (yi * sw + xi) * 4, j = i + sw * 4;
          for (let q = 0; q < 3; q++) D[o + q] = (S[i + q] * (1 - fx) + S[i + 4 + q] * fx) * (1 - fy) + (S[j + q] * (1 - fx) + S[j + 4 + q] * fx) * fy;
        }
      }
      const cv = make(W, HH); cv.getContext('2d').putImageData(out, 0, 0); return cv;
    };
    return Array.from({ length: n }, (_, r) => {
      const y = (g.rows.ys[r] + g.rows.ys[r + 1]) / 2, span = b.at(y) - a.at(y), end = Math.min(g.w - 2, right ? right.at(y) + 4 : c.at(y) + span * 1.5);
      const size = (g.rows.ys[r + 1] - g.rows.ys[r]) * k / ROW_H; // photo pixels per output pixel
      return { row: strip(r, a.at(y) - 6, end, 1 / Math.max(1, size)), zh: strip(r, c.at(y) + 4, end, 1 / Math.max(0.6, size * 0.6)) };
    });
  }
  return { find, cut };
})();
