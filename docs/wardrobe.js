// A wardrobe as a list of boards. All sizes in millimetres. x runs left to right, y up, z from the wall to the front.
// Every board has a finished size (l, w, t), a cut size (cl, cw) that leaves room for edge tape, and a place in the built wardrobe.
// l is always the grain direction.
export const SHEET = { l: 2440, w: 1220, trim: 10, kerf: 4 };
export const MAX = { l: SHEET.l - 2 * SHEET.trim, w: SHEET.w - 2 * SHEET.trim };
export const T = 18, BACK = 6, DRAWER = 12, TAPE = 1, GAP = 3, BUMP = 2;
export const layouts = { long: 'Long hanging', double: 'Two rails', shelves: 'Shelves', drawers: 'Drawers and rail' };
export const defaults = { width: 1800, height: 2400, depth: 600, plinth: 80, loft: 400, doors: true, bays: ['long', 'shelves', 'drawers'], grain: true };
export const limits = { width: [400, 4800], height: [900, 3300], depth: [300, 750], plinth: [0, 150], loft: [0, 900] };

const clamp = (v, [a, b], d) => Math.min(b, Math.max(a, Math.round(Number.isFinite(+v) ? +v : d)));
export function clean(s = {}) {
  const o = { ...defaults, ...s };
  for (const k in limits) o[k] = clamp(o[k], limits[k], defaults[k]);
  if (o.loft && o.loft < 250) o.loft = 0;
  o.bays = (Array.isArray(o.bays) ? o.bays : defaults.bays).filter(b => Object.hasOwn(layouts, b)).slice(0, 6); if (!o.bays.length) o.bays = ['shelves'];
  o.doors = !!o.doors; o.grain = !!o.grain; return o;
}
// Sag in the middle of a shelf resting on both ends, in mm. 60 kg per square metre of clothes plus the board, plywood taken as 5,000 N/mm2.
export const sag = (span, t = T) => 5 * ((60 + 11) * 9.81 / 1e6) * span ** 4 / (32 * 5000 * t ** 3);
export const hingesFor = h => h <= 900 ? 2 : h <= 1600 ? 3 : h <= 2000 ? 4 : 5;

export function build(input) {
  const s = clean(input), parts = [], rods = [], hw = { hinges: 0, handles: 0, slides: {}, rods: [] }, notes = [], errors = [];
  const add = (name, l, w, t, at, turn, tape = [0, 0], extra = {}) => { const p = { id: parts.length, name, l, w, t, at, turn, tape, cl: l - tape[1] * TAPE, cw: w - tape[0] * TAPE, ...extra }; parts.push(p); return p; };
  const n = s.bays.length, bw = s.width / n, dc = s.depth - BACK - (s.doors ? BUMP + T : 0), zc = BACK + dc / 2;
  const mainH = s.height - s.plinth - s.loft, inner = bw - 2 * T;

  function box(bay, x, y, h, where) {
    add('Side', h, dc, T, [x + T / 2, y + h / 2, zc], 'X', [1, 0], { where }); add('Side', h, dc, T, [x + bw - T / 2, y + h / 2, zc], 'X', [1, 0], { where });
    add('Top or bottom', inner, dc, T, [x + bw / 2, y + T / 2, zc], 'Y', [1, 0], { where }); add('Top or bottom', inner, dc, T, [x + bw / 2, y + h - T / 2, zc], 'Y', [1, 0], { where });
    add('Back', h - 2, bw - 2, BACK, [x + bw / 2, y + h / 2, BACK / 2], 'Z', [0, 0], { where });
    if (!s.doors) return;
    const k = bw > 600 ? 2 : 1, dw = bw / k - GAP, dh = h - GAP;
    for (let i = 0; i < k; i++) { const left = k === 2 ? i === 0 : bay % 2 === 0, cx = x + (i + .5) * bw / k;
      add('Door', dh, dw, T, [cx, y + h / 2, s.depth - T / 2], 'Z', [2, 2], { where, hinge: [cx + (left ? -1 : 1) * dw / 2, left ? -1 : 1] }); hw.hinges += hingesFor(dh); hw.handles++; }
  }
  const shelf = (x, y, where, name = 'Shelf') => add(name, inner - 2, dc - 20, T, [x + bw / 2, y + T / 2, BACK + (dc - 20) / 2], 'Y', [1, 0], { where });
  const rod = (x, y, clear) => { rods.push({ x: x + bw / 2, y, z: zc, len: inner - 4 }); hw.rods.push(Math.round(inner - 4)); return clear; };

  s.bays.forEach((kind, i) => {
    const x = i * bw, y0 = s.plinth, yb = y0 + T, yt = y0 + mainH - T, where = `Bay ${i + 1}`;
    if (s.plinth) { // a loose frame under each box, so every box can be levelled on its own
      const d = dc - 40 - 2 * T, z0 = BACK;
      add('Plinth rail', bw, s.plinth, T, [x + bw / 2, s.plinth / 2, z0 + T / 2], 'ZH', [0, 0], { where }); add('Plinth rail', bw, s.plinth, T, [x + bw / 2, s.plinth / 2, z0 + dc - 40 - T / 2], 'ZH', [0, 0], { where });
      for (const px of [x + 60, x + bw - 60]) add('Plinth cross', d, s.plinth, T, [px, s.plinth / 2, z0 + T + d / 2], 'XH', [0, 0], { where });
    }
    box(i, x, y0, mainH, where);
    let hang = null;
    if (kind === 'long') { shelf(x, yt - 300, where); hang = rod(x, yt - 360, yt - 360 - yb); }
    if (kind === 'double') { const mid = yb + (yt - yb - T) / 2; shelf(x, mid, where); rod(x, yt - 60); hang = rod(x, mid - 60, mid - 60 - yb); }
    if (kind === 'shelves') { const k = Math.max(1, Math.round((yt - yb) / 350) - 1), step = (yt - yb - k * T) / (k + 1); for (let j = 1; j <= k; j++) shelf(x, yb + j * step + (j - 1) * T, where); }
    if (kind === 'drawers') {
      const k = 3, dh = 200, stack = k * dh, pack = s.doors ? T : 0, open = inner - 2 * pack, bx = open - 26, len = [550, 500, 450, 400, 350, 300, 250].find(v => v <= dc - 20 - T);
      if (!len || bx < 200) errors.push(`${where}: too ${!len ? 'shallow' : 'narrow'} for drawers.`);
      else {
        if (pack) for (const px of [x + T + T / 2, x + bw - T - T / 2]) add('Drawer packer', stack, dc - 20, T, [px, yb + stack / 2, BACK + (dc - 20) / 2], 'X', [1, 0], { where });
        shelf(x, yb + stack, where); const zf = BACK + dc - 20, cx = x + bw / 2, bh = dh - 50;
        for (let j = 0; j < k; j++) { const y = yb + j * dh, slide = { where, slide: j + 1 }, zb = zf - T - len / 2;
          add('Drawer front', open - 4, dh - 4, T, [cx, y + dh / 2, zf - T / 2], 'ZH', [2, 2], slide);
          for (const m of [-1, 1]) add('Drawer side', len, bh, DRAWER, [cx + m * (bx - DRAWER) / 2, y + 20 + bh / 2, zb], 'XH', [0, 0], slide);
          for (const m of [-1, 1]) add('Drawer end', bx - 2 * DRAWER, bh, DRAWER, [cx, y + 20 + bh / 2, zb + m * (len - DRAWER) / 2], 'ZH', [0, 0], slide);
          add('Drawer base', len, bx, BACK, [cx, y + 20 - BACK / 2, zb], 'YZ', [0, 0], slide); }
        hw.slides[len] = (hw.slides[len] || 0) + k; hw.handles += k; shelf(x, yt - 300, where); hang = rod(x, yt - 360, yt - 360 - (yb + stack + T));
      }
    }
    if (hang != null) { const want = kind === 'long' ? 1400 : 900; if (hang < 500) errors.push(`${where}: only ${Math.round(hang)} mm to hang clothes. Make it taller or pick shelves.`); else if (hang < want) notes.push(`${where}: ${Math.round(hang)} mm below the rail. ${kind === 'long' ? 'Long coats, gowns and sherwanis' : 'Folded trousers and longer shirts'} may touch.`); }
    if (s.loft) box(i, x, s.plinth + mainH, s.loft, `Loft ${i + 1}`);
  });

  if (mainH < 500) errors.push('The main box is under 500 mm high. Reduce the loft or the plinth.');
  for (const p of parts) if (p.cl > MAX.l || p.cw > MAX.w) { const long = p.name === 'Side' || p.name === 'Door' || p.name === 'Back';
    errors.push(p.cl > MAX.l && long ? `A ${p.name.toLowerCase()} would be ${Math.round(p.cl)} mm, longer than a plywood sheet. Add a loft or lower the height.` : `A ${p.name.toLowerCase()} would be wider than a sheet. Add a bay.`); }
  if (inner < 250) errors.push('The bays are under 250 mm inside. Use fewer bays.');
  if (rods.length && dc < 530) notes.push(`${Math.round(dc)} mm inside depth. A normal hanger needs about 530, so clothes will rub the ${s.doors ? 'doors' : 'front edge'}.`);
  const dip = sag(inner - 2); if (dip > inner / 250) notes.push(`Shelves of ${Math.round(inner)} mm may sag about ${dip.toFixed(0)} mm when full. Add a bay to shorten them.`);
  return { spec: s, parts, rods, hardware: hw, notes: [...new Set(notes)], errors: [...new Set(errors)] };
}

// Same boards together, each with a letter the carpenter can write on the wood.
export function cutList(parts) {
  const m = new Map();
  for (const p of parts) { const k = [p.name, p.cl.toFixed(1), p.cw.toFixed(1), p.t, p.tape].join(); if (!m.has(k)) m.set(k, { name: p.name, cl: p.cl, cw: p.cw, t: p.t, tape: p.tape, ids: [] }); m.get(k).ids.push(p.id); }
  const rows = [...m.values()].sort((a, b) => b.t - a.t || b.cl * b.cw - a.cl * a.cw);
  rows.forEach((r, i) => { r.code = i < 26 ? String.fromCharCode(65 + i) : 'A' + String.fromCharCode(65 + i - 26); }); return rows;
}
export const tapeMetres = parts => parts.reduce((a, p) => a + p.tape[0] * p.l + p.tape[1] * p.w, 0) / 1000;
export const feet = mm => { const q = Math.round(mm / 25.4 * 2) / 2, f = Math.floor(q / 12), i = q - f * 12; return `${f ? f + "'" : ''}${Math.floor(i) || (i % 1 ? '' : 0)}${i % 1 ? '½' : ''}"`; };
