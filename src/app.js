import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { PANS, PLAFONDS, TYPES, PLAQUE, TABLEAU, H, FAUX_PLAFOND } from "./donnees.js";
import { calepiner } from "./calepinage.js";

const $ = s => document.querySelector(s), fr = (v, d = 2) => v.toFixed(d).replace(".", ","), cm = v => String(Math.round(v * 1000) / 10).replace(".", ",");
const { pieces, debit } = calepiner();
const MUR = Object.fromEntries([...PANS, ...PLAFONDS].map(p => [p.id, p])), NIV = ["Rez-de-chaussée", "Étage"];
const COUL = { std: 0xd9d3c4, hyd: 0x6fb487, pho: 0x6b9fd6, hab: 0xe08a3c }, CSS = { std: "#d9d3c4", hyd: "#6fb487", pho: "#6b9fd6", hab: "#e08a3c" };
const DZ = 3.3, ECART = 1.6; // hauteur d'étage, écart de la vue éclatée
const E = { niv: 0, types: new Set(Object.keys(TYPES)), couche: "vis", plaf: false, num: true, mob: false, mode: "orbite", mur: null, piece: null, place: null };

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
meub(0, 1.484, 3.655, 3.196, 3.685, 1.0, 1.98, ecran); meub(0, .18, 3.73, .62, 3.86, .1, 2.6, meuble); // TV 77", GTL
meub(0, 8.5, 4.5, 11.6, 5.11, 0, .9, meuble); meub(0, 11.0, 3.25, 11.6, 4.5, 0, 2.1, meuble); meub(0, 8.5, 4.78, 9.15, 5.12, 1.5, 2.2, meuble); meub(0, 10.9, 4.78, 11.6, 5.12, 2.1, 2.2, meuble);
for (const w of PANS) for (const t of w.trous) if (t.fen || (w.fac && t.a1 - t.a0 > 2)) { const v = new THREE.Mesh(new THREE.PlaneGeometry(t.a1 - t.a0, t.z1 - t.z0), vitre); const k = w.at - w.n * .22; v.position.set(w.axe === "x" ? (t.a0 + t.a1) / 2 : k, (t.z0 + t.z1) / 2, w.axe === "x" ? k : (t.a0 + t.a1) / 2); if (w.axe === "y") v.rotation.y = Math.PI / 2; v.raycast = () => { }; groupes[w.id].add(v); }

// ---------- Affichage
const visible = p => {
  const w = MUR[p.pan]; if (!E.types.has(p.type)) return false; if (p.plaf && !E.plaf) return false; if (p.tab) return E.couche === "vis";
  return E.couche === "vis" ? p.couche === p.nbc - 1 : p.couche === 0;
};
function maj() {
  etages[0].visible = E.niv !== 1; etages[1].visible = E.niv !== 0; etages[1].position.y = E.niv === 2 ? DZ + ECART : 0;
  for (const p of pieces) { p.o.visible = visible(p); const s = E.piece === p, mu = E.mur === p.pan; p.m.material = s ? choisi : mats[p.type]; p.li.material = mu ? blanc : noir; if (p.lab) p.lab.visible = E.num; }
  mobilier.forEach(m => m.visible = E.mob);
  sale = true;
}
// En vue d'ensemble, un mur vu de dos s'efface pour laisser voir l'intérieur.
const tmp = new THREE.Vector3();
function faces() { for (const g of Object.values(groupes)) { const u = g.userData; if (E.mode === "visite") { g.visible = true; continue; } tmp.copy(u.c); tmp.y += g.parent.position.y; tmp.sub(cam.position); g.visible = u.w.r ? true : tmp.dot(u.n) < 0; } }

// ---------- Visite à pied
let cap = 0, incl = 0; const pos = new THREE.Vector2(6, 1.8), touches = new Set();
const LIEUX = { "Séjour": [0, 5.6, 1.0, 215], "Entrée": [0, 1.0, 4.6, 75], "WC": [0, 4.95, 4.1, 60], "Cellier": [0, 7.5, 4.9, 325], "Cuisine": [0, 9.2, 1.0, 145], "Chambre": [1, 3.9, 2.6, 300], "Bureau": [1, 7.3, 2.6, 300], "Salle d'eau": [1, 2.3, 4.7, 315], "Palier": [1, 7.4, 4.2, 280] };
const murs2D = n => PANS.filter(w => w.niv === n && !w.z0 && w.z1 > 1.5).map(w => ({ axe: w.axe, at: w.at, seg: w.trous.filter(t => !t.fen && !(w.fac)).reduce((s, t) => s.flatMap(([a, b]) => [[a, Math.min(b, t.a0)], [Math.max(a, t.a1), b]].filter(([x, y]) => y - x > .01)), [[w.a0, w.a1]]) }));
const MURS2D = [murs2D(0), murs2D(1)];
function libre(x0, y0, x1, y1) { const R = .16; for (const w of MURS2D[E.niv]) { const [p0, p1, q] = w.axe === "x" ? [y0, y1, (x0 + x1) / 2] : [x0, x1, (y0 + y1) / 2]; const d0 = p0 - w.at, d1 = p1 - w.at; if ((Math.abs(d1) < R && Math.abs(d1) < Math.abs(d0)) || d0 * d1 < 0) if (w.seg.some(([a, b]) => q > a - .1 && q < b + .1)) return false; } const mx = E.niv ? 7.85 : 11.62; return x1 > .3 && x1 < mx - .15 && y1 > .2 && y1 < 5.15; }
function avance(dx, dy) { if (libre(pos.x, pos.y, pos.x + dx, pos.y)) pos.x += dx; if (libre(pos.x, pos.y, pos.x, pos.y + dy)) pos.y += dy; }
function placer() { cam.position.set(pos.x, 1.6, pos.y); cam.rotation.set(0, 0, 0); cam.rotation.order = "YXZ"; cam.rotation.y = -cap; cam.rotation.x = incl; sale = true; }
function aller(nom) { const [n, x, y, c] = LIEUX[nom]; E.place = nom; if (E.niv !== n) { E.niv = n; } E.mode = "visite"; pos.set(x, y); cap = c * Math.PI / 180; incl = 0; orb.enabled = false; cam.fov = 72; cam.updateProjectionMatrix(); placer(); maj(); boutons(); }
function orbite(v) {
  E.mode = "orbite"; E.place = null; orb.enabled = true; cam.fov = 45; cam.rotation.order = "XYZ"; const etroit = toile.clientWidth / toile.clientHeight < 1, k = (etroit ? 1.75 : 1.05) * (E.niv === 2 ? 1.35 : 1), cx = E.niv === 1 ? 4 : 5.7, cy = 2.7;
  const h = E.niv === 2 ? 3.6 : .8; orb.target.set(cx, h, cy);
  if (v === "haut") cam.position.set(cx, h + (E.niv === 2 ? 17 : 15.5) * k, cy + .01); else cam.position.set(cx - 5.2 * k, h + 9.2 * k + (E.niv === 2 ? 1 : 0), cy + 9.5 * k);
  cam.updateProjectionMatrix(); orb.update(); maj(); boutons();
}

// ---------- Interface
const chip = (b, on) => b.setAttribute("aria-pressed", on);
function boutons() {
  document.querySelectorAll("#niv button").forEach(b => chip(b, +b.dataset.v === E.niv)); document.querySelectorAll("#couche button").forEach(b => chip(b, b.dataset.v === E.couche));
  document.querySelectorAll("#legende button").forEach(b => chip(b, E.types.has(b.dataset.t))); chip($("#plaf"), E.plaf); chip($("#num"), E.num); chip($("#mob"), E.mob);
  document.querySelectorAll("#lieux button").forEach(b => chip(b, b.dataset.l === E.place)); document.body.classList.toggle("visite", E.mode === "visite");
}
$("#legende").innerHTML = Object.entries(TYPES).map(([k, t]) => `<button data-t="${k}" aria-pressed="true"><i style="background:${CSS[k]}"></i>${t.nom}</button>`).join("");
$("#lieux").innerHTML = `<button data-v="ens">Vue d'ensemble</button><button data-v="haut">Vue de dessus</button><span class="sep"></span>` + Object.keys(LIEUX).map(l => `<button data-l="${l}">${l}</button>`).join("");
addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.closest("#niv")) { E.niv = +b.dataset.v; fermer(); orbite(); }
  else if (b.closest("#couche")) { E.couche = b.dataset.v; if (E.piece && !visible(E.piece)) E.piece = null; maj(); fiche(); boutons(); }
  else if (b.closest("#legende")) { const t = b.dataset.t; E.types.has(t) ? E.types.delete(t) : E.types.add(t); maj(); boutons(); }
  else if (b.id === "plaf") { E.plaf = !E.plaf; maj(); boutons(); } else if (b.id === "mob") { E.mob = !E.mob; maj(); boutons(); } else if (b.id === "num") { E.num = !E.num; maj(); boutons(); }
  else if (b.dataset.l) aller(b.dataset.l); else if (b.closest("#lieux")) orbite(b.dataset.v);
  else if (b.dataset.mur) choisirMur(b.dataset.mur, true); else if (b.id === "retour") fermer();
});
function fermer() { E.mur = E.piece = null; maj(); fiche(); }
function choisirMur(id, vue) {
  const w = MUR[id]; E.mur = id; E.piece = null; if (w.r) E.plaf = true;
  if (vue) { if (E.mode === "visite" && E.niv === w.niv) { } else if (E.niv !== 2 && E.niv !== w.niv) { E.niv = w.niv; orbite(); } if (E.mode === "visite" && !w.r) regarder(w); else if (!w.r) { const g = groupes[id].userData, k = groupes[id].parent, L = Math.max(w.a1 - w.a0, 3); etages[1].position.y = E.niv === 2 ? DZ + ECART : 0; orb.target.copy(g.c).setY(1.4 + k.position.y); cam.position.copy(orb.target).addScaledVector(g.n, L * 1.15 + 1.6).add(new THREE.Vector3(0, 2.6, 0)); orb.update(); } }
  maj(); fiche(); boutons();
}
function regarder(w) { const c = groupes[w.id].userData.c, d = Math.min(2.4, 1 + (w.a1 - w.a0) / 2); pos.set(c.x + groupes[w.id].userData.n.x * d, c.z + groupes[w.id].userData.n.z * d); pos.x = Math.max(.35, Math.min(pos.x, E.niv ? 7.6 : 11.4)); pos.y = Math.max(.3, Math.min(pos.y, 5.05)); cap = Math.atan2(c.x - pos.x, -(c.z - pos.y)); incl = 0; placer(); }

// Élévation cotée du mur, vu depuis la pièce
function elevation(w) {
  const vis = pieces.filter(p => p.pan === w.id && !p.tab && (w.r || (E.couche === "vis" ? p.couche === p.nbc - 1 : p.couche === 0)));
  const k = 100, X0 = w.r ? Math.min(...w.r.map(r => r[0])) : w.a0, X1 = w.r ? Math.max(...w.r.map(r => r[2])) : w.a1, Y0 = w.r ? Math.min(...w.r.map(r => r[1])) : w.z0, Y1 = w.r ? Math.max(...w.r.map(r => r[3])) : w.z1;
  const mi = !w.r && miroir(w), x = v => (mi ? X1 - v : v - X0) * k, y = v => (w.r ? v - Y0 : Y1 - v) * k, W = (X1 - X0) * k, Hh = (Y1 - Y0) * k, t = Math.max(11, Math.min(22, Math.max(W / 24, Hh / 20)));
  let s = "";
  for (const p of vis) {
    const sel = E.piece === p; s += `<g class="pl" data-n="${p.num}" tabindex="0" role="button" aria-label="Plaque ${p.num}">` + p.cel.map(c => `<rect x="${Math.min(x(c[0]), x(c[2]))}" y="${Math.min(y(c[1]), y(c[3]))}" width="${(c[2] - c[0]) * k + .4}" height="${(c[3] - c[1]) * k + .4}" fill="${sel ? "#ffe14d" : CSS[p.type]}"/>`).join("") + p.bords.map(b => `<line x1="${x(b[0])}" y1="${y(b[1])}" x2="${x(b[2])}" y2="${y(b[3])}"/>`).join("");
    const c = p.cel.reduce((a, b) => (b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a), n = p.num.split("-")[1]; if ((c[2] - c[0]) * k > t * .8 && (c[3] - c[1]) * k > t) s += `<text x="${(x(c[0]) + x(c[2])) / 2}" y="${(y(c[1]) + y(c[3])) / 2 + t * .35}" font-size="${t}" class="n">${n}</text>`; s += "</g>";
  }
  const bas = w.r ? [] : [...new Set(vis.flatMap(p => [p.bb[0], p.bb[2]]))].sort((a, b) => a - b);
  for (let i = 0; i < bas.length - 1; i++) { const a = x(bas[i]), b = x(bas[i + 1]), m = (a + b) / 2, l = Math.abs(a - b); s += `<path d="M${a} ${Hh + t * .5}v${t * .7}M${b} ${Hh + t * .5}v${t * .7}M${a} ${Hh + t * .85}H${b}" class="cote"/>`; if (l > t * 1.5) s += `<text x="${m}" y="${Hh + t * 2.2}" font-size="${t * .95}" class="c">${cm(bas[i + 1] - bas[i])}</text>`; }
  return `<svg id="elev" viewBox="${-6} ${-6} ${W + 12} ${Hh + (w.r ? 12 : t * 2.8 + 6)}" role="img" aria-label="Élévation du mur">${s}</svg><p class="mut petit">${w.r ? "Vu de dessus, la façade rue est à gauche." : "Vu depuis la pièce. Cotes en cm."}</p>`;
}
const liste = (a) => `<dl>${a.filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
function fiche() {
  const f = $("#fiche");
  if (!E.mur) {
    const tot = Object.values(debit).reduce((s, d) => s + d.plaques, 0);
    const mu = n => { const P = {}; for (const w of [...PANS, ...PLAFONDS]) if (w.niv === n) (P[w.piece] ||= []).push(w); return Object.entries(P).map(([p, l]) => `<details><summary>${p}<span>${l.length}</span></summary>${l.map(w => `<button data-mur="${w.id}"><b>${w.id}</b>${w.nom}</button>`).join("")}</details>`).join(""); };
    f.innerHTML = `<h2>${tot} plaques à prévoir</h2><p>Touche une plaque dans la maison, ou choisis un mur ci-dessous, pour voir ses découpes.</p>
    <table><thead><tr><th>Plaque 3,00 × 1,20</th><th>Calepinage</th><th>Liste d'achat</th></tr></thead><tbody>${Object.entries(TYPES).map(([k, t]) => `<tr><td><i style="background:${CSS[k]}"></i>${t.nom}</td><td>${debit[k].plaques}</td><td>${t.liste}</td></tr>`).join("")}</tbody></table>
    <p class="mut petit">Calepinage : chutes réutilisées au mieux, sans casse. Garde une marge.</p>` + [0, 1].filter(n => E.niv === 2 || E.niv === n).map(n => `<h3>${NIV[n]}</h3>${mu(n)}`).join("") + `<h3>Hypothèses</h3><p class="mut">Hauteur de 3,00 m partout, à confirmer dans l'extension. Hauteurs et allèges de plusieurs fenêtres supposées. Étage mesuré sur image, à 1 ou 2 cm près. Recoupe chaque mur sur place avant de découper.</p>`; return;
  }
  const w = MUR[E.mur], P = pieces.filter(p => p.pan === w.id), p = E.piece; let h = `<button id="retour" type="button">Tous les murs</button><p class="lieu">${w.piece}, ${NIV[w.niv].toLowerCase()}</p><h2>${w.nom}</h2>` + elevation(w);
  if (p) {
    const ent = !p.tab && p.aire > p.l * p.h - .001, d = p.plaf ? [Math.max(p.l, p.h), Math.min(p.l, p.h)] : [p.h, p.l], dec = p.tab ? "Bande de tableau" : ent ? (d[0] > 2.999 && d[1] > 1.199 ? "Plaque entière" : "Coupe droite") : "Découpe autour d'une ouverture ou d'un angle";
    h += `<h3><i style="background:${CSS[p.type]}"></i>Plaque ${p.num}</h3>` + liste([["Type", TYPES[p.type].nom], ["Dimensions", `${cm(d[0])} × ${cm(d[1])} cm`], ["Découpe", dec], ["Épaisseur", p.nbc > 1 ? (p.couche ? "2e, visible" : "1re, cachée") : "Unique"], ["Débitée dans", `${TYPES[p.type].court} n° ${p.stock}`], ["Partage cette plaque", pieces.filter(q => q !== p && q.type === p.type && q.stock === p.stock).map(q => q.num).join(", ") || "Aucun autre morceau"]]);
  }
  const mm = w.r ? null : w.z1 - w.z0 > 2.9 ? "Coupe les plaques 1 cm plus court que la hauteur, avec une cale en pied." : null;
  h += `<h3>Le mur</h3>` + liste([["Repère", w.id], ["Système", w.sys], ["Dimensions", w.r ? null : `${fr(w.a1 - w.a0)} × ${fr(w.z1 - w.z0)} m`], ["Plaques", w.couches ? w.couches.map(c => TYPES[c].nom).join(" puis ") : TYPES[w.type].nom], ["Morceaux", String(P.length)], ["À noter", w.hypo || mm]]);
  f.innerHTML = h; f.scrollTop = 0;
}
const parNum = n => pieces.find(p => p.num === n);
function choisirPlaque(p) { E.mur = p.pan; E.piece = p; maj(); fiche(); document.body.classList.add("ouvert"); }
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
  const act = pieces.filter(p => p.o.visible && groupes[p.pan].visible && etages[MUR[p.pan].niv].visible).map(p => p.m), t = ray.intersectObjects([...act, ...sols.filter(s => s.parent.visible)], false)[0];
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
window.__calepinage = { E, pieces, debit, aller, orbite, choisirPlaque, choisirMur, parNum, pos };
fond(); taille(); fiche(); orbite(); boutons(); requestAnimationFrame(boucle);
