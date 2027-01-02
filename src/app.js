import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { PANS, PLAFONDS, TYPES, PLAQUE, TABLEAU, H, FAUX_PLAFOND } from "./donnees.js";
import { calepiner } from "./calepinage.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { OUVRAGES, OUV, PAN, coupe, volumes, fourrures, fourreaux, epaisseur, passeDans } from "./derriere.js";
import { creerGTL, INFO, VUES, ORIG } from "./gtl.js";
import { RANGEES } from "./tableau.js";
import { R_MIN } from "./courbes.js";
import { CAISSON, PLACARD, REJET } from "./vmc.js";

const $ = s => document.querySelector(s), fr = (v, d = 2) => v.toFixed(d).replace(".", ","), cm = v => String(Math.round(v * 1000) / 10).replace(".", ",");
const { pieces, debit } = calepiner(), VOL = volumes(pieces), FOUR = fourreaux();
const DER = { cou: ["Gaines 230 V", "#d8412f"], net: ["Réseau, TV, fibre", "#1d8a4e"], att: ["Gaines en attente", "#8a5cd6"], air: ["Gaines de VMC", "#274b7a"], film: ["Film", "#35b3c9"], lai: ["Isolant", "#efcf57"], oss: ["Ossature", "#8b959b"] };
const MUR = Object.fromEntries([...PANS, ...PLAFONDS].map(p => [p.id, p])), NIV = ["Rez-de-chaussée", "Étage"];
const COUL = { std: 0xd9d3c4, hyd: 0x6fb487, pho: 0x6b9fd6, hab: 0xe08a3c }, CSS = { std: "#d9d3c4", hyd: "#6fb487", pho: "#6b9fd6", hab: "#e08a3c" };
const DZ = 3.3, ECART = 1.6; // hauteur d'étage, écart de la vue éclatée
const E = { niv: 0, types: new Set(Object.keys(TYPES)), couche: "vis", der: new Set(Object.keys(DER)), ouverts: new Set(), four: null, ep: true, plaf: false, num: true, mob: false, gtl: true, capots: true, app: null, vueG: null, mode: "orbite", mur: null, piece: null, place: null };

// ---------- Scène
const toile = $("#scene"), rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true });
rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .05, 100);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d4c8, 2.5)); const sol = new THREE.DirectionalLight(0xffffff, .75); sol.position.set(-6, 12, 9); scene.add(sol); const sol2 = new THREE.DirectionalLight(0xffffff, .5); sol2.position.set(7, 6, -9); scene.add(sol2);
const orb = new OrbitControls(cam, toile); orb.enableDamping = !matchMedia("(prefers-reduced-motion:reduce)").matches; orb.maxPolarAngle = Math.PI * .495; orb.minDistance = 1; orb.maxDistance = 40;
const etages = [new THREE.Group(), new THREE.Group()]; etages.forEach(g => scene.add(g));
const sombre = matchMedia("(prefers-color-scheme:dark)"), estSombre = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : sombre.matches; };
const fond = () => { scene.background = new THREE.Color(estSombre() ? 0x1b1d1a : 0xeef0ea); sale = true; }; let sale = true;

const noir = new THREE.LineBasicMaterial({ color: 0x23251f }), blanc = new THREE.LineBasicMaterial({ color: 0xd1232a });
const mats = Object.fromEntries(Object.entries(COUL).map(([k, c]) => [k, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })]));
const clairs = Object.fromEntries(Object.entries(COUL).map(([k, c]) => [k, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: .2, depthWrite: false })]));
const choisi = new THREE.MeshLambertMaterial({ color: 0xffe14d, emissive: 0x6b5400, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });

// Panneau : f(u, v) donne le point 3D
function plan(cel, f) { const p = [], i = []; for (const [a, b, c, d] of cel) { const n = p.length / 3; for (const q of [[a, b], [c, b], [c, d], [a, d]]) p.push(...f(...q)); i.push(n, n + 1, n + 2, n, n + 2, n + 3); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g; }
function traits(b, f) { const p = []; for (const [a, c, d, e] of b) p.push(...f(a, c), ...f(d, e)); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); return g; }
function etiquette(t, l, h) { const c = document.createElement("canvas"); c.width = 256; c.height = 72; const x = c.getContext("2d"); x.font = "600 50px Barlow,system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#1c1e19"; x.fillText(t, 128, 38); const T = new THREE.CanvasTexture(c); T.anisotropy = 4; const w = Math.min(l * .92, h * 3.3, .62); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 72 / 256), new THREE.MeshBasicMaterial({ map: T, transparent: true, depthWrite: false })); m.raycast = () => { }; return m; }

// Repère d'un mur vu depuis la pièce : r = direction de la droite
const miroir = w => (w.axe === "x" && w.n < 0) || (w.axe === "y" && w.n > 0);
const groupes = {};
for (const w of [...PANS, ...PLAFONDS]) {
  const g = new THREE.Group(); g.userData = { w, n: w.r ? new THREE.Vector3(0, -1, 0) : w.axe === "x" ? new THREE.Vector3(0, 0, w.n) : new THREE.Vector3(w.n, 0, 0) };
  g.userData.c = w.r ? new THREE.Vector3((w.r[0][0] + w.r[0][2]) / 2, w.z, (w.r[0][1] + w.r[0][3]) / 2) : w.axe === "x" ? new THREE.Vector3((w.a0 + w.a1) / 2, 1.5, w.at) : new THREE.Vector3(w.at, 1.5, (w.a0 + w.a1) / 2);
  groupes[w.id] = g; etages[w.niv].add(g);
}
for (const p of pieces) {
  const w = MUR[p.pan], o = new THREE.Group(), rec = (p.nbc - 1 - p.couche) * PLAQUE.e; let f, fl, cel = p.cel, bords = p.bords, lab = null;
  if (p.plaf) { f = (u, v) => [u, w.z, v]; fl = (u, v) => [u, w.z - .004, v]; }
  else if (p.tab) {
    const t = p.ouv, d = TABLEAU, at = k => w.at - w.n * k, P = (a, z, k) => w.axe === "x" ? [a, z, at(k)] : [at(k), z, a];
    const L = p.sens === "g" || p.sens === "d" ? [t.z0, t.z1] : [t.a0, t.a1]; cel = [[L[0], 0, L[1], d]]; bords = [[L[0], 0, L[1], 0], [L[0], d, L[1], d], [L[0], 0, L[0], d], [L[1], 0, L[1], d]];
    f = (u, k) => p.sens === "g" ? P(t.a0, u, k) : p.sens === "d" ? P(t.a1, u, k) : P(u, p.sens === "h" ? t.z1 : t.z0, k); fl = f;
  } else {
    const at = w.at - w.n * rec, q = k => (a, z) => w.axe === "x" ? [a, z, at + w.n * k] : [at + w.n * k, z, a]; f = q(0); fl = q(.003);
    const c = p.cel.reduce((a, b) => (b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a), L = c[2] - c[0], h = c[3] - c[1];
    if (L > .12 && h > .1) { lab = etiquette(p.num, L, h); const k = q(.006)((c[0] + c[2]) / 2, h > 2 ? c[1] + h * .52 : (c[1] + c[3]) / 2); lab.position.set(...k); lab.rotation.y = w.axe === "x" ? (w.n > 0 ? 0 : Math.PI) : w.n > 0 ? Math.PI / 2 : -Math.PI / 2; }
  }
  const m = new THREE.Mesh(plan(cel, f), mats[p.type]), l = new THREE.LineSegments(traits(bords, fl), noir); l.raycast = () => { };
  m.userData.p = p; o.add(m, l); if (lab) o.add(lab); Object.assign(p, { o, m, li: l, lab }); groupes[p.pan].add(o);
}

// ---------- Derrière les plaques
const md = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o }), MD = { lai: md(DER.lai[1], { transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide }), film: md(DER.film[1], { transparent: true, opacity: .82, depthWrite: false, side: THREE.DoubleSide }), oss: md(0xa3adb3), cou: md(DER.cou[1]), net: md(DER.net[1]), att: md(DER.att[1]), air: md(DER.air[1]), huis: md(0xefece2), sel: new THREE.MeshBasicMaterial({ color: 0xe5007d, depthTest: false, transparent: true }) };
const TRANCHE = { ...Object.fromEntries(Object.keys(COUL).map(k => [k, mats[k]])), lai: md(DER.lai[1]), vid: md(0xf7f6f0), film: md(DER.film[1]) };
// pavé : u le long du mur, t dans l'épaisseur, v en hauteur
const pave = (axe, u0, u1, t0, t1, v0, v1) => { const g = new THREE.BoxGeometry(...(axe === "x" ? [u1 - u0, v1 - v0, t1 - t0] : [t1 - t0, v1 - v0, u1 - u0])); g.translate(axe === "x" ? (u0 + u1) / 2 : (t0 + t1) / 2, (v0 + v1) / 2, axe === "x" ? (t0 + t1) / 2 : (u0 + u1) / 2); return g; };
const DEDANS = [], HUIS = [], EPS = [], BOUTS = {};
const met = (gs, m, par, u) => { if (!gs.length) return null; const x = new THREE.Mesh(mergeGeometries(gs), m); gs.forEach(g => g.dispose()); Object.assign(x.userData, u); if (!u.clic) x.raycast = () => { }; par.add(x); return x; };
const tige = (a, b, d) => { const A = new THREE.Vector3(a[0], a[2], a[1]), B = new THREE.Vector3(b[0], b[2], b[1]), L = A.distanceTo(B), g = new THREE.CylinderGeometry(d / 2, d / 2, L, 8, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; };
// Tube continu le long d'une suite de points [x, y, z]
const tuyau = (pts, d, n = 10) => {
  const V = pts.map(p => new THREE.Vector3(p[0], p[2], p[1])), pos = [], nor = [], uv = [], idx = [], t = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(); let prec = null;
  V.forEach((p, i) => { const a = V[Math.max(0, i - 1)], b = V[Math.min(V.length - 1, i + 1)], u = p.clone().sub(a).normalize(), v = b.clone().sub(p).normalize(); t.copy(u).add(v).normalize(); if (!prec) prec = Math.abs(t.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0); N.copy(prec).addScaledVector(t, -prec.dot(t)).normalize(); prec.copy(N); B.crossVectors(t, N);
    for (let j = 0; j <= n; j++) { const g = j / n * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), q = N.clone().multiplyScalar(c).addScaledVector(B, s); pos.push(p.x + q.x * d / 2, p.y + q.y * d / 2, p.z + q.z * d / 2); nor.push(q.x, q.y, q.z); uv.push(j / n, i); }
    if (i) for (let j = 0; j < n; j++) { const e = (i - 1) * (n + 1) + j, f = e + n + 1; idx.push(e, e + 1, f, f, e + 1, f + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
};
const suites = S => { const L = []; for (const s of S) { const p = L.at(-1), q = p?.at(-1); if (q && Math.hypot(...q.map((v, i) => v - s.a[i])) < .001) p.push(s.b); else L.push([s.a, s.b]); } return L; };
const coude = (a, d) => { const g = new THREE.SphereGeometry(d / 2, 8, 6); g.translate(a[0], a[2], a[1]); return g; };
for (const v of VOL) {
  const o = v.o, par = o.cloison ? etages[o.niv] : groupes[o.id], B = (c, t) => pave(o.axe, c[0], c[2], t[0], t[1], c[1], c[3]);
  const mets = (k, gs, clic) => { const m = met(gs, MD[k], par, { k, o, clic }); if (m) DEDANS.push(m); };
  mets("oss", [...[...v.mont, ...v.rails].map(c => B(c, v.os)), ...v.lignes.map(c => B(c, v.fond))]);
  if (v.la) mets("lai", v.pleinLa.map(c => B(c, v.la)), 1);
  if (v.film !== null) mets("film", v.pleinFilm.map(c => B(c, [v.film - .0004, v.film + .0004])));
  // Tranche colorée au-dessus du mur et au sol : l'épaisseur et ses couches
  const w = o.pan, cp = coupe(o.cloison ? PAN[o.A[0]] : w).couches.filter(c => c.mm), T = cp.reduce((s, c) => s + c.mm, 0), dir = o.cloison ? 1 : -w.n, t0 = o.cloison ? o.c0 : w.at, E0 = o.c1 - o.c0;
  let t = 0; for (const c of cp) { const a = t0 + dir * t / T * E0, b = t0 + dir * (t + c.mm) / T * E0; t += c.mm; const s = [Math.min(a, b), Math.max(a, b)]; met([pave(o.axe, o.a0, o.a1, ...s, o.z1, o.z1 + .006)], TRANCHE[c.k], par, {}); if (!o.z0) for (const [x, y] of o.trous.filter(q => !q.z0).reduce((S, q) => S.flatMap(([x, y]) => [[x, Math.min(y, q.a0)], [Math.max(x, q.a1), y]].filter(([x, y]) => y - x > .01)), [[o.a0, o.a1]])) met([pave(o.axe, x, y, ...s, 0, .012)], TRANCHE[c.k], etages[o.niv], {}); }
  if (o.cloison) { // huisseries et bouts de cloison
    const e = .004, gs = []; for (const q of o.trous) gs.push(pave(o.axe, q.a0 - e, q.a0 + e, o.c0, o.c1, q.z0, q.z1), pave(o.axe, q.a1 - e, q.a1 + e, o.c0, o.c1, q.z0, q.z1), pave(o.axe, q.a0, q.a1, o.c0, o.c1, q.z1 - e, q.z1 + e));
    for (const f of o.fin) { const u = f ? o.a1 : o.a0; gs.push(pave(o.axe, u - e, u + e, o.c0, o.c1, 0, o.z1)); } const m = met(gs, MD.huis, par, { o }); if (m) HUIS.push(m);
  }
  if (o.a1 - o.a0 > .9) { const s = panneau(cm(epaisseur(o) / 1000) + " cm"), u = (o.a0 + o.a1) / 2, k = (o.c0 + o.c1) / 2; s.position.set(o.axe === "x" ? u : k, o.z1 + .2, o.axe === "x" ? k : u); par.add(s); EPS.push(s); }
}
function panneau(t) { const c = document.createElement("canvas"); c.width = 220; c.height = 72; const x = c.getContext("2d"); x.fillStyle = "#1c1e19"; x.beginPath(); x.roundRect(2, 2, 216, 68, 14); x.fill(); x.font = "600 42px Barlow,system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(t, 110, 38); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T, depthTest: false, sizeAttenuation: false })); s.scale.set(.05, .0164, 1); s.renderOrder = 5; s.raycast = () => { }; return s; }
const FOURR = fourrures(); for (const { c, B } of FOURR) { const m = met(B.map(q => pave("x", q[0], q[2], q[1], q[3], c.z + .0125, c.z + .03)), MD.oss, etages[c.niv], { k: "oss", plaf: c.id }); if (m) DEDANS.push(m); }
for (const f of FOUR) {
  f.m = []; const G = {}; for (const s of f.arcs) (G[s.n + "|" + s.loc] ||= []).push(s);
  for (const [k, S] of Object.entries(G)) { const [n, loc] = k.split("|"), d = Math.max(.018, f.d / 1000), m = met(suites(S).flatMap(l => [tuyau(l, d), coude(l[0], d), coude(l.at(-1), d)]), MD[f.fam], etages[+n], { k: f.fam, f, loc, niv: +n, clic: 1 }); DEDANS.push(m); f.m.push(m); }
  for (const p of f.dessert) if (p.pos && p.plaf) { const R = p.t === "bouche" ? f.d / 2000 + .018 : .042, g = new THREE.CylinderGeometry(R, R, .045, 20); g.translate(p.pos[0], p.pos[2] + (p.t === "bouche" ? .01 : .03), p.pos[1]); const z = PLAFONDS.find(c => c.niv === p.n && !c.petit && c.r.some(q => p.pos[0] >= q[0] && p.pos[0] <= q[2] && p.pos[1] >= q[1] && p.pos[1] <= q[3])), m = met([g], MD[f.fam], etages[p.n], { k: f.fam, f, loc: z ? z.id : "plaf", niv: p.n, clic: 1 }); DEDANS.push(m); f.m.push(m); }
  for (const p of f.dessert) if (p.nrm) { const q = p.pos, h = .034, e = .02, g = new THREE.BoxGeometry(p.nrm[0] ? .04 : h * 2, h * 2, p.nrm[1] ? .04 : h * 2); g.translate(q[0] - p.nrm[0] * e, q[2], q[1] - p.nrm[1] * e); const m = met([g], MD[f.fam], etages[p.n], { k: f.fam, f, loc: OUV[p.pan].id, clic: 1 }); DEDANS.push(m); f.m.push(m); }
}

// ---------- VMC dans les combles : caisson, rejet et place du futur placard
const COMBLES = []; {
  const g = etages[1], C = CAISSON, P = PLACARD, R = REJET, aj = (m, p) => { m.raycast = () => { }; if (p) m.position.set(...p); g.add(m); COMBLES.push(m); return m; };
  aj(new THREE.Mesh(new THREE.BoxGeometry(C.x1 - C.x0, C.z1 - C.z0, C.y1 - C.y0), new THREE.MeshLambertMaterial({ color: 0xf3f4f1 })), [(C.x0 + C.x1) / 2, (C.z0 + C.z1) / 2, (C.y0 + C.y1) / 2]);
  for (const [x, z] of [[C.x0 + .05, C.z0 + .05], [C.x1 - .05, C.z0 + .05], [C.x0 + .05, C.z1 - .05], [C.x1 - .05, C.z1 - .05]]) { const s = new THREE.CylinderGeometry(.015, .015, 5.27 - C.y1, 10); s.rotateX(Math.PI / 2); aj(new THREE.Mesh(s, new THREE.MeshLambertMaterial({ color: 0x1b1c1e })), [x, z, (C.y1 + 5.27) / 2]); } // plots antivibratiles
  aj(new THREE.Mesh(new THREE.CylinderGeometry(R.d / 2, R.d / 2, R.z1 - R.z0, 20), new THREE.MeshLambertMaterial({ color: 0xb9bdb6 })), [R.x, (R.z0 + R.z1) / 2, R.y]);
  aj(new THREE.Mesh(new THREE.BoxGeometry(1.7, 2, .1), new THREE.MeshLambertMaterial({ color: 0x8c8f86, transparent: true, opacity: .35, depthWrite: false })), [4.2, 4.4, 5.33]); // pignon
  aj(new THREE.Mesh(new THREE.BoxGeometry(1.7, .03, 1.1), new THREE.MeshLambertMaterial({ color: 0xb9a98c, transparent: true, opacity: .35, depthWrite: false })), [4.2, 3.285, 4.72]); // plancher
  const b = aj(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(P.x1 - P.x0, P.z1 - P.z0, P.y1 - P.y0)), new THREE.LineDashedMaterial({ color: 0x8a5cd6, dashSize: .08, gapSize: .05 })), [(P.x0 + P.x1) / 2, (P.z0 + P.z1) / 2, (P.y0 + P.y1) / 2]); b.computeLineDistances();
  const s = panneau("VMC"); s.position.set(4.2, 6.2, 5.1); aj(s);
}

// ---------- Décor : maçonnerie au sol, dalles, repères
const gris = new THREE.MeshLambertMaterial({ color: 0x8c8f86 }), dalle = new THREE.MeshLambertMaterial({ color: 0xc9cbc2 }), bois = new THREE.MeshLambertMaterial({ color: 0xb9a98c }), ecran = new THREE.MeshLambertMaterial({ color: 0x1b1c1e }), meuble = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 }), vitre = new THREE.MeshLambertMaterial({ color: 0x9fc4d8, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false });
const boite = (n, x0, y0, x1, y1, z0, z1, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0), m); b.position.set((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2); etages[n].add(b); return b; };
const MU = .12, sols = [];
sols.push(boite(0, -.4, -.2, 11.96, 5.67, -.2, 0, dalle));
for (const r of [[-.4, -.2, 11.96, 0], [-.4, 0, 0, 5.67], [0, 5.27, 11.96, 5.47], [8, 0, 8.4, .25], [8, 3.25, 8.4, 3.72], [8, 4.59, 8.4, 5.27], [11.76, 0, 11.96, .41], [11.76, 3.11, 11.96, 5.27]]) boite(0, r[0], r[1], r[2], r[3], 0, MU, gris);
// étage : plancher percé au droit de l'escalier
for (const r of [[-.4, -.2, 8.4, 4.58], [-.4, 4.58, 4.68, 5.67], [7.06, 4.58, 8.4, 5.67], [4.68, 5.27, 7.06, 5.67]]) sols.push(boite(1, r[0], r[1], r[2], r[3], -.2, 0, dalle));
for (const r of [[-.4, -.2, 8.4, 0], [-.4, 0, 0, 5.67], [8, 0, 8.4, 5.67], [0, 5.27, 8, 5.67]]) boite(1, r[0], r[1], r[2], r[3], 0, MU, gris);
for (let i = 0; i < 14; i++) boite(0, 4.72 + i * .167, 4.62, 4.72 + (i + 1) * .167, 5.25, 0, (i + 1) * 3.3 / 15, bois);
const mobilier = [], meub = (...a) => mobilier.push(boite(...a));
meub(0, 1.484, 3.655, 3.196, 3.685, 1.0, 1.98, ecran); // TV 77"
meub(0, 8.5, 4.5, 11.6, 5.11, 0, .9, meuble); meub(0, 11.0, 3.25, 11.6, 4.5, 0, 2.1, meuble); meub(0, 8.5, 4.78, 9.15, 5.12, 1.5, 2.2, meuble); meub(0, 10.9, 4.78, 11.6, 5.12, 2.1, 2.2, meuble);
meub(1, .767, .17, 2.366, 2.17, 0, .5, meuble); meub(1, .767, .11, 2.366, .17, 0, 1.0, meuble); // lit 160 × 200
for (const w of PANS) for (const t of w.trous) if (t.fen || (w.fac && t.a1 - t.a0 > 2)) { const v = new THREE.Mesh(new THREE.PlaneGeometry(t.a1 - t.a0, t.z1 - t.z0), vitre); const k = w.at - w.n * .22; v.position.set(w.axe === "x" ? (t.a0 + t.a1) / 2 : k, (t.z0 + t.z1) / 2, w.axe === "x" ? k : (t.a0 + t.a1) / 2); if (w.axe === "y") v.rotation.y = Math.PI / 2; v.raycast = () => { }; groupes[w.id].add(v); }

// ---------- GTL et tableaux
const G = creerGTL(rendu, FOUR); groupes.GT.add(G.g); document.fonts?.ready.then(() => { G.peindre(); sale = true; });
const gtlVisible = () => E.gtl && !["GT", "GC", "EA"].some(i => E.mur === i || E.ouverts.has(i));

// ---------- Affichage
const visible = p => {
  if (!E.types.has(p.type) || E.couche === "sans" || E.ouverts.has(p.pan)) return false; if (p.plaf && !E.plaf) return false; if (p.tab) return E.couche !== "pre";
  return E.couche !== "pre" ? p.couche === p.nbc - 1 : p.couche === 0;
};
const ouvert = () => E.couche === "trans" || E.couche === "sans";
function dedans() { // ce qui se voit derrière les plaques
  const tout = ouvert(), ouv = o => tout || (o && o.pans.some(p => E.ouverts.has(p)));
  for (const m of DEDANS) { const u = m.userData, s = u.f && E.four === u.f; if (u.loc === "gtl") { m.visible = s || (!E.four && E.der.has(u.k) && (tout || (!E.capots && gtlVisible()))); m.material = s ? MD.sel : MD[u.k]; m.renderOrder = s ? 4 : 0; continue; } m.visible = s || (!(u.f && E.four) && E.der.has(u.k) && (u.loc === "combles" ? E.mode !== "visite" : u.plaf ? tout || E.ouverts.has(u.plaf) : u.f ? (u.loc === "plaf" ? tout || [...E.ouverts].some(i => MUR[i].r && MUR[i].niv === u.niv) : MUR[u.loc]?.r ? tout || E.ouverts.has(u.loc) : ["sol", "mac"].includes(u.loc) ? tout : ouv(u.loc === "GT" ? OUV.GT : OUVRAGES.find(o => o.id === u.loc))) : ouv(u.o))); if (u.f) { m.material = s ? MD.sel : MD[u.k]; m.renderOrder = s ? 4 : 0; } }
  for (const m of HUIS) m.visible = !ouv(m.userData.o) || E.couche === "trans"; for (const s of EPS) s.visible = E.ep && E.mode !== "visite" && !E.vueG;
  for (const m of COMBLES) m.visible = E.der.has("air") && E.mode !== "visite";
}
function maj() {
  etages[0].visible = E.niv !== 1; etages[1].visible = E.niv !== 0; etages[1].position.y = E.niv === 2 ? DZ + ECART : 0;
  for (const p of pieces) { p.o.visible = visible(p); const s = E.piece === p, mu = E.mur === p.pan; p.m.material = s ? choisi : (E.couche === "trans" ? clairs : mats)[p.type]; p.li.material = mu ? blanc : noir; if (p.lab) p.lab.visible = E.num && !E.vueG && !(p.pan === "GT" && gtlVisible()); }
  mobilier.forEach(m => m.visible = E.mob); G.g.visible = gtlVisible(); G.ouvrir(!E.capots); G.choisir(E.app); dedans();
  sale = true;
}
// En vue d'ensemble, un mur vu de dos s'efface pour laisser voir l'intérieur.
const tmp = new THREE.Vector3();
function faces() { for (const g of Object.values(groupes)) { const u = g.userData; if (E.mode === "visite") { g.visible = true; continue; } tmp.copy(u.c); tmp.y += g.parent.position.y; tmp.sub(cam.position); g.visible = u.w.r ? true : tmp.dot(u.n) < 0; } }

// ---------- Visite à pied
let cap = 0, incl = 0; const pos = new THREE.Vector2(6, 1.8), touches = new Set();
const LIEUX = { "Séjour": [0, 5.6, 1.0, 215], "Entrée": [0, 1.0, 4.6, 75], "WC": [0, 4.95, 4.1, 60], "Cellier": [0, 7.5, 4.9, 325], "Cuisine": [0, 9.2, 1.0, 145], "Chambre": [1, 3.9, 2.6, 300], "Bureau": [1, 7.3, 2.6, 300], "Salle d'eau": [1, 2.3, 4.7, 315], "Palier": [1, 7.4, 4.2, 280] };
const murs2D = n => PANS.filter(w => w.niv === n && !w.z0 && w.z1 > 1.5).map(w => ({ axe: w.axe, at: w.at, seg: w.trous.filter(t => !t.fen && !(w.fac)).reduce((s, t) => s.flatMap(([a, b]) => [[a, Math.min(b, t.a0)], [Math.max(a, t.a1), b]].filter(([x, y]) => y - x > .01)), [[w.a0, w.a1]]) }));
const MURS2D = [murs2D(0), murs2D(1)]; MURS2D[0].push({ axe: "x", at: 3.84, seg: [[.15, 1.19]] }, { axe: "y", at: 1.19, seg: [[3.53, 3.84]] }); // GTL et placard
function libre(x0, y0, x1, y1) { const R = .16; for (const w of MURS2D[E.niv]) { const [p0, p1, q] = w.axe === "x" ? [y0, y1, (x0 + x1) / 2] : [x0, x1, (y0 + y1) / 2]; const d0 = p0 - w.at, d1 = p1 - w.at; if ((Math.abs(d1) < R && Math.abs(d1) < Math.abs(d0)) || d0 * d1 < 0) if (w.seg.some(([a, b]) => q > a - .1 && q < b + .1)) return false; } const mx = E.niv ? 7.85 : 11.62; return x1 > .3 && x1 < mx - .15 && y1 > .2 && y1 < 5.15; }
function avance(dx, dy) { if (libre(pos.x, pos.y, pos.x + dx, pos.y)) pos.x += dx; if (libre(pos.x, pos.y, pos.x, pos.y + dy)) pos.y += dy; }
function placer() { cam.position.set(pos.x, 1.6, pos.y); cam.rotation.set(0, 0, 0); cam.rotation.order = "YXZ"; cam.rotation.y = -cap; cam.rotation.x = incl; sale = true; }
function aller(nom) { couper(); E.app = E.vueG = null; const [n, x, y, c] = LIEUX[nom]; E.place = nom; if (E.niv !== n) { E.niv = n; } E.mode = "visite"; pos.set(x, y); cap = c * Math.PI / 180; incl = 0; orb.enabled = false; cam.fov = 72; cam.updateProjectionMatrix(); placer(); maj(); boutons(); }
function allerGTL(vue = "Toute la GTL", id = null) { // vue rapprochée, de face, depuis l'entrée
  couper(); if (E.niv !== 0) E.niv = 0; E.gtl = true; for (const i of ["GT", "GC", "EA"]) E.ouverts.delete(i); E.mur = E.piece = E.four = E.place = null; E.mode = "orbite"; E.vueG = vue; E.app = id; orb.enabled = true; orb.minDistance = .22; cam.fov = 40; cam.near = .02; cam.rotation.order = "XYZ";
  const [x, z, h] = VUES[vue], a = toile.clientWidth / toile.clientHeight, l = vue === "Toute la GTL" ? 1250 : vue === "Placard" ? 640 : 400, d = Math.max(h, l / a) / 2000 / Math.tan(20 * Math.PI / 180) * 1.12; orb.target.set(ORIG.x + x / 1000, z / 1000, 3.8); cam.position.set(orb.target.x + d * .1, orb.target.y + d * .05, 3.8 + d); cam.updateProjectionMatrix(); orb.update(); maj(); fiche(); boutons();
}
const vueDe = id => { const p = G.centre(id)?.p; if (!p) return "Toute la GTL"; const z = p.y * 1000; return p.x > .4 ? "Placard" : z > 2085 || z < 220 ? "Toute la GTL" : z > 1815 ? "Télérupteurs" : z > 1165 ? "Tableau" : z > 890 ? "Enedis" : z > 610 ? "Communication" : "Réseau"; };
function choisirApp(id, vue) { if (vue || !E.vueG) return allerGTL(vueDe(id), id); E.app = id; E.mur = E.piece = E.four = null; maj(); fiche(); boutons(); }
function orbite(v) { couper(); E.app = E.vueG = null; orb.minDistance = 1; cam.near = .05;
  E.mode = "orbite"; E.place = null; orb.enabled = true; cam.fov = 45; cam.rotation.order = "XYZ"; const etroit = toile.clientWidth / toile.clientHeight < 1, k = (etroit ? 1.75 : 1.05) * (E.niv === 2 ? 1.35 : 1), cx = E.niv === 1 ? 4 : 5.7, cy = 2.7;
  const h = E.niv === 2 ? 3.6 : .8; orb.target.set(cx, h, cy);
  if (v === "haut") cam.position.set(cx, h + (E.niv === 2 ? 17 : 15.5) * k, cy + .01); else cam.position.set(cx - 5.2 * k, h + 9.2 * k + (E.niv === 2 ? 1 : 0), cy + 9.5 * k);
  cam.updateProjectionMatrix(); orb.update(); maj(); boutons();
}

// ---------- Interface
const chip = (b, on) => b.setAttribute("aria-pressed", on);
function boutons() {
  document.querySelectorAll("#niv button").forEach(b => chip(b, +b.dataset.v === E.niv)); document.querySelectorAll("#couche button").forEach(b => chip(b, b.dataset.v === E.couche));
  document.querySelectorAll("#legende button").forEach(b => chip(b, E.types.has(b.dataset.t))); chip($("#plaf"), E.plaf); chip($("#num"), E.num); chip($("#mob"), E.mob); chip($("#ep"), E.ep);
  chip($("#gtl"), E.gtl); $("#gtlbar").hidden = !E.vueG; document.querySelectorAll("#gtlbar [data-vue]").forEach(b => chip(b, b.dataset.vue === E.vueG)); $("#capots").textContent = E.capots ? "Ouvrir les capots" : "Remettre les capots"; $("#legende").hidden = !!E.vueG;
  const d = (ouvert() || E.ouverts.size > 0) && !E.vueG; $("#derriere").hidden = !d; document.querySelectorAll("#derriere button").forEach(b => chip(b, E.der.has(b.dataset.d)));
  document.querySelectorAll("#lieux button").forEach(b => chip(b, b.dataset.l === "GTL" ? !!E.vueG : b.dataset.l === E.place)); document.body.classList.toggle("visite", E.mode === "visite");
}
$("#legende").innerHTML = Object.entries(TYPES).map(([k, t]) => `<button data-t="${k}" aria-pressed="true"><i style="background:${CSS[k]}"></i>${t.nom}</button>`).join("");
$("#derriere").innerHTML = Object.entries(DER).map(([k, [n, c]]) => `<button data-d="${k}"><i style="background:${c}"></i>${n}</button>`).join("");
$("#gtlbar").innerHTML = `<button id="capots" type="button"></button><span class="sep"></span>` + Object.keys(VUES).map(v => `<button data-vue="${v}">${v}</button>`).join("");
$("#lieux").innerHTML = `<button data-v="ens">Vue d'ensemble</button><button data-v="haut">Vue de dessus</button><button data-l="GTL">GTL et tableaux</button><span class="sep"></span>` + Object.keys(LIEUX).map(l => `<button data-l="${l}">${l}</button>`).join("");
addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.closest("#niv")) { E.niv = +b.dataset.v; fermer(); orbite(); }
  else if (b.closest("#couche")) { E.couche = b.dataset.v; if (E.piece && !visible(E.piece)) E.piece = null; maj(); fiche(); boutons(); }
  else if (b.closest("#legende")) { const t = b.dataset.t; E.types.has(t) ? E.types.delete(t) : E.types.add(t); maj(); boutons(); }
  else if (b.closest("#derriere")) { const t = b.dataset.d; E.der.has(t) ? E.der.delete(t) : E.der.add(t); maj(); boutons(); }
  else if (b.id === "gtl") { E.gtl = !E.gtl; if (!E.gtl && E.vueG) { fermer(); orbite(); } maj(); boutons(); }
  else if (b.id === "capots") { E.capots = !E.capots; maj(); boutons(); }
  else if (b.dataset.vue) allerGTL(b.dataset.vue); else if (b.dataset.app) choisirApp(b.dataset.app, true); else if (b.id === "retourG") { E.app = null; maj(); fiche(); }
  else if (b.id === "ep") { E.ep = !E.ep; maj(); boutons(); }
  else if (b.id === "ouvrir") { E.ouverts.has(E.mur) ? E.ouverts.delete(E.mur) : E.ouverts.add(E.mur); E.piece = null; maj(); fiche(true); boutons(); $("#ouvrir").focus(); }
  else if (b.id === "plafs") { const o = plafsOuverts(); PLAFS.forEach(i => o ? E.ouverts.delete(i) : E.ouverts.add(i)); maj(); fiche(true); boutons(); $("#plafs").focus(); }
  else if (b.id === "refermer") { E.ouverts.clear(); maj(); fiche(); boutons(); }
  else if (b.dataset.f) choisirFour(FOUR[+b.dataset.f], true);
  else if (b.id === "plaf") { E.plaf = !E.plaf; maj(); boutons(); } else if (b.id === "mob") { E.mob = !E.mob; maj(); boutons(); } else if (b.id === "num") { E.num = !E.num; maj(); boutons(); }
  else if (b.dataset.l === "GTL") allerGTL(); else if (b.dataset.l) { fermer(); aller(b.dataset.l); } else if (b.closest("#lieux")) { const g = E.vueG; orbite(b.dataset.v); if (g) fiche(); }
  else if (b.dataset.mur) choisirMur(b.dataset.mur, true); else if (b.id === "retour") fermer();
});
// Coupe la maison devant le mur choisi, pour que rien ne le cache
const coupeVue = new THREE.Plane(), dansCoupe = h => !rendu.clippingPlanes.length || coupeVue.distanceToPoint(h.point) > 0;
function couper(w) {
  rendu.clippingPlanes = []; sale = true; if (!w) return;
  const d = Math.min(3.2, ...PANS.filter(q => q.niv === w.niv && q.axe === w.axe && q.n === -w.n && q.a0 < w.a1 - .3 && q.a1 > w.a0 + .3).map(q => (q.at - w.at) * w.n).filter(v => v > .5)) - .03;
  const n = groupes[w.id].userData.n; coupeVue.normal.copy(n).negate(); coupeVue.constant = (w.at + w.n * d) * w.n; rendu.clippingPlanes = [coupeVue];
}
function fermer() { couper(); E.mur = E.piece = E.four = E.app = null; maj(); fiche(); }
function choisirMur(id, vue) {
  if (vue) couper();
  const w = MUR[id]; if (E.vueG) { orbite(); } E.app = null; E.mur = id; E.piece = E.four = null; if (w.r) E.plaf = true;
  if (vue) { if (E.mode === "visite" && E.niv === w.niv) { } else if (E.niv !== 2 && E.niv !== w.niv) { E.niv = w.niv; orbite(); } if (E.mode === "visite" && w.r) leverYeux(w); else if (E.mode === "visite") regarder(w); else if (w.r) { const c = groupes[id].userData.c, y = groupes[id].parent, L = Math.max(...w.r.map(q => Math.max(q[2] - q[0], q[3] - q[1]))); etages[1].position.y = E.niv === 2 ? DZ + ECART : 0; orb.target.set(c.x, 2.9 + y.position.y, c.z); cam.position.copy(orb.target).add(new THREE.Vector3(0, L * 1.25 + 2, .9)); orb.update(); } else { const g = groupes[id].userData, k = groupes[id].parent, L = Math.max(w.a1 - w.a0, 3); etages[1].position.y = E.niv === 2 ? DZ + ECART : 0; orb.target.copy(g.c).setY(1.4 + k.position.y); if (E.niv !== 2) couper(w); cam.position.copy(orb.target).addScaledVector(g.n, L * 1.15 + 1.6).add(new THREE.Vector3(0, 2.6, 0)); orb.update(); } }
  maj(); fiche(); boutons();
}
function leverYeux(w) { const c = groupes[w.id].userData.c; if (!w.r.some(q => pos.x > q[0] && pos.x < q[2] && pos.y > q[1] && pos.y < q[3])) pos.set(c.x, c.z); incl = .85; placer(); }
function regarder(w) { const c = groupes[w.id].userData.c, d = Math.min(2.4, 1 + (w.a1 - w.a0) / 2); pos.set(c.x + groupes[w.id].userData.n.x * d, c.z + groupes[w.id].userData.n.z * d); pos.x = Math.max(.35, Math.min(pos.x, E.niv ? 7.6 : 11.4)); pos.y = Math.max(.3, Math.min(pos.y, 5.05)); cap = Math.atan2(c.x - pos.x, -(c.z - pos.y)); incl = 0; placer(); }

// Élévation cotée du mur, vu depuis la pièce
function elevation(w) {
  const vis = pieces.filter(p => p.pan === w.id && !p.tab && (w.r || (E.couche !== "pre" ? p.couche === p.nbc - 1 : p.couche === 0)));
  const k = 100, X0 = w.r ? Math.min(...w.r.map(r => r[0])) : w.a0, X1 = w.r ? Math.max(...w.r.map(r => r[2])) : w.a1, Y0 = w.r ? Math.min(...w.r.map(r => r[1])) : w.z0, Y1 = w.r ? Math.max(...w.r.map(r => r[3])) : w.z1;
  const mi = !w.r && miroir(w), x = v => (mi ? X1 - v : v - X0) * k, y = v => (w.r ? v - Y0 : Y1 - v) * k, W = (X1 - X0) * k, Hh = (Y1 - Y0) * k, t = Math.max(11, Math.min(22, Math.max(W / 24, Hh / 20)));
  let s = "";
  for (const p of vis) {
    const sel = E.piece === p; s += `<g class="pl" data-n="${p.num}" tabindex="0" role="button" aria-label="Plaque ${p.num}">` + p.cel.map(c => `<rect x="${Math.min(x(c[0]), x(c[2]))}" y="${Math.min(y(c[1]), y(c[3]))}" width="${(c[2] - c[0]) * k + .4}" height="${(c[3] - c[1]) * k + .4}" fill="${sel ? "#ffe14d" : CSS[p.type]}"/>`).join("") + p.bords.map(b => `<line x1="${x(b[0])}" y1="${y(b[1])}" x2="${x(b[2])}" y2="${y(b[3])}"/>`).join("");
    const c = p.cel.reduce((a, b) => (b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a), n = p.num.split("-")[1]; if ((c[2] - c[0]) * k > t * .8 && (c[3] - c[1]) * k > t) s += `<text x="${(x(c[0]) + x(c[2])) / 2}" y="${(y(c[1]) + y(c[3])) / 2 + t * .35}" font-size="${t}" class="n">${n}</text>`; s += "</g>";
  }
  if (!w.r && (ouvert() || E.ouverts.has(w.id))) { // montants et gaines repérés sur l'élévation
    const o = OUV[w.id], v = VOL.find(q => q.o === o); if (E.der.has("oss")) for (const m of v.mont) if (m[2] > X0 && m[0] < X1) s += `<rect class="mt" x="${Math.min(x(m[0]), x(m[2]))}" y="${y(m[3])}" width="${(m[2] - m[0]) * k}" height="${(m[3] - m[1]) * k}"/>`;
    for (const f of FOUR) if (E.der.has(f.fam) || E.four === f) for (const q of f.arcs) if (q.loc === o.id) { const i = w.axe === "x" ? 0 : 1, a = Math.max(X0, Math.min(X1, q.a[i])), b = Math.max(X0, Math.min(X1, q.b[i])); if ((q.a[i] < X0 && q.b[i] < X0) || (q.a[i] > X1 && q.b[i] > X1)) continue; s += `<line class="fr" x1="${x(a)}" y1="${y(q.a[2])}" x2="${x(b)}" y2="${y(q.b[2])}" style="stroke:${E.four === f ? "#e5007d" : DER[f.fam][1]};stroke-width:${f.fam === "air" ? f.d / 10 : Math.max(3, f.d / 6)}"/>`; }
  }
  if (w.r && (ouvert() || E.ouverts.has(w.id))) { // fourrures, gaines et points lumineux sur le plan du plafond
    if (E.der.has("oss")) for (const b of FOURR.find(q => q.c === w)?.B || []) s += `<rect class="mt" x="${x(b[0])}" y="${y(b[1])}" width="${(b[2] - b[0]) * k}" height="${(b[3] - b[1]) * k}"/>`;
    for (const f of FOUR) if (E.four ? E.four === f : E.der.has(f.fam)) { const c = E.four === f ? "#e5007d" : DER[f.fam][1]; for (const q of f.arcs) if (q.loc === w.id) s += `<line class="fr" x1="${x(q.a[0])}" y1="${y(q.a[1])}" x2="${x(q.b[0])}" y2="${y(q.b[1])}" style="stroke:${c};stroke-width:${Math.max(2, f.d / 10)}"/>`; for (const p of f.dessert) if (p.pos && p.plaf && f.segs.some(q => q.loc === w.id) && w.r.some(q => p.pos[0] >= q[0] && p.pos[0] <= q[2] && p.pos[1] >= q[1] && p.pos[1] <= q[3]) && p.n === w.niv) s += `<circle cx="${x(p.pos[0])}" cy="${y(p.pos[1])}" r="9" fill="#fff" stroke="${c}" stroke-width="4"/>`; }
  }
  const bas = w.r ? [] : [...new Set(vis.flatMap(p => [p.bb[0], p.bb[2]]))].sort((a, b) => a - b);
  for (let i = 0; i < bas.length - 1; i++) { const a = x(bas[i]), b = x(bas[i + 1]), m = (a + b) / 2, l = Math.abs(a - b); s += `<path d="M${a} ${Hh + t * .5}v${t * .7}M${b} ${Hh + t * .5}v${t * .7}M${a} ${Hh + t * .85}H${b}" class="cote"/>`; if (l > t * 1.5) s += `<text x="${m}" y="${Hh + t * 2.2}" font-size="${t * .95}" class="c">${cm(bas[i + 1] - bas[i])}</text>`; }
  return `<svg id="elev"${(ouvert() || E.ouverts.has(w.id)) ? ' class="ouvert"' : ""} viewBox="${-6} ${-6} ${W + 12} ${Hh + (w.r ? 12 : t * 2.8 + 6)}" role="img" aria-label="Élévation du mur">${s}</svg><p class="mut petit">${w.r ? "Vu de dessus, la façade rue est à gauche." : "Vu depuis la pièce. Cotes en cm."}</p>`;
}
const liste = (a) => `<dl>${a.filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
const murDe = l => l === "GT" || l === "gtl" ? "GTL" : l === "plaf" ? "plafond" : l === "sol" ? "sol" : l === "mac" ? "mur maçonné" : null;
function choisirFour(f, liste) { if (!liste || !E.mur) E.mur = null; E.piece = E.app = null; E.four = f; if (E.vueG) { liste = true; E.vueG = null; E.niv = -1; } const N = new Set(f.m.map(m => etages.indexOf(m.parent))), v = N.size > 1 ? 2 : [...N][0]; if (liste && !E.mur && E.niv !== v) { E.niv = v; orbite(); } maj(); fiche(); boutons(); }
const btF = (f, t) => `<button data-f="${f.id}"><i style="background:${DER[f.fam][1]}"></i><span>${f.nom}<small>${t}</small></span></button>`;
function ficheFour(fr0) {
  const w = E.mur && MUR[E.mur], mac = fr0.dessert.some(p => p.mac && !DEH(p)), d = fr0.dessert.filter(p => p.pos || p.t === "sup" || !p.t), notes = [fr0.note, fr0.colonne && "Il monte à l'étage dans la cloison entre la chambre et la salle d'eau, hors de la douche.", mac && "Une prise est sur le mur de droite, sans doublage : il faut une saignée.", fr0.d >= 20 && fr0.segs.some(s => OUV[s.loc]?.sys === "fac") && "Derrière les façades, le vide des fourrures fait environ 17 mm : ce diamètre ne passe pas sans avancer un peu la plaque."].filter(Boolean);
  return `<button id="retour" type="button">${w ? "Fermer" : "Tous les murs"}</button><p class="lieu">${fr0.fam === "air" ? "Gaine d'air" : "Gaine électrique " + fr0.rep}</p><h2>${fr0.nom}</h2>` + liste([["Diamètre", `Ø ${fr0.d} mm`], ["Contenu", fr0.cable], ["Plafonds", passeDans(fr0).map(c => c.piece).join(", ")], ["Plus petite courbe", fr0.rayon && fr0.fam !== "air" ? `Rayon de ${Math.round(fr0.rayon * 100)} cm sur le trajet, ${String(R_MIN[fr0.d] * 100).replace(".", ",")} cm au minimum pour ce diamètre` : null], ["Longueur", fr0.long ? `Environ ${Math.ceil(fr0.long)} m` : null], ["Dessert", fr0.dessert.map(p => p.piece + (p.pan ? `, ${(PAN[p.pan].nom[0].toLowerCase() + PAN[p.pan].nom.slice(1))} (${p.pan})` : "")).filter((v, i, a) => a.indexOf(v) === i).join("<br>")]]) + notes.map(n => `<p>${n}</p>`).join("") + (fr0.appareil ? `<h3>Départ à la GTL</h3><div class="app">${btA(INFO[fr0.appareil])}</div>` : "") + `<p class="mut petit">Trajet et hauteur proposés, à valider avant la pose.${fr0.fam === "air" ? "" : " Longueur sans les réserves de câble."}</p>`;
}
const DEH = p => p.piece === "Extérieur";
function coupeH(w) { // coupe horizontale à l'échelle
  const { total, couches } = coupe(w); if (!total) return `<h3>Épaisseur</h3><p>${w.petit ? "Une plaque de 12,5 mm." : `Plaque de 12,5 mm, puis fourrure de 18 mm. Faux plafond ${cm(3 - w.z)} cm sous le plafond existant${w.z < FAUX_PLAFOND - .01 ? ", pour laisser passer les gaines de VMC" : ""}.`}</p>`;
  const k = 300 / (total + 24), col = { ...CSS, lai: DER.lai[1], vid: "#f7f6f0", film: DER.film[1], mur: "#8c8f86" }; let x = 0, s = "";
  couches.forEach((c, i) => { const l = c.k === "mur" ? 24 : c.mm; if (c.k === "film") s += `<line x1="${x * k}" x2="${x * k}" y1="0" y2="64" style="stroke:${col.film};stroke-width:3"/>`; else s += `<rect x="${x * k}" y="0" width="${l * k}" height="64" fill="${col[c.k]}"/>`; x += l; });
  return `<h3>Épaisseur : ${cm(total / 1000)} cm</h3><svg id="coupe" viewBox="-2 -2 304 98" role="img" aria-label="Coupe du mur, ${cm(total / 1000)} cm">${s}<path d="M0 72v10M${total * k} 72v10M0 77H${total * k}" class="cote"/><text x="${total * k / 2}" y="95">${cm(total / 1000)} cm</text></svg><ol class="couches">${couches.map(c => `<li><i style="background:${col[c.k]}"></i><span>${c.nom}</span><b>${c.mm ? String(c.mm).replace(".", ",") + " mm" : ""}</b></li>`).join("")}</ol><p class="mut petit">De la pièce vers l'arrière.</p>`;
}
function dansMur(w) { // gaines qui passent dans ce mur, avec leur position
  if (w.r) return w.petit ? "" : gainesPlafond(w); const o = OUV[w.id], i = w.axe === "x" ? 0 : 1, L = FOUR.map(f => { const S = f.segs.filter(s => s.loc === o.id && Math.max(s.a[i], s.b[i]) > w.a0 - .01 && Math.min(s.a[i], s.b[i]) < w.a1 + .01), V = [...new Set(S.filter(s => Math.abs(s.a[2] - s.b[2]) > .05).map(s => Math.round((miroir(w) ? w.a1 - s.a[i] : s.a[i] - w.a0) * 100)))].sort((a, b) => a - b); return S.length && [f, V]; }).filter(Boolean);
  return `<h3>Gaines dans ce mur</h3>` + (L.length ? `<div class="four">${L.map(([f, V]) => btF(f, `Ø ${f.d}, ${V.length ? "à " + V.join(" et ") + " cm du bord gauche" : "à l'horizontale"}`)).join("")}</div>` : `<p>Aucune gaine prévue ici.</p>`);
}
function gene(w, p) { // une boîte de 7 cm ne peut pas tomber sur une fourrure ni sur un joint
  const [x, y] = p.pos, B = FOURR.find(q => q.c === w)?.B || []; if (B.some(b => x > b[0] - .036 && x < b[2] + .036 && y > b[1] - .036 && y < b[3] + .036)) return ". Tombe sur une fourrure : à décaler de quelques centimètres";
  return pieces.some(q => q.pan === w.id && q.bords.some(b => Math.abs(b[0] - b[2]) < .001 ? Math.abs(x - b[0]) < .05 && y > Math.min(b[1], b[3]) && y < Math.max(b[1], b[3]) : Math.abs(y - b[1]) < .05 && x > Math.min(b[0], b[2]) && x < Math.max(b[0], b[2]))) ? ". Tombe sur un joint de plaque : à décaler de quelques centimètres" : "";
}
const PLAFS = PLAFONDS.filter(c => !c.petit).map(c => c.id), plafsOuverts = () => PLAFS.every(i => E.ouverts.has(i));
function gainesPlafond(w) { // d'abord ce qui sort ici (lumières), puis ce qui traverse
  const X0 = Math.min(...w.r.map(q => q[0])), Y0 = Math.min(...w.r.map(q => q[1])), P = [], T = [];
  for (const f of FOUR) { const S = f.segs.filter(s => s.loc === w.id && (Math.abs(s.a[0] - s.b[0]) > .05 || Math.abs(s.a[1] - s.b[1]) > .05)), pts = f.dessert.filter(p => p.pos && p.n === w.niv && p.plaf && w.r.some(q => p.pos[0] >= q[0] && p.pos[0] <= q[2] && p.pos[1] >= q[1] && p.pos[1] <= q[3])); if (pts.length) P.push([f, pts.map(p => `${pts.length > 1 ? p.nom.replace(/^Éclairage (de la |de l'|du )?/, "").replace(/^./, c => c.toUpperCase()) + " : " : ""}à ${Math.round((p.pos[0] - X0) * 100)} cm de la gauche et ${Math.round((p.pos[1] - Y0) * 100)} cm du haut${gene(w, p)}`).join("<br>")]); else if (S.length) { const g = S.reduce((a, b) => Math.hypot(b.a[0] - b.b[0], b.a[1] - b.b[1]) > Math.hypot(a.a[0] - a.b[0], a.a[1] - a.b[1]) ? b : a), h = Math.abs(g.a[0] - g.b[0]) > .002; T.push([f, `Ø ${f.d}, ${h ? "à " + Math.round((g.a[1] - Y0) * 100) + " cm du haut" : "à " + Math.round((g.a[0] - X0) * 100) + " cm de la gauche"}`]); } }
  const B = L => `<div class="four">${L.map(([f, t]) => btF(f, t)).join("")}</div>`;
  return (P.length ? `<h3>Sorties dans ce plafond</h3>` + B(P) : "") + `<h3>Gaines qui traversent</h3>` + (T.length ? `<p class="mut petit">${T.length} gaines, repérées sur le plan ci-dessus.</p>` + B(T) : `<p>Aucune gaine ne traverse ce plafond.</p>`);
}
const btA = (e, t) => `<button data-app="${e.id}"><b>${e.l || ""}</b><span>${e.nom.replace(/^[A-ZÉ0-9-]+ – /, "").replace(/^Télérupteur – /, "").replace(/^./, c => c.toUpperCase())}${t ? `<small>${t}</small>` : ""}</span></button>`;
function ficheGTL() {
  const bl = l => l.map(i => btA({ ...INFO[i], l: "" })).join(""), dt = (t, n, h) => `<details class="app"><summary>${t}<span>${n}</span></summary>${h}</details>`;
  return `<h2>GTL et tableaux</h2><p>Touche un appareil pour voir son rôle, sa référence et les gaines qui en partent. Ouvre les capots pour voir les fils.</p><h3>Tableaux</h3>` + RANGEES.map((r, i) => dt(i ? r.t : "Télérupteurs", r.items.length, `<p class="mut petit">${i ? r.s.replace(/^./, c => c.toUpperCase()) : "11 retenus, 5 places en option, 2 libres"}.</p>` + r.items.map(e => btA(e, e.k === "dj" ? `${e.cal} A, ${e.ref.replace("Legrand ", "")}` : e.k === "id" ? `${e.cal} A, 30 mA type ${e.bas ? "F" : "A"}` : e.opt ? "En option" : "")).join(""))).join("")
    + `<h3>Reste de la GTL</h3><div class="app">${bl(["GTL_GOUL", "GTL_PC", "LINKY", "AGCP", "GTL_COM", "C_DTIO", "C_ALIM", "GTL_SUP", "C_CORE", "C_SW2", "BT", "GTL_TERRE", "PLACARD", "NAS", "NUC"])}</div><h3>Ce qui est exact</h3><p class="mut">Les hauteurs, l'ordre des appareils, les calibres et les références viennent de ton schéma du tableau. Le dessin des appareils, le trajet des fils et le placard sont une représentation. Aucune porte n'est dessinée, car elles ne sont pas décidées.</p>`;
}
function ficheApp(id) {
  const e = INFO[id], F = G.gai.filter(([f, a]) => a === id || INFO[a].cir === id).map(([f]) => f), R = FOUR.filter(f => f.appareil === id && !F.includes(f)), al = e.am?.startsWith("PG-") ? e.am.slice(3) : e.am, av = Object.values(INFO).filter(q => q.am === id || q.am === "PG-" + id || (q.k === "tl" && q.cir === id));
  return `<button id="retourG" type="button" class="ret">Toute la GTL</button><p class="lieu">${e.lieu}</p><h2>${e.nom}</h2>${e.opt ? `<p><strong>En option, pas encore posé.</strong></p>` : ""}${e.usage ? `<p>${e.usage}</p>` : ""}` + liste([["Type", e.type], ["Appareil", e.app], ["Calibre", e.cal && e.cal + " A"], ["Référence", e.ref], ["Section", e.sec], ["Conducteur", e.cond], ["Alimente", e.pts?.join("<br>")], ...(e.infos || [])]) + (e.note ? `<p class="mut">${e.note}</p>` : "")
    + (al && INFO[al] ? `<h3>Alimenté par</h3><div class="app">${btA(INFO[al])}</div>` : "") + (av.length ? `<h3>Alimente</h3><div class="app">${[...new Map(av.map(q => [q.id, q])).values()].map(q => btA(q)).join("")}</div>` : "") + (F.length + R.length ? `<h3>Gaines dans la maison</h3><div class="four">${[...F, ...R].map(f => btF(f, `${f.rep}, Ø ${f.d}`)).join("")}</div>` : "");
}
function fiche(garde) {
  const f = $("#fiche"); if (E.app || E.vueG) { f.innerHTML = E.app ? ficheApp(E.app) : ficheGTL(); f.scrollTop = 0; return; } if (E.four) { f.innerHTML = ficheFour(E.four); f.scrollTop = 0; return; }
  if (!E.mur) {
    const tot = Object.values(debit).reduce((s, d) => s + d.plaques, 0);
    const mu = n => { const P = {}; for (const w of [...PANS, ...PLAFONDS]) if (w.niv === n) (P[w.piece] ||= []).push(w); return Object.entries(P).map(([p, l]) => `<details><summary>${p}<span>${l.length}</span></summary>${l.map(w => `<button data-mur="${w.id}"><b>${w.id}</b>${w.nom}</button>`).join("")}</details>`).join(""); };
    f.innerHTML = `<h2>${tot} plaques à prévoir</h2><p>Touche une plaque dans la maison, ou choisis un mur ci-dessous, pour voir ses découpes.</p>
    <table><thead><tr><th>Plaque 3,00 × 1,20</th><th>Calepinage</th><th>Liste d'achat</th></tr></thead><tbody>${Object.entries(TYPES).map(([k, t]) => `<tr><td><i style="background:${CSS[k]}"></i>${t.nom}</td><td>${debit[k].plaques}</td><td>${t.liste}</td></tr>`).join("")}</tbody></table>
    <p class="mut petit">Calepinage : chutes réutilisées au mieux, sans casse. La liste d'achat ajoute 5 % de marge, arrondis à la plaque supérieure.</p>` + [0, 1].filter(n => E.niv === 2 || E.niv === n).map(n => `<h3>${NIV[n]}</h3>${mu(n)}`).join("") + `<h3>VMC</h3><p class="mut">Caisson sur le pignon, dans les combles. Affiche l'étage ou les deux niveaux pour le voir.</p><div class="four">${FOUR.filter(q => q.fam === "air").map(q => btF(q, `Ø ${q.d}, environ ${fr(q.long, 1)} m`)).join("")}</div><h3>Gaines électriques</h3><p class="mut">Touche-en une pour suivre son trajet depuis la GTL.</p><button id="plafs" type="button">${plafsOuverts() ? "Remettre les plafonds" : "Ouvrir tous les plafonds"}</button>` + [0, 1].filter(n => E.niv === 2 || E.niv === n).map(n => { const P = {}; for (const q of FOUR) if (q.n === n && q.fam !== "air") (P[(q.dessert[0]?.piece || "Autres").replace("Dégagement et escalier", "Entrée").replace("Chambre 01", "Chambre")] ||= []).push(q); return Object.entries(P).map(([p, l]) => `<details><summary>${p}<span>${l.length}</span></summary><div class="four">${l.map(q => btF(q, `${q.rep}, Ø ${q.d}`)).join("")}</div></details>`).join(""); }).join("") + (E.ouverts.size ? `<button id="refermer" type="button">Remettre toutes les plaques</button>` : "") + `<h3>Hypothèses</h3><p class="mut">Les points électriques viennent de ton plan électrique. Le trajet des gaines et leur hauteur sont une proposition. L'eau et le chauffage ne sont pas dessinés. </p><p class="mut">Hauteur de 3,00 m partout, à confirmer dans l'extension. Hauteurs et allèges de plusieurs fenêtres supposées. Étage mesuré sur image, à 1 ou 2 cm près. Recoupe chaque mur sur place avant de découper.</p>`; return;
  }
  const w = MUR[E.mur], P = pieces.filter(p => p.pan === w.id), p = E.piece; let h = `<button id="retour" type="button">Tous les murs</button><p class="lieu">${w.piece}, ${NIV[w.niv].toLowerCase()}</p><h2>${w.nom}</h2>` + `<button id="ouvrir" type="button" aria-pressed="${E.ouverts.has(w.id)}">${E.ouverts.has(w.id) ? "Remettre les plaques" : w.r ? "Ouvrir ce plafond" : "Ouvrir ce mur"}</button>` + elevation(w);
  if (p) {
    const ent = !p.tab && p.aire > p.l * p.h - .001, d = p.plaf ? [Math.max(p.l, p.h), Math.min(p.l, p.h)] : [p.h, p.l], dec = p.tab ? "Bande de tableau" : ent ? (d[0] > 2.999 && d[1] > 1.199 ? "Plaque entière" : "Coupe droite") : "Découpe autour d'une ouverture ou d'un angle";
    h += `<h3><i style="background:${CSS[p.type]}"></i>Plaque ${p.num}</h3>` + liste([["Type", TYPES[p.type].nom], ["Dimensions", `${cm(d[0])} × ${cm(d[1])} cm`], ["Découpe", dec], ["Épaisseur", p.nbc > 1 ? (p.couche ? "2e, visible" : "1re, cachée") : "Unique"], ["Débitée dans", `${TYPES[p.type].court} n° ${p.stock}`], ["Partage cette plaque", pieces.filter(q => q !== p && q.type === p.type && q.stock === p.stock).map(q => q.num).join(", ") || "Aucun autre morceau"]]);
  }
  h += coupeH(w) + dansMur(w);
  const mm = w.r ? null : w.z1 - w.z0 > 2.9 ? "Coupe les plaques 1 cm plus court que la hauteur, avec une cale en pied." : null;
  h += `<h3>${w.r ? "Le plafond" : "Le mur"}</h3>` + liste([["Repère", w.id], ["Système", w.sys], ["Dimensions", w.r ? null : `${fr(w.a1 - w.a0)} × ${fr(w.z1 - w.z0)} m`], ["Plaques", w.couches ? w.couches.map(c => TYPES[c].nom).join(" puis ") : TYPES[w.type].nom], ["Morceaux", String(P.length)], ["À noter", w.hypo || mm]]);
  f.innerHTML = h; if (!garde) f.scrollTop = 0;
}
const parNum = n => pieces.find(p => p.num === n);
function choisirPlaque(p) { E.app = null; E.mur = p.pan; E.piece = p; E.four = null; maj(); fiche(); document.body.classList.add("ouvert"); }
$("#fiche").addEventListener("click", e => { const g = e.target.closest(".pl"); if (g) choisirPlaque(parNum(g.dataset.n)); });
$("#fiche").addEventListener("keydown", e => { const g = e.target.closest?.(".pl"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); const n = g.dataset.n; choisirPlaque(parNum(n)); $(`.pl[data-n="${n}"]`)?.focus(); } });

// ---------- Pointeur et clavier
const ray = new THREE.Raycaster(), souris = new THREE.Vector2(); let bas = null;
toile.addEventListener("pointerdown", e => { if (bas) { bas.multi = true; return; } bas = { x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, id: e.pointerId }; if (E.mode === "visite") toile.setPointerCapture(e.pointerId); });
toile.addEventListener("pointermove", e => { if (!bas || bas.id !== e.pointerId || E.mode !== "visite") return; const s = 2.6 / toile.clientHeight; cap -= (e.clientX - bas.cx) * s; incl = Math.max(-1.3, Math.min(1.3, incl + (e.clientY - bas.cy) * s)); bas.cx = e.clientX; bas.cy = e.clientY; placer(); });
addEventListener("pointercancel", () => bas = null);
addEventListener("pointerup", e => {
  if (!bas || bas.id !== e.pointerId) return; const b = bas; bas = null; if (e.target !== toile || b.multi || Math.hypot(e.clientX - b.x, e.clientY - b.y) > 6) return;
  const r = toile.getBoundingClientRect(); souris.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(souris, cam); faces();
  const act = pieces.filter(p => p.o.visible && groupes[p.pan].visible && etages[MUR[p.pan].niv].visible).map(p => p.m), t = ray.intersectObjects([...act, ...sols.filter(s => s.parent.visible)], false).find(dansCoupe);
  // Une gaine est fine : on cherche aussi un peu autour du point touché
  const fo = DEDANS.filter(m => m.visible && m.userData.f && m.parent.visible); let tf = null; if (fo.length) for (const [dx, dy] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [8, 0], [-8, 0], [0, 8], [0, -8]]) { ray.setFromCamera(new THREE.Vector2(souris.x + dx * 2 / r.width, souris.y + dy * 2 / r.height), cam); tf = ray.intersectObjects(fo, false).find(dansCoupe); if (tf) break; }
  // Appareil de la GTL : le volume touché le plus proche
  if (G.g.visible && groupes.GT.visible && etages[0].visible) { ray.setFromCamera(souris, cam); const q = ray.intersectObjects(G.zones.filter(z => !z.userData.ouvert || !E.capots), false).find(dansCoupe); if (q && (!t || q.distance < t.distance + .02) && (!tf || q.distance < tf.distance + .05)) { E.vueG ? choisirApp(q.object.userData.g) : allerGTL("Toute la GTL", q.distance < 2.5 ? q.object.userData.g : null); return; } }
  if (tf && (E.couche === "trans" || !t || tf.distance < t.distance + .03)) { choisirFour(tf.object.userData.f); return; }
  ray.setFromCamera(souris, cam); const tl = ray.intersectObjects(DEDANS.filter(m => m.visible && m.userData.k === "lai" && m.parent.visible && (!m.parent.userData.w || m.parent.visible)), false).find(dansCoupe);
  if (tl && (!t || tl.distance < t.distance) && E.couche !== "trans") { const o = tl.object.userData.o, i = o.axe === "x" ? 2 : 0, u = o.axe === "x" ? tl.point.x : tl.point.z, c = (i === 2 ? cam.position.z : cam.position.x) < (o.c0 + o.c1) / 2 ? o.A : o.B, l = (c.length ? c : o.pans).map(q => PAN[q]), w = l.find(q => u >= q.a0 - .06 && u <= q.a1 + .06) || l[0]; choisirMur(w.id); return; }
  if (!t) return; if (t.object.userData.p) choisirPlaque(t.object.userData.p); else if (E.mode === "visite") cible = new THREE.Vector2(t.point.x, t.point.z);
});
let cible = null; const AV = { ArrowUp: "av", KeyW: "av", ArrowDown: "ar", KeyS: "ar", ArrowLeft: "tg", ArrowRight: "td", KeyA: "ga", KeyD: "dr" };
addEventListener("keydown", e => { if (E.mode !== "visite" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("#fiche,input")) return; const a = AV[e.code]; if (a) { touches.add(a); e.preventDefault(); sale = true; } });
addEventListener("keyup", e => touches.delete(AV[e.code])); addEventListener("blur", () => touches.clear());
document.querySelectorAll("#pad button").forEach(b => { const a = b.dataset.a; b.addEventListener("pointerdown", e => { e.preventDefault(); touches.add(a); b.setPointerCapture(e.pointerId); }); for (const x of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(x, () => touches.delete(a)); b.addEventListener("contextmenu", e => e.preventDefault()); });

// ---------- Boucle
orb.addEventListener("change", () => sale = true);
function taille() { const r = toile.parentElement.getBoundingClientRect(); rendu.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); sale = true; }
new ResizeObserver(taille).observe(toile.parentElement); sombre.addEventListener("change", fond); new MutationObserver(fond).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
let avant = performance.now();
function boucle(t) {
  const dt = Math.min(.05, (t - avant) / 1000); avant = t;
  if (E.mode === "visite") {
    let f = touches.has("av") - touches.has("ar"), c = touches.has("dr") - touches.has("ga"), r = touches.has("td") - touches.has("tg"); if (f || c || r) cible = null;
    if (r) cap += r * dt * 1.7; if (f || c) { const v = 1.7 * dt; avance((Math.sin(cap) * f + Math.cos(cap) * c) * v, (-Math.cos(cap) * f + Math.sin(cap) * c) * v); }
    if (cible) { const dx = cible.x - pos.x, dy = cible.y - pos.y, d = Math.hypot(dx, dy), v = Math.min(d, 2.2 * dt), ax = pos.x, ay = pos.y; if (d > .05) avance(dx / d * v, dy / d * v); if (d <= .05 || Math.hypot(pos.x - ax, pos.y - ay) < v * .2) cible = null; placer(); }
    if (f || c || r) placer();
  } else orb.update();
  if (sale) { sale = false; faces(); rendu.render(scene, cam); }
  requestAnimationFrame(boucle);
}
window.__calepinage = { G, cam, orb, allerGTL, choisirApp, FOUR, choisirFour, E, pieces, debit, aller, orbite, choisirPlaque, choisirMur, parNum, pos };
fond(); taille(); fiche(); orbite(); boutons(); requestAnimationFrame(boucle);
