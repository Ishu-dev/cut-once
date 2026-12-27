// Fits boards onto sheets using only straight cuts that run edge to edge, which is how a panel saw works.
// Boards grow by one blade width, and so does the sheet, so the gap between two boards is always the blade.
import { SHEET } from './wardrobe.js';
const sorts = [(a, b) => b.w * b.h - a.w * a.h, (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.h - a.h, (a, b) => b.h - a.h || b.w - a.w, (a, b) => b.w + b.h - a.w - a.h];
const fits = [(f, w, h) => Math.min(f.w - w, f.h - h), (f, w, h) => f.w * f.h - w * h, (f, w, h) => Math.max(f.w - w, f.h - h), (f, w, h) => f.x + f.y * 3];
const splits = [(r, d) => r < d, (r, d) => r > d, () => true, () => false];

function pack(items, W, H, fit, split, turn) {
  const sheets = [];
  for (const it of items) {
    let best = null;
    for (let s = 0; s < sheets.length && !best; s++) for (const f of sheets[s].free) for (const r of turn ? [0, 1] : [0]) { const w = r ? it.h : it.w, h = r ? it.w : it.h; if (w > f.w + 1e-6 || h > f.h + 1e-6) continue; const v = fit(f, w, h); if (!best || v < best.v) best = { v, s, f, w, h, r }; }
    if (!best) { const f = { x: 0, y: 0, w: W, h: H }, opts = (turn ? [0, 1] : [0]).map(r => ({ r, w: r ? it.h : it.w, h: r ? it.w : it.h })).filter(o => o.w <= W + 1e-6 && o.h <= H + 1e-6); if (!opts.length) return null; sheets.push({ free: [f], put: [] }); best = { s: sheets.length - 1, f, ...opts[0] }; }
    const sh = sheets[best.s], { f, w, h } = best, right = f.w - w, down = f.h - h; sh.free.splice(sh.free.indexOf(f), 1); sh.put.push({ id: it.id, x: f.x, y: f.y, w, h, turned: !!best.r });
    const across = split(right, down); // true: the strip below runs the full width
    const add = (x, y, a, b) => { if (a > 30 && b > 30) sh.free.push({ x, y, w: a, h: b }); };
    if (across) { add(f.x + w, f.y, right, h); add(f.x, f.y + h, f.w, down); } else { add(f.x + w, f.y, right, f.h); add(f.x, f.y + h, w, down); }
  }
  return sheets;
}
export function nest(parts, { grain = true, sheet = SHEET, tries = 600 } = {}) {
  const k = sheet.kerf, W = sheet.l - 2 * sheet.trim + k, H = sheet.w - 2 * sheet.trim + k, out = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const t of [...new Set(parts.map(p => p.t))].sort((a, b) => b - a)) {
    const items = parts.filter(p => p.t === t).map(p => ({ id: p.id, w: p.cl + k, h: p.cw + k })), area = items.reduce((a, i) => a + (i.w - k) * (i.h - k), 0); let best = null;
    const run = (list, a, b) => { const s = pack(list, W, H, fits[a], splits[b], !grain); if (!s) return; const spare = Math.max(0, ...s.flatMap(x => x.free.map(f => f.w * f.h))), score = s.length * 1e9 - spare; if (!best || score < best.score) best = { score, s }; };
    for (const so of sorts) { const l = [...items].sort(so); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) run(l, a, b); }
    const floor = Math.ceil(area / ((W - k) * (H - k)) - 1e-9);
    for (let i = 0; i < tries && best && best.s.length > floor; i++) { const l = [...items].sort(sorts[i % 4]); for (let j = 0; j < 1 + l.length / 8; j++) { const a = Math.floor(rnd() * l.length), b = Math.floor(rnd() * l.length); [l[a], l[b]] = [l[b], l[a]]; } run(l, Math.floor(rnd() * 4), Math.floor(rnd() * 4)); }
    if (!best) return null;
    best.s.forEach((x, i) => { const used = x.put.reduce((a, p) => a + (p.w - k) * (p.h - k), 0); out.push({ t, no: i + 1, used: used / (sheet.l * sheet.w), put: x.put.map(p => ({ id: p.id, x: p.x + sheet.trim, y: p.y + sheet.trim, w: p.w - k, h: p.h - k, turned: p.turned })), offcuts: x.free.map(f => ({ x: f.x + sheet.trim, y: f.y + sheet.trim, w: f.w - k, h: f.h - k })).filter(f => f.w >= 200 && f.h >= 200) }); });
  }
  return out;
}
