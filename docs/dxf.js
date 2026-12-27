// Plain R12 DXF, which AutoCAD, LibreCAD and most cutting software still open. Millimetres, one unit is one mm.
import { SHEET, cutList, feet } from './wardrobe.js';
const layers = { SHEET: 8, CUT_18: 1, CUT_12: 3, CUT_6: 5, LABEL: 7, ELEVATION: 7, DIM: 4 };
export function dxf(model, sheets) {
  const o = [], g = (...a) => { for (let i = 0; i < a.length; i += 2) o.push(a[i], a[i + 1]); }, n = v => (+v).toFixed(2), txt = s => String(s).replace(/[^\x20-\x7e]/g, '?');
  const line = (l, x1, y1, x2, y2) => g(0, 'LINE', 8, l, 10, n(x1), 20, n(y1), 30, 0, 11, n(x2), 21, n(y2), 31, 0);
  const rect = (l, x, y, w, h) => { g(0, 'POLYLINE', 8, l, 66, 1, 70, 1, 10, 0, 20, 0, 30, 0); for (const [a, b] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) g(0, 'VERTEX', 8, l, 10, n(a), 20, n(b), 30, 0); g(0, 'SEQEND', 8, l); };
  const text = (l, x, y, h, s, mid) => mid ? g(0, 'TEXT', 8, l, 10, n(x), 20, n(y), 30, 0, 40, n(h), 1, txt(s), 72, 1, 73, 2, 11, n(x), 21, n(y), 31, 0) : g(0, 'TEXT', 8, l, 10, n(x), 20, n(y), 30, 0, 40, n(h), 1, txt(s));
  g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid', 72, 65, 73, 0, 40, 0, 0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER', 70, Object.keys(layers).length);
  for (const [k, c] of Object.entries(layers)) g(0, 'LAYER', 2, k, 70, 0, 62, c, 6, 'CONTINUOUS');
  g(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  const s = model.spec, code = {}; cutList(model.parts).forEach(r => r.ids.forEach(i => { code[i] = r.code; }));
  // Front view with the doors off
  for (const p of model.parts) { if (p.name === 'Door' || p.name === 'Back' || (p.slide && p.name !== 'Drawer front')) continue; const [w, h] = { X: [p.t, p.l], Y: [p.l, p.t], ZH: [p.l, p.w], XH: [p.t, p.w] }[p.turn]; rect('ELEVATION', p.at[0] - w / 2, p.at[1] - h / 2, w, h); }
  for (const r of model.rods) line('ELEVATION', r.x - r.len / 2, r.y, r.x + r.len / 2, r.y);
  const dim = (x1, y1, x2, y2, v) => { line('DIM', x1, y1, x2, y2); const u = y1 === y2; for (const [x, y] of [[x1, y1], [x2, y2]]) line('DIM', x - 20, y - 20, x + 20, y + 20); text('DIM', (x1 + x2) / 2 + (u ? 0 : -150), (y1 + y2) / 2 + (u ? 40 : 0), 45, Math.round(v), true); };
  dim(0, -320, s.width, -320, s.width); s.bays.forEach((_, i) => dim(i * s.width / s.bays.length, -160, (i + 1) * s.width / s.bays.length, -160, s.width / s.bays.length)); dim(-160, 0, -160, s.height, s.height);
  text('LABEL', 0, s.height + 100, 60, `FRONT VIEW, DOORS OFF. ${s.width} x ${s.height} x ${s.depth} mm`);
  sheets.forEach((sh, i) => { const x0 = s.width + 900 + (i % 2) * (SHEET.l + 300), y0 = -Math.floor(i / 2) * (SHEET.w + 350);
    rect('SHEET', x0, y0, SHEET.l, SHEET.w); text('LABEL', x0, y0 + SHEET.w + 50, 60, `${sh.t} mm SHEET ${sh.no}`);
    for (const p of sh.put) { const y = y0 + SHEET.w - p.y - p.h; rect('CUT_' + sh.t, x0 + p.x, y, p.w, p.h); const v = p.turned ? [p.h, p.w] : [p.w, p.h]; text('LABEL', x0 + p.x + p.w / 2, y + p.h / 2, Math.max(12, Math.min(38, p.h / 3, p.w / 11)), `${code[p.id]}  ${Math.round(v[0] * 10) / 10} x ${Math.round(v[1] * 10) / 10}`, true); } });
  g(0, 'ENDSEC', 0, 'EOF'); return o.join('\r\n') + '\r\n';
}
