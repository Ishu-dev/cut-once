import * as THREE from 'three';
import { build, clean, cutList, tapeMetres, feet, layouts, limits, SHEET } from './wardrobe.js'; import { nest } from './nest.js'; import { dxf } from './dxf.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, r1 = v => Math.round(v * 10) / 10;
const colours = { 'Bottle green': '#1f5a45', 'Oxide red': '#a2382a', 'Ink blue': '#24406e', 'Off white': '#e9e6dc', 'Bare ply': '' }, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
let spec, colour = 'Bottle green', model, sheets, rows, code = {}, open = 0, apart = 0, picked = null, want = { open: 0, apart: 0 };
{ const q = new URLSearchParams(location.hash.slice(1)), s = {}; for (const k in limits) if (q.has(k)) s[k] = q.get(k); if (q.has('bays')) s.bays = q.get('bays').split('.'); for (const k of ['doors', 'grain']) if (q.has(k)) s[k] = q.get(k) === '1'; if (Object.hasOwn(colours, q.get('colour'))) colour = q.get('colour'); spec = clean(s); }

// ---------- 3D
const canvas = $('view'), gl = new THREE.WebGLRenderer({ canvas, antialias: true }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 50, 60000), root = new THREE.Group(); scene.background = new THREE.Color('#c3cfd6'); scene.add(root, new THREE.HemisphereLight('#ffffff', '#93a3ad', 2.1));
const sun = new THREE.DirectionalLight('#fff3dc', 2.6); sun.position.set(-3500, 7000, 5200); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6500, right: 6500, top: 6500, bottom: -6500, near: 500, far: 19000 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = 6; scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000), new THREE.MeshStandardMaterial({ color: '#b4c1c9', roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -14; floor.receiveShadow = true; scene.add(floor); scene.fog = new THREE.Fog('#c3cfd6', 14000, 34000);
function paint(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
const grain = paint(1024, 256, g => { g.fillStyle = '#e3bd86'; g.fillRect(0, 0, 1024, 256); for (let i = 0; i < 150; i++) { const y = rnd() * 256, a = rnd() * 7, ph = rnd() * 6; g.strokeStyle = `rgba(${rnd() < .3 ? '255,232,190' : '140,88,36'},${.06 + rnd() * .17})`; g.lineWidth = .6 + rnd() * 2.4; g.beginPath(); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x / 210 + ph) * a); g.stroke(); } });
const layersT = paint(8, 64, g => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#a8783f' : '#ecd0a2'; g.fillRect(0, i * 8, 8, 8); } });
const ply = new THREE.MeshStandardMaterial({ map: grain, roughness: .75 }), edge = new THREE.MeshStandardMaterial({ map: layersT, roughness: .85 }), taped = new THREE.MeshStandardMaterial({ color: '#d9ae72', roughness: .6 }), lam = new THREE.MeshStandardMaterial({ roughness: .42 }), lit = new THREE.MeshStandardMaterial({ color: '#f7c600', roughness: .5 }), steel = new THREE.MeshStandardMaterial({ color: '#cfd7dc', metalness: .7, roughness: .3 }), waste = new THREE.MeshStandardMaterial({ color: '#94703f', roughness: 1, transparent: true });
const cube = new THREE.BoxGeometry(1, 1, 1), wire = new THREE.EdgesGeometry(cube), ink = new THREE.LineBasicMaterial({ color: '#3b2a14', transparent: true, opacity: .5 }), V = THREE.Vector3, face = new THREE.PlaneGeometry(1, 1);
const basis = (a, b) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, a.clone().cross(b))), ax = { x: new V(1, 0, 0), y: new V(0, 1, 0), z: new V(0, 0, 1) };
const turns = { X: basis(ax.y, ax.z), Y: basis(ax.x, ax.z), YZ: basis(ax.z, ax.x), Z: basis(ax.y, ax.x), ZH: basis(ax.x, ax.y), XH: basis(ax.z, ax.y) }, flat = basis(ax.x, ax.z), flatTurned = basis(ax.z, ax.x);
const marks = {}, mark = (c, light) => marks[c + (light ? '*' : '')] ??= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: paint(128, 128, g => { g.fillStyle = light ? '#fff' : '#1746c7'; g.font = '700 104px "Stardos Stencil",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c, 64, 70); }) });
let meshes = [], extras = [], frame = { built: 3000, cut: 6000 }, look = { a: .42, p: .16, z: 1 }, dirty = true;

function place() {
  for (const o of [...root.children]) root.remove(o); meshes = []; extras = [];
  const s = model.spec, order = { Door: 0, 'Drawer front': 1 }, seq = [...model.parts].sort((a, b) => (order[a.name] ?? (a.slide ? 2 : 3)) - (order[b.name] ?? (b.slide ? 2 : 3)) || b.at[1] - a.at[1]), rank = {}; seq.forEach((p, i) => { rank[p.id] = i / seq.length; });
  const N = sheets.length, tall = canvas.clientWidth < canvas.clientHeight * .9, cols = N < 3 ? 1 : tall || N < 7 ? 2 : N < 16 ? 3 : 4, lines = Math.ceil(N / cols), gx = SHEET.l + 170, gz = SHEET.w + 170, spot = {};
  sheets.forEach((sh, i) => { const ox = (i % cols - (cols - 1) / 2) * gx - SHEET.l / 2, oz = (Math.floor(i / cols) - (lines - 1) / 2) * gz - SHEET.w / 2; for (const p of sh.put) spot[p.id] = [new V(ox + p.x + p.w / 2, sh.t / 2, oz + p.y + p.h / 2), p.turned];
    const b = new THREE.Mesh(cube, waste); b.scale.set(SHEET.l, 6, SHEET.w); b.position.set(ox + SHEET.l / 2, -7, oz + SHEET.w / 2); b.receiveShadow = true; root.add(b); extras.push(b); });
  for (const p of model.parts) {
    const front = (p.name === 'Door' || p.name === 'Drawer front') && colours[colour], long = p.tape[0] ? front ? lam : taped : edge, short = p.tape[1] ? front ? lam : taped : edge, f = front ? lam : ply;
    const m = new THREE.Mesh(cube, [short, short, long, p.tape[0] === 1 ? edge : long, f, f]); if (p.tape[0] === 1) m.material[2] = long; m.userData = { p, mats: m.material, rank: rank[p.id], a: new V(p.at[0] - s.width / 2, p.at[1], p.at[2] - s.depth / 2), qa: turns[p.turn], b: spot[p.id][0], qb: spot[p.id][1] ? flatTurned : flat };
    m.scale.set(p.l - .6, p.w - .6, p.t - .4); m.castShadow = m.receiveShadow = true; m.add(new THREE.LineSegments(wire, ink));
    const h = Math.min(190, p.w * .72, p.l * .8), k = new THREE.Mesh(face, mark(code[p.id], front && colour !== 'Off white')), t = spot[p.id][1]; k.scale.set(h / (t ? p.w : p.l), h / (t ? p.l : p.w), 1); k.quaternion.copy(t ? basis(ax.y, ax.x.clone().negate()) : basis(ax.x, ax.y.clone().negate())); k.position.z = t ? .52 : -.52; m.add(k); m.userData.k = k; root.add(m); meshes.push(m);
  }
  for (const r of model.rods) { const b = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, r.len, 14), steel); b.rotation.z = Math.PI / 2; b.position.set(r.x - s.width / 2, r.y, r.z - s.depth / 2); b.castShadow = true; b.userData.rod = 1; root.add(b); extras.push(b); }
  frame = { built: Math.hypot(s.width * 1.08, s.height, s.depth), wide: s.width + s.depth, h: s.height, cutW: cols * gx, cutH: lines * gz }; dirty = true;
}
const ease = t => t * t * (3 - 2 * t), tmp = new V(), qy = new THREE.Quaternion();
function pose() {
  const s = model.spec;
  for (const m of meshes) { const d = m.userData, p = d.p, t = ease(Math.min(1, Math.max(0, apart * 1.75 - .75 * d.rank))); tmp.copy(d.a); m.quaternion.copy(d.qa);
    if (open && p.hinge) { const hx = p.hinge[0] - s.width / 2, hz = s.depth / 2, ang = p.hinge[1] * open * 1.72; qy.setFromAxisAngle(ax.y, ang); tmp.sub(new V(hx, 0, hz)).applyQuaternion(qy).add(new V(hx, 0, hz)); m.quaternion.premultiply(qy); }
    if (open && p.slide) tmp.z += Math.max(0, open * 1.6 - .6) * (4 - p.slide) * 105;
    if (t) { tmp.lerp(d.b, t); tmp.y += Math.sin(t * Math.PI) * 650; m.quaternion.slerp(d.qb, t); } m.position.copy(tmp); m.material = picked && code[p.id] === picked ? lit : d.mats; d.k.visible = t > .9; }
  waste.opacity = Math.min(1, Math.max(0, apart * 3 - .4)); for (const e of extras) e.visible = e.userData.rod ? apart < .12 : apart > .14;
  lam.color.set(colours[colour] || '#e3bd86');
  const u = ease(apart), W = canvas.clientWidth, H = canvas.clientHeight, asp = W / H, half = Math.tan(cam.fov * Math.PI / 360), side = asp < .9;
  const usable = side ? .56 : .66, dBuilt = Math.max(frame.h / 2 / half / usable, frame.wide / 2 / half / asp / (side ? .92 : .66)) + s.depth, dCut = Math.max(frame.cutH / 2 / half / (side ? .6 : .74), frame.cutW / 2 / half / asp / .9) + 250;
  const dist = (dBuilt + (dCut - dBuilt) * u) * look.z, pol = look.p + (1.22 - look.p) * u, az = look.a * (1 - u) + (look.a - .42) * .5 * u, ty = frame.h * (side ? .53 : .47) * (1 - u);
  scene.fog.near = dist * 1.5 + 4000; scene.fog.far = dist * 2.6 + 14000; cam.position.set(Math.sin(az) * Math.cos(pol) * dist, ty + Math.sin(pol) * dist, Math.cos(az) * Math.cos(pol) * dist); cam.lookAt(0, ty, 0);
  const sx = side ? 0 : -.1 * W * (1 - u), sy = (side ? -.05 : .015 - .045 * u) * H; cam.setViewOffset(W, H, sx, sy, W, H);
}
let shape = null; function size() { const w = canvas.clientWidth, h = canvas.clientHeight; gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true; const v = w < h * .9; if (shape !== null && shape !== v) { shape = v; place(); } shape = v; }
let last = 0; function loop(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; for (const [k, get, set] of [['open', () => open, v => { open = v; }], ['apart', () => apart, v => { apart = v; }]]) { const g = want[k] - get(); if (g) { set(Math.abs(g) < .002 || still ? want[k] : get() + g * Math.min(1, dt * (k === 'open' ? 5 : 9))); dirty = true; } }
  if (dirty && !document.hidden) { dirty = false; pose(); gl.render(scene, cam); } requestAnimationFrame(loop); }

// ---------- turn, zoom, pick
const ptr = new Map(); let moved = 0, pinch = 0; const lim = (v, a, b) => Math.min(b, Math.max(a, v));
canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, e); moved = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o.clientX, dy = e.clientY - o.clientY; ptr.set(e.pointerId, e); moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) look.z = lim(look.z * pinch / d, .35, 1.8); pinch = d; } else { look.a -= dx * .006; look.p = lim(look.p + (e.pointerType === 'touch' ? 0 : dy * .004), -.02, 1.3); } dirty = true; });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (ptr.delete(e.pointerId) && n === 'pointerup' && moved < 6 && !ptr.size) hit(e); pinch = 0; });
canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); look.z = lim(look.z * Math.exp(e.deltaY * .004), .35, 1.8); dirty = true; }, { passive: false });
canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) { e.preventDefault(); look.a += k[0]; look.p = lim(look.p + k[1], -.02, 1.3); dirty = true; } });
const ray = new THREE.Raycaster(); function hit(e) { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const h = ray.intersectObjects(meshes, false)[0]; pick(h ? code[h.object.userData.p.id] : null); }
function pick(c) { picked = c === picked ? null : c; const r = rows.find(r => r.code === picked); $('tip').classList.toggle('on', !!r); if (r) $('tip').textContent = `${r.code}: ${r.name}, ${r1(r.cl)} × ${r1(r.cw)} × ${r.t} mm, ${r.ids.length} needed`; document.querySelectorAll('[data-code]').forEach(n => n.classList.toggle('on', n.dataset.code === picked)); dirty = true; }

// ---------- page
const names = { width: 'Width', height: 'Height', depth: 'Depth', loft: 'Loft on top', plinth: 'Plinth' };
for (const k in names) { const d = el('div', 'tape'), h = el('div'), l = el('label', '', names[k]), n = el('input'), f = el('small'), r = el('input'); l.htmlFor = 'n-' + k; n.id = 'n-' + k; n.type = 'number'; r.type = 'range'; r.id = 'r-' + k; r.setAttribute('aria-label', names[k]); [n.min, n.max] = [r.min, r.max] = limits[k]; r.step = 10; f.id = 'f-' + k; const span = limits[k][1] - limits[k][0]; r.style.setProperty('--big', 50000 / span + '%'); r.style.setProperty('--small', 10000 / span + '%');
  r.oninput = () => { spec[k] = +r.value; update(); }; n.onchange = () => { spec[k] = n.value; update(); }; h.append(l, n, f); d.append(h, r); $('tapes').append(d); }
for (const [n, c] of Object.entries(colours)) { const b = el('button'); b.type = 'button'; b.title = n; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n); b.style.background = c || '#e3bd86'; b.onclick = () => { colour = n; update(); }; $('swatch').append(b); }
function bays() { $('bays').replaceChildren(...spec.bays.map((b, i) => { const d = el('div', 'bay'), s = el('select'), x = el('button', '', '−'); s.setAttribute('aria-label', `Bay ${i + 1}`); for (const [k, v] of Object.entries(layouts)) s.add(new Option(v, k, false, k === b)); s.onchange = () => { spec.bays[i] = s.value; update(); }; x.type = 'button'; x.setAttribute('aria-label', `Remove bay ${i + 1}`); x.disabled = spec.bays.length < 2; x.onclick = () => { spec.bays.splice(i, 1); bays(); update(); }; d.append(el('b', '', i + 1), s, x); return d; })); $('add').disabled = spec.bays.length >= 6; }
$('add').onclick = () => { spec.bays.push('shelves'); bays(); update(); }; $('doors').onchange = e => { spec.doors = e.target.checked; update(); }; $('grain').onchange = e => { spec.grain = e.target.checked; update(); };
$('open').onclick = () => { want.open = want.open ? 0 : 1; if (want.open && want.apart) { want.apart = 0; $('apart').value = 0; } label(); }; function label() { $('open').setAttribute('aria-pressed', !!want.open); $('open').textContent = want.open ? 'Close up' : spec.doors ? 'Open doors' : 'Open drawers'; }
$('apart').oninput = e => { want.apart = +e.target.value; if (want.apart > .02 && want.open) { want.open = 0; label(); } };
const NS = 'http://www.w3.org/2000/svg', sv = (t, a, x) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; };
function drawSheet(sh) { const f = el('figure', 'sheet'), c = el('figcaption'); c.append(el('span', '', `${sh.t} mm, sheet ${sh.no}`), el('span', '', `${Math.round(sh.used * 100)}% used`)); const s = sv('svg', { viewBox: `-4 -4 ${SHEET.l + 8} ${SHEET.w + 8}`, role: 'img', 'aria-label': `${sh.t} mm sheet ${sh.no} with ${sh.put.length} boards` }); s.append(sv('rect', { class: 's', width: SHEET.l, height: SHEET.w }));
  for (const p of sh.put) { const g = sv('g', { 'data-code': code[p.id] }), q = model.parts[p.id], cx = p.x + p.w / 2, cy = p.y + p.h / 2, tall = p.h > p.w * 1.3, a = tall ? p.w : p.h, b = tall ? p.h : p.w, big = Math.min(150, a * .5, b * .3), small = Math.min(62, a * .3, b * .11); g.onclick = () => pick(code[p.id]); g.append(sv('rect', { class: 'p', x: p.x, y: p.y, width: p.w, height: p.h }));
    const t = sv('g', { transform: `translate(${cx} ${cy})${tall ? ' rotate(-90)' : ''}` }), txt = `${r1(q.cl)} × ${r1(q.cw)}`; if (a > 150) t.append(sv('text', { class: 'c', y: -big * .3, 'font-size': big }, code[p.id]), sv('text', { y: big * .45 + small * .3, 'font-size': small }, txt)); else { const z = Math.min(64, a * .62, b * .1); t.append(sv('text', { 'font-size': z }, `${code[p.id]}  ${txt}`)); } g.append(t); s.append(g); } f.append(c, s); return f; }
const save = (name, text, type) => { const a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, tag = () => `wardrobe-${spec.width}x${spec.height}x${spec.depth}`;
$('dxf').onclick = () => save(tag() + '.dxf', dxf(model, sheets), 'application/dxf');
const tapeText = r => [r.tape[0] && `${r.tape[0]} long`, r.tape[1] && `${r.tape[1]} short`].filter(Boolean).join(', ') || 'none';
$('csv').onclick = () => save(tag() + '.csv', 'Mark,Board,Quantity,Length mm,Width mm,Thickness mm,Taped edges\r\n' + rows.map(r => [r.code, r.name, r.ids.length, r1(r.cl), r1(r.cw), r.t, `"${tapeText(r)}"`].join()).join('\r\n') + '\r\n', 'text/csv');
$('link').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(location.href); b.textContent = 'Copied'; } catch { b.textContent = 'Copy it from the address bar'; } setTimeout(() => { b.textContent = 'Copy link'; }, 1800); }; $('print').onclick = () => print();
function update() {
  spec = clean(spec); for (const k in names) { $('n-' + k).value = $('r-' + k).value = spec[k]; $('f-' + k).textContent = spec[k] ? feet(spec[k]) : 'none'; } $('doors').checked = spec.doors; $('grain').checked = spec.grain; [...$('swatch').children].forEach(b => b.setAttribute('aria-checked', b.title === colour)); $('swatch').style.visibility = 'visible'; label();
  const m = build(spec); $('say').replaceChildren(...m.errors.map(t => el('p', 'bad', t)), ...(m.errors.length ? [] : m.notes.map(t => el('p', '', t)))); $('out').hidden = !!m.errors.length; if (m.errors.length) return;
  model = m; sheets = nest(m.parts, { grain: spec.grain }); rows = cutList(m.parts); code = {}; rows.forEach(r => r.ids.forEach(i => { code[i] = r.code; }));
  const count = t => sheets.filter(s => s.t === t).length, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`; $('totals').textContent = [18, 12, 6].filter(count).map(t => `${many(count(t), 'sheet')} of ${t} mm`).join(', ');
  $('list').replaceChildren(...rows.map(r => { const t = el('tr'); t.dataset.code = r.code; t.tabIndex = 0; for (const v of [r.code, r.name, r.ids.length, r1(r.cl), r1(r.cw), r.t, tapeText(r)]) t.append(el('td', '', v)); t.onclick = () => pick(r.code); t.onkeydown = e => { if (e.key === 'Enter') pick(r.code); }; return t; }));
  const h = m.hardware, group = {}; h.rods.forEach(v => { group[v] = (group[v] || 0) + 1; }); $('buy').replaceChildren(...[`${Math.ceil(tapeMetres(m.parts) * 1.1)} m of edge tape, with 10% spare`, h.hinges && `${h.hinges} concealed hinges`, h.handles && many(h.handles, 'handle'), ...Object.entries(h.slides).map(([l, n]) => `${many(n, 'pair')} of ${l} mm drawer slides`), ...Object.entries(group).map(([l, n]) => `${many(n, 'hanging rail')}, ${l} mm long`)].filter(Boolean).map(t => el('li', '', t)));
  $('sheets').replaceChildren(...sheets.map(drawSheet)); picked = null; $('tip').classList.remove('on'); place();
  const q = new URLSearchParams(); for (const k in limits) q.set(k, spec[k]); q.set('bays', spec.bays.join('.')); q.set('doors', +spec.doors); q.set('grain', +spec.grain); q.set('colour', colour); history.replaceState(null, '', '#' + q);
}
new ResizeObserver(size).observe(canvas); bays(); update(); size(); requestAnimationFrame(loop);
document.fonts.load('700 104px "Stardos Stencil"').then(() => { for (const k in marks) { marks[k].map.dispose(); marks[k].dispose(); delete marks[k]; } place(); }).catch(() => {});
