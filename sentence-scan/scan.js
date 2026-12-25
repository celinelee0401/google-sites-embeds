// Finds the four black squares on the test sheet, flattens the page and cuts it into ten answer boxes.
// Everything here runs on the iPad. Only the ten answer boxes are sent out, never the header.
const Scan = (() => {
  // Positions on the sheet, as fractions of the box whose corners are the centres of the four squares.
  // The cut goes a little past the right edge of the table, so a word that runs over the line is still read.
  const SHEET = { left: 0.047, right: 1.04, top: 0.049, bottom: 0.98, rows: 10, ratio: 1.468 };
  const OUT_W = 1600, MARGIN = 0.05;

  function gray(canvas) {
    const { width: w, height: h } = canvas;
    const px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
    return { g, w, h };
  }

  // Dark compared with its surroundings, so shadows across the page do not matter.
  function darkMask({ g, w, h }, radius, drop) {
    const sum = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) { row += g[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; }
    }
    const mask = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - radius), y1 = Math.min(h, y + radius + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - radius), x1 = Math.min(w, x + radius + 1);
        const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
        mask[y * w + x] = g[y * w + x] < mean * drop ? 1 : 0;
      }
    }
    return mask;
  }

  function solidSquares(mask, w, h) {
    const seen = new Uint8Array(w * h), stack = new Int32Array(w * h), found = [];
    const small = Math.max(5, w * 0.006), big = Math.max(w, h) * 0.05;
    for (let s = 0; s < mask.length; s++) {
      if (!mask[s] || seen[s]) continue;
      let top = 0, area = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      stack[top++] = s; seen[s] = 1;
      while (top) {
        const p = stack[--top], x = p % w, y = (p - x) / w;
        area++; sx += x; sy += y;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[top++] = p - 1; }
        if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[top++] = p + 1; }
        if (y > 0 && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack[top++] = p - w; }
        if (y < h - 1 && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack[top++] = p + w; }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (bw < small || bh < small || bw > big || bh > big) continue;
      if (bw / bh > 1.7 || bh / bw > 1.7 || area / (bw * bh) < 0.62) continue;
      found.push({ x: sx / area, y: sy / area, size: Math.sqrt(area) });
    }
    return found;
  }

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // Every believable set of four squares, best first.
  function cornerSets(squares) {
    // The outermost squares, and the largest ones: with both halves in the photo, a corner can be in the middle.
    const large = [...squares].sort((a, b) => b.size - a.size).slice(0, 10);
    const best = (f) => [...new Set([...[...squares].sort((a, b) => f(b) - f(a)).slice(0, 7), ...large])];
    const TL = best((p) => -p.x - p.y), TR = best((p) => p.x - p.y), BR = best((p) => p.x + p.y), BL = best((p) => p.y - p.x);
    const sets = new Map();
    for (const a of TL) for (const b of TR) for (const c of BR) for (const d of BL) {
      if (new Set([a, b, c, d]).size < 4) continue;
      const sizes = [a.size, b.size, c.size, d.size], spread = Math.max(...sizes) / Math.min(...sizes);
      if (spread > 1.9) continue;
      const top = dist(a, b), bottom = dist(d, c), left = dist(a, d), right = dist(b, c);
      if (Math.max(top, bottom) / Math.min(top, bottom) > 1.6 || Math.max(left, right) / Math.min(left, right) > 1.6) continue;
      let ratio = (left + right) / (top + bottom);
      if (ratio < 1) ratio = 1 / ratio;
      if (ratio < 1.15 || ratio > 1.9) continue;
      const unit = (top + bottom + left + right) / 4 / ((sizes[0] + sizes[1] + sizes[2] + sizes[3]) / 4);
      if (unit < 25 || unit > 110) continue;
      const area = ((c.x - a.x) * (d.y - b.y) - (d.x - b.x) * (c.y - a.y)) / 2;
      if (area <= 0) continue; // must go clockwise, or the page would come out mirrored
      const s = area / spread / (1 + Math.abs(ratio - SHEET.ratio));
      sets.set([a, b, c, d], s);
    }
    return [...sets].sort((p, q) => q[1] - p[1]).slice(0, 160).map(([set]) => set);
  }

  // How much of the eleven printed lines shows up if these four squares are the right ones.
  // This is what tells the sheet apart from other dark spots on the desk.
  function lineScore(mask, w, h, q) {
    const [a, b, c, d, e, f, g, k] = homography([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], q);
    const hit = (u, v) => {
      const z = g * u + k * v + 1, x = Math.round((a * u + b * v + c) / z), y = Math.round((d * u + e * v + f) / z);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (x + i >= 0 && y + j >= 0 && x + i < w && y + j < h && mask[(y + j) * w + x + i]) return 1;
      return 0;
    };
    let total = 0;
    for (let i = 0; i <= SHEET.rows; i++) {
      const v0 = SHEET.top + (SHEET.bottom - SHEET.top) * i / SHEET.rows;
      let best = 0;
      for (let dv = -0.01; dv <= 0.01; dv += 0.002) { let n = 0; for (let j = 0; j < 40; j++) n += hit(0.1 + j * 0.019, v0 + dv); best = Math.max(best, n / 40); }
      total += best;
    }
    return total / (SHEET.rows + 1);
  }

  // A square of the other half gives the same lines but the wrong shape, so the shape counts too.
  const tall = ([a, b, c, d]) => (dist(a, d) + dist(b, c)) / (dist(a, b) + dist(d, c));

  // The sheet has a table on each half (left: the test, right: the corrections). When a photo shows both,
  // this keeps the one on the asked side, seen from the way the page is turned.
  function onSide(sets, side) {
    const top = Math.max(...sets.map((s) => s.score));
    const list = sets.filter((s) => s.score > top - 0.15), [a, b] = [...list].sort((p, q) => q.score - p.score)[0].q;
    const wide = dist(a, b), ux = (b.x - a.x) / wide, uy = (b.y - a.y) / wide, sign = side === 'right' ? 1 : -1;
    const far = ({ q }) => sign * q.reduce((n, p) => n + (p.x * ux + p.y * uy) / 4, 0);
    const most = Math.max(...list.map(far));
    return list.filter((s) => far(s) > most - wide / 2).sort((p, q) => q.score - p.score)[0].q;
  }

  // Corners in photo pixels, clockwise from the top left of the sheet, or null.
  function findCorners(photo, side = 'left') {
    const k = Math.min(1, 1500 / Math.max(photo.width, photo.height));
    const c = document.createElement('canvas');
    c.width = Math.round(photo.width * k); c.height = Math.round(photo.height * k);
    c.getContext('2d').drawImage(photo, 0, 0, c.width, c.height);
    const im = gray(c);
    const mask = darkMask(im, Math.round(Math.max(c.width, c.height) * 0.03), 0.72);
    const thin = darkMask(im, 8, 0.93);
    const good = [];
    for (const set of cornerSets(solidSquares(mask, im.w, im.h))) {
      const wide = dist(set[0], set[1]) + dist(set[3], set[2]) > dist(set[0], set[3]) + dist(set[1], set[2]);
      const up = wide ? [set[3], set[0], set[1], set[2]] : set, down = [up[2], up[3], up[0], up[1]];
      // The gap above the table is wider than the gap below it, so an upside-down sheet scores lower.
      for (const q of [up, down]) { const score = lineScore(thin, im.w, im.h, q); if (score > 0.6) good.push({ q, score: score - Math.abs(Math.log(tall(q) / SHEET.ratio)) / 2 }); }
    }
    return good.length ? onSide(good, side).map((p) => ({ x: (p.x + 0.5) / k, y: (p.y + 0.5) / k })) : null;
  }

  // Homography that takes the output page back to the photo.
  function homography(from, to) {
    const A = [];
    for (let i = 0; i < 4; i++) {
      const { x, y } = from[i], { x: u, y: v } = to[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let i = 0; i < 8; i++) {
      let p = i;
      for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]];
      for (let r = 0; r < 8; r++) {
        if (r === i) continue;
        const f = A[r][i] / A[i][i];
        for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c];
      }
    }
    return A.map((row, i) => row[8] / row[i]);
  }

  function flatten(photo, q) {
    const inner = OUT_W / (1 + 2 * MARGIN), W = OUT_W, m = inner * MARGIN;
    const H = Math.round(inner * SHEET.ratio + 2 * m);
    const page = [{ x: m, y: m }, { x: W - m, y: m }, { x: W - m, y: H - m }, { x: m, y: H - m }];
    const [a, b, c, d, e, f, g, h] = homography(page, q);
    const src = photo.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, photo.width, photo.height);
    const S = src.data, sw = photo.width, sh = photo.height;
    const out = new ImageData(W, H), D = out.data;
    for (let y = 0, o = 0; y < H; y++) {
      for (let x = 0; x < W; x++, o += 4) {
        const z = g * x + h * y + 1, u = (a * x + b * y + c) / z, v = (d * x + e * y + f) / z;
        D[o + 3] = 255;
        if (u < 0 || v < 0 || u >= sw - 1 || v >= sh - 1) { D[o] = D[o + 1] = D[o + 2] = 255; continue; }
        const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i = (y0 * sw + x0) * 4, j = i + sw * 4;
        for (let k = 0; k < 3; k++) D[o + k] = (S[i + k] * (1 - fx) + S[i + 4 + k] * fx) * (1 - fy) + (S[j + k] * (1 - fx) + S[j + 4 + k] * fx) * fy;
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    canvas.getContext('2d').putImageData(out, 0, 0);
    return { canvas, inner, m, H };
  }

  // Slides a ruler of eleven evenly spaced lines over the page and keeps the best fit.
  // Word and other apps print the table a little higher or lower, so fixed positions are not enough.
  function findRows({ canvas, inner, m, H }) {
    const im = gray(canvas), mask = darkMask(im, 14, 0.9), tall = inner * SHEET.ratio;
    const x0 = Math.round(m + inner * 0.08), x1 = Math.round(m + inner * 0.88), dark = new Float64Array(H);
    for (let y = 0; y < H; y++) { let n = 0; if (y >= 4 && y < H - 4) for (let x = x0; x < x1; x++) for (let j = -4; j <= 4; j++) if (mask[(y + j) * im.w + x]) { n++; break; } dark[y] = n / (x1 - x0); }
    const at = (y) => dark[Math.round(y)] || 0;
    const y0 = m + tall * SHEET.top, pitch = tall * (SHEET.bottom - SHEET.top) / SHEET.rows;
    let best = { score: -1, top: y0, pitch }, ties = [];
    for (let p = pitch * 0.97; p <= pitch * 1.03; p += 0.25) {
      for (let t = y0 - tall * 0.03; t <= y0 + tall * 0.03; t += 1) {
        let s = 0;
        for (let i = 0; i <= SHEET.rows; i++) s += at(t + i * p);
        if (s > best.score + 1e-6) { best = { score: s, top: t, pitch: p }; ties = [best]; } else if (s > best.score - 1e-6) ties.push({ top: t, pitch: p });
      }
    }
    const middle = (key) => ties.reduce((n, t) => n + t[key], 0) / ties.length;
    return { top: middle('top'), pitch: middle('pitch'), found: best.score / (SHEET.rows + 1) > 0.5 };
  }

  function cutRows(flat, rows) {
    const x = Math.round(flat.m + flat.inner * SHEET.left), w = Math.round(flat.inner * (SHEET.right - SHEET.left));
    const pad = rows.pitch * 0.07;
    return Array.from({ length: SHEET.rows }, (_, i) => {
      const y = Math.max(0, Math.round(rows.top + i * rows.pitch - pad)), h = Math.min(flat.H - y, Math.round(rows.pitch + pad * 2));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(flat.canvas, x, y, w, h, 0, 0, w, h);
      return c;
    });
  }

  return { findCorners, flatten, findRows, cutRows, SHEET };
})();
