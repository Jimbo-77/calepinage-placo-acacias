// GTL et tableaux électriques en volume. Repère local en mm : x depuis le bord gauche de la goulotte, z depuis le sol, d depuis le mur.
// Hauteurs, ordre des appareils, calibres et références : tableau.js. Aspect des appareils, profondeurs internes et cheminement des fils : représentation.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { COTES, RANGEES, BLOCS } from "./tableau.js";

export const ORIG = { x: .2225, y: 3.72 }, L = 355, MOD = 17.8, X0R = (L - 18 * MOD) / 2;
// Goulotte 0 300 68 : trois couloirs, Enedis 40 mm, courant fort 180 mm, courants faibles 85 mm
const COUL = [[12, 52], [64, 244], [256, 341]], HGOUL = 2600, HPLAF = 2780, DG = 65, DF = 97, DP = 90;
// Notice Legrand F01504 : 125 mm entre rails, rail à 40,5 mm du fond, coffret de 103,5 mm de profondeur
export const ZR = [COTES.tl[1] - 125, ...[0, 1, 2, 3].map(i => COTES.tab[1] - 125 - 125 * i)];
const BLEU = "#2b62c4", ROUGE = "#c8352b", VERT = "#3c9a47", JAUNE = "#f0cf2d", NOIR = "#1d1e1c", VIOLET = "#8e44ad", SARC = "#158f8d", FIBRE = "#e39a1c";

export const INFO = {};
RANGEES.forEach((r, i) => r.items.forEach(e => INFO[e.id] = { ...e, rang: i, lieu: i ? `Tableau principal, ${r.t.toLowerCase()}` : "Coffret des télérupteurs" }));
BLOCS.forEach(b => INFO[b.id] = { ...b, lieu: "GTL, entrée" });
Object.assign(INFO, {
  AGCP: { id: "AGCP", nom: "Disjoncteur de branchement", type: "Appareil Enedis", lieu: "Panneau Enedis", infos: [["Calibre", "Réglé selon l'abonnement (60 A pour 12 kVA, par exemple)"], ["Différentiel", "500 mA, sélectif (S)"], ["Manette", "≈ 1 025 mm du sol"]], usage: "Tête de toute l'installation. Il alimente le répartiteur du tableau principal." },
  LINKY: { id: "LINKY", nom: "Compteur Linky", type: "Fourni et posé par Enedis", lieu: "Panneau Enedis", infos: [["Place", "À gauche du disjoncteur, sur la même platine"]], usage: "Compte l'énergie du logement.", note: "Il peut aussi être posé en limite de propriété : seul le disjoncteur reste alors dans la GTL." },
  PRISE_SUP: { id: "PRISE_SUP", nom: "Prise du support réseau", type: "Prise 2P+T et petite multiprise", lieu: "Support réseau", infos: [["Circuit", "VDI"]], usage: "Alimente JimCore et JimSwitch2." },
  PLACARD: { id: "PLACARD", nom: "Placard du NAS et du NUC", type: "Placard ventilé, à côté de la GTL", lieu: "Entrée", infos: [["Prises", "4, sur le circuit VDI, en 2 blocs de 2"], ["Réseau", "2 cordons RJ45 vers JimSwitch2"], ["Profondeur utile", "Environ 30 cm"]], note: "Dimensions et porte non décidées : dessiné ouvert, avec une étagère et une largeur qui va jusqu'au bout de la cloison TV." },
  NAS: { id: "NAS", nom: "NAS Synology", type: "Serveur de fichiers", lieu: "Placard, à côté de la GTL", infos: [["Réseau", "Cordon RJ45 vers JimSwitch2"], ["Courant", "Circuit VDI"]] },
  NUC: { id: "NUC", nom: "NUC", type: "Mini-serveur", lieu: "Placard, à côté de la GTL", infos: [["Réseau", "Cordon RJ45 vers JimSwitch2"], ["Courant", "Circuit VDI"]] },
});
// Vues rapprochées : centre, hauteur cadrée (mm)
export const VUES = { "Toute la GTL": [330, 1390, 2950], "Télérupteurs": [177, 1950, 300], "Tableau": [177, 1487, 690], "Enedis": [177, 1025, 300], "Communication": [177, 750, 300], "Réseau": [150, 400, 480], "Placard": [700, 480, 800] };

export function creerGTL(rendu, FOUR) {
  const g = new THREE.Group(); g.position.set(ORIG.x, 0, ORIG.y);
  const S = { fixe: new THREE.Group(), capots: new THREE.Group(), fils: new THREE.Group() }; Object.values(S).forEach(s => g.add(s));
  const std = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const M = {
    coffret: std(0xeceeec), plastron: std(0xf6f7f5), joue: std(0xd3d6d3), fond: std(0xb9bdba), gris: std(0xc4c8c6), module: std(0xe9e8e2), borne: std(0xd2d1ca), trou: std(0x2c2d2b), vis: std(0x9a9c9a), rail: std(0xaeb4b6), noir: std(0x20211f), anthr: std(0x34383c), blanc: std(0xfafaf7), rouge: std(0xc8352b), bleu: std(0x2b62c4), orange: std(0xea8426), vert: std(0x3c9a47), jaune: std(0xf0b92d), laiton: std(0xc9a544), lime: std(0xc3d82f), peigne: std(0xdfe2e0), cuivre: std(0xb8693a), bois: std(0xd9c7a6), bois2: std(0xe9dcc3), capotbleu: std(0x3d86ba, { transparent: true, opacity: .32, depthWrite: false }), teal: std(0x158f8d), metal: std(0xbfc4c6), led: std(0x35c24a, { emissive: 0x1d8a2c }),
  };
  const seaux = {}, met = (s, m, q) => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute("uv"); ((seaux[s] ||= {})[m] ||= []).push(n); };
  const mm = q => q.scale(.001, .001, .001);
  let ou = "fixe";
  const B = (m, x0, x1, z0, z1, d0, d1) => { const q = new THREE.BoxGeometry(x1 - x0, z1 - z0, d1 - d0); q.translate((x0 + x1) / 2, (z0 + z1) / 2, (d0 + d1) / 2); met(ou, m, mm(q)); };
  const R = (m, x0, x1, z0, z1, d0, d1, r = 2, s = 3) => { const q = new RoundedBoxGeometry(x1 - x0, z1 - z0, d1 - d0, s, r); q.translate((x0 + x1) / 2, (z0 + z1) / 2, (d0 + d1) / 2); met(ou, m, mm(q)); };
  const C = (m, x, z, r, d0, d1, n = 16) => { const q = new THREE.CylinderGeometry(r, r, d1 - d0, n); q.rotateX(Math.PI / 2); q.translate(x, z, (d0 + d1) / 2); met(ou, m, mm(q)); };
  const rr = (P, x0, z0, x1, z1, r) => { P.moveTo(x0 + r, z0); P.lineTo(x1 - r, z0); P.quadraticCurveTo(x1, z0, x1, z0 + r); P.lineTo(x1, z1 - r); P.quadraticCurveTo(x1, z1, x1 - r, z1); P.lineTo(x0 + r, z1); P.quadraticCurveTo(x0, z1, x0, z1 - r); P.lineTo(x0, z0 + r); P.quadraticCurveTo(x0, z0, x0 + r, z0); return P; };
  // Plaque percée, avec un petit chanfrein
  const plaque = (m, ext, trous, d0, d1, ch = .8) => { const s = rr(new THREE.Shape(), ...ext); for (const t of trous) s.holes.push(rr(new THREE.Path(), ...t)); const q = new THREE.ExtrudeGeometry(s, { depth: d1 - d0 - ch, bevelEnabled: ch > 0, bevelThickness: ch, bevelSize: ch * .8, bevelOffset: -ch * .8, bevelSegments: 2, curveSegments: 4 }); q.translate(0, 0, d0); met(ou, m, mm(q)); };
  const zones = []; // volumes cliquables
  const zone = (id, x0, x1, z0, z1, d0, d1) => { const q = new THREE.BoxGeometry((x1 - x0) / 1000, (z1 - z0) / 1000, (d1 - d0) / 1000), m = new THREE.Mesh(q); m.position.set((x0 + x1) / 2000, (z0 + z1) / 2000, (d0 + d1) / 2000); m.visible = false; m.userData.g = id; g.add(m); zones.push(m); };

  // ---------- Faces imprimées : une seule image pour toutes les façades
  const PX = 8, AW = 4096, AH = 2048, toile = document.createElement("canvas"); toile.width = AW; toile.height = AH; const c = toile.getContext("2d"), tex = new THREE.CanvasTexture(toile); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, rendu.capabilities.getMaxAnisotropy());
  const faces = [], geoF = { fixe: [], capots: [] };
  const face = (x0, x1, z0, z1, d, dessin, px = PX) => { // dessin(c, largeur, hauteur) en mm, origine en haut à gauche
    faces.push({ w: x1 - x0, h: z1 - z0, px, dessin, s: ou, p: [(x0 + x1) / 2, (z0 + z1) / 2, d] });
  };
  const T = (c, t, x, y, s, o = {}) => { c.font = `${o.g || 600} ${s}px Barlow,system-ui,sans-serif`; c.textAlign = o.a || "center"; c.textBaseline = "middle"; c.fillStyle = o.c || "#242522"; c.fillText(t, x, y, o.w); };
  const RC = (c, x, y, w, h, r, f, s, l = .2) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = l; c.stroke(); } };
  const LG = (c, h, ...a) => { const g = c.createLinearGradient(0, 0, 0, h); a.forEach((v, i) => g.addColorStop(i / (a.length - 1), v)); return g; };
  const LN = (c, p, s, l = .3) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = s; c.lineWidth = l; c.stroke(); };
  const porte = (c, w, t) => { RC(c, 1, 1, w - 2, 9, 1, "#fdfefe", "#8fb0bd", .25); T(c, t, w / 2, 5.7, t.length > 5 ? 3.4 : 4.3, { g: 700, w: w - 3 }); };
  const ondes = (c, x, y, k = 1) => { c.strokeStyle = "#33464f"; c.lineWidth = .4 * k; for (const r of [1, 2, 3]) { c.beginPath(); c.arc(x, y, r * k, -Math.PI * .75, -Math.PI * .25); c.stroke(); } c.fillStyle = "#33464f"; c.beginPath(); c.arc(x, y, .4 * k, 0, 7); c.fill(); };
  const nez = (c, w, h, a = "#fcfcfa", b = "#e6e5df") => { c.fillStyle = LG(c, h, a, b); c.fillRect(0, 0, w, h); c.fillStyle = "#0001"; c.fillRect(0, 0, .35, h); c.fillRect(w - .35, 0, .35, h); };
  const FACE = {
    dj(c, w, h, e) { nez(c, w, h); porte(c, w, e.l); RC(c, 2, 11, w - 4, 14, .8, "#2b2c2a"); c.fillStyle = "#d22f27"; c.fillRect(2.6, 20.2, w - 5.2, 4.3); T(c, "I ON", w / 2, 22.5, 3.1, { c: "#fff", g: 700 }); T(c, "DNX³", 2.2, 27.6, 2.3, { a: "left", g: 500 }); T(c, "C" + e.cal, 2, 32.3, 6.2, { a: "left", g: 700 }); RC(c, 2, 36.2, 7, 3, .2, null, "#333", .2); T(c, "4500", 5.5, 37.8, 2.3); T(c, "6kA", 12.8, 37.8, 2.3); LN(c, [[2, 41.5], [w - 2, 41.5]], "#d2232a", .45); },
    id(c, w, h, e) { nez(c, w, h); porte(c, w, e.l); RC(c, 2, 11, 16, 14, .8, "#2b2c2a"); c.fillStyle = "#d22f27"; c.fillRect(2.6, 20.2, 14.8, 4.3); T(c, "I ON", 10, 22.5, 3.1, { c: "#fff", g: 700 }); T(c, "30mA", w - 2, 14, 4.2, { a: "right", g: 700 }); RC(c, w - 14.5, 17.6, 6.4, 4.6, .3, null, "#333", .25); c.beginPath(); for (let i = 0; i <= 20; i++) { const x = w - 13.6 + i * .23, y = 19.5 + Math.sin(i / 20 * 6.28) * -1; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.strokeStyle = "#333"; c.lineWidth = .3; c.stroke(); LN(c, [[w - 13.6, 21.4], [w - 9, 21.4]], "#333", .25); T(c, e.bas ? "F" : "A", w - 4.2, 20, 4.2, { g: 700 }); T(c, "DX³-ID", 2.2, 27.6, 2.3, { a: "left", g: 500 }); T(c, e.cal + "A", 2, 32.3, 6.2, { a: "left", g: 700 }); RC(c, 2, 36.2, 8.4, 3, .2, null, "#333", .2); T(c, "10000", 6.2, 37.8, 2.3); LN(c, [[2, 41.5], [w - 15, 41.5]], "#d2232a", .45); },
    tl(c, w, h, e) { if (e.opt) { c.fillStyle = "#e3e5e2"; c.fillRect(0, 0, w, h); c.strokeStyle = "#8b8d88"; c.lineWidth = .3; c.setLineDash([1.6, 1.2]); c.strokeRect(1, 1, w - 2, h - 2); c.setLineDash([]); T(c, e.point, w / 2, 17, 3, { w: w - 3, g: 600, c: "#55574f" }); T(c, "en option", w / 2, 22, 2.9, { g: 500, c: "#55574f" }); T(c, e.l, w / 2, 29, 3.4, { g: 600, c: "#55574f" }); return; } nez(c, w, h); porte(c, w, e.l); T(c, "16AX", 1.8, 13.8, 3.1, { a: "left", g: 700 }); ondes(c, w - 4, 15.2, .8); c.fillStyle = "#37a84a"; c.beginPath(); c.arc(2.8, 18.4, .7, 0, 7); c.fill(); T(c, "I ON", 4.2, 18.5, 2, { a: "left", g: 500 }); T(c, "O OFF", 4.2, 21, 2, { a: "left", g: 500 }); T(c, e.point, w / 2, 24.6, 2.7, { w: w - 2.4, g: 700 }); RC(c, 2, 27, w - 4, 3.4, .8, "#5b5d5a"); LN(c, [[1.6, 32], [1.6, 42], [w - 1.6, 42]], "#d2232a", .45); },
    ct(c, w, h, e) { FACE.tl(c, w, h, { ...e, l: "CT", point: "Jardin", opt: 0 }); T(c, "20A", 5, 13.8, 3.1, { g: 700 }); },
    gw(c, w, h, e) { nez(c, w, h); if (e.id === "MCTRL") { T(c, "Module Control", w / 2, 5.5, 4.6, { g: 700 }); C2(c, 9, 15, 2.6, "#20211f"); C2(c, 21, 20, 1, "#20211f"); ondes(c, 9, 32, 1.6); LN(c, [[2, 12], [2, 41], [w - 3, 41]], "#d2232a", .5); T(c, "4 121 81", w - 3, 37, 2.6, { a: "right", g: 500 }); } else { porte(c, w, e.l); ondes(c, w - 4.4, 15.5, .8); C2(c, 6, 21, 1.5, "#20211f"); T(c, "80 A", 2, 26.5, 2.8, { a: "left" }); LN(c, [[1.6, 28], [1.6, 42], [w - 1.6, 42]], "#d2232a", .45); } },
    rac(c, w, h) { c.fillStyle = LG(c, h, "#e4e5e3", "#cfd1ce"); c.fillRect(0, 0, w, h); LN(c, [[w / 2, 12], [w / 2, 4]], "#6f716d", .6); LN(c, [[w / 2 - 2, 6.5], [w / 2, 3.6], [w / 2 + 2, 6.5]], "#6f716d", .6); LN(c, [[4, 26], [4, 17], [8, 17]], BLEU, .6); LN(c, [[7, 26], [7, 21], [13, 21]], ROUGE, .6); T(c, "4 063 00", w / 2, 31, 2.8, { g: 500 }); T(c, "I ≤ 63 A", w / 2, 36, 3.2, { g: 700 }); },
    spd(c, w, h) { nez(c, w, h); porte(c, w, "PARAFOUDRE"); RC(c, 1.4, 11, w - 2.8, 31, .8, "#f7f6f2", "#c9c7bf", .3); for (const [t, x] of [["T2", 3], ["T3", 8.6]]) { RC(c, x, 14, 5, 4, 0, null, "#333", .25); T(c, t, x + 2.5, 16.1, 3); } C2(c, w - 10, 16, 1.7, "#4caf50"); C2(c, w - 4.6, 16, 1.7, "#5d665f"); T(c, "OK", w - 15, 16, 3, { g: 700 });["10/12 kA", "Up 1,2 kV", "Uc 275 V~"].forEach((t, i) => T(c, t, 3, 23 + i * 3.6, 2.7, { a: "left", g: 500 })); LN(c, [[3, 38], [w - 3, 38]], "#d2232a", .5); T(c, "0 039 51", w - 3, 34.5, 2.5, { a: "right", g: 500 }); },
  };
  const C2 = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); };

  // ---------- Goulotte et cornet
  B("fond", 2, L - 2, 0, HGOUL, 0, 3); B("coffret", 0, 3, 0, HGOUL, 0, DG - 3); B("coffret", L - 3, L, 0, HGOUL, 0, DG - 3);
  for (const x of [58, 250]) for (const [a, b] of [[0, 225], [600, 625], [875, 900], [1150, 1175], [1800, 1825], [2075, HGOUL]]) B("joue", x - 1, x + 1, a, b, 3, DG - 4);
  ou = "capots";
  const libres = [[0, 225], [600, 625], [875, 900], [1150, 1175], [1800, 1825], [2075, HGOUL]];
  for (const [a, b] of libres) { B("joue", 3, L - 3, a, b, DG - 6, DG - 4); for (const [x0, x1] of COUL) b - a > 50 ? R("plastron", x0 - 5, x1 + 5, a + .5, b - .5, DG - 4, DG, 1.5) : B("plastron", x0 - 5, x1 + 5, a + .5, b - .5, DG - 4, DG); }
  R("plastron", COUL[2][0] - 5, COUL[2][1] + 5, 226, 599, DG - 4, DG, 1.5); // à droite du support réseau
  { const q = new THREE.BoxGeometry(1, HPLAF - HGOUL, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const h = p.getY(i) > 0, lx = h ? 430 : L, dd = h ? 115 : DG; p.setXYZ(i, L / 2 + Math.sign(p.getX(i)) * lx / 2, h ? HPLAF - 1 : HGOUL, p.getZ(i) > 0 ? dd : 0); } q.computeVertexNormals(); met(ou, "coffret", mm(q)); B("joue", -1, L + 1, HGOUL - 3, HGOUL + 3, 0, DG + 1.5); }
  ou = "fixe"; zone("GTL_GOUL", 0, L, 2078, HPLAF, 0, 66); zone("GTL_GOUL", 252, L, 225, 600, 0, 66);

  // ---------- Coffrets
  const coffret = (id, z0, z1, fen) => {
    plaque("coffret", [0, z0, L, z1, 7], [[8, z0 + 8, L - 8, z1 - 8, 4]], 4, DF, 1.6); // ceinture
    zone(id, 0, L, z0, z1, 0, DP);
    if (fen) { ou = "capots"; plaque("plastron", [8.5, z0 + 8.5, L - 8.5, z1 - 8.5, 4], fen, DP - 2, DP, .5); for (const [x0, a, x1, b] of fen) { for (const z of [a, b]) B("fond", x0, x1, z - .4, z + .4, DP, DP + .2); for (const x of [x0, x1]) B("fond", x - .4, x + .4, a, b, DP, DP + .2); } for (const x of [22, L - 22]) for (const z of [z0 + 22, z1 - 22]) { C("gris", x, z, 4.2, DP - .5, DP + .5); B("trou", x - 3, x + 3, z - .6, z + .6, DP, DP + .7); } ou = "fixe"; }
  };
  const fenR = z => [X0R - .6, z - 23, L - X0R + .6, z + 23, 1];
  coffret("GTL_TL", ...COTES.tl, [fenR(ZR[0])]); coffret("GTL_TAB", ...COTES.tab, ZR.slice(1).map(fenR));
  const rail = z => { B("rail", 12, L - 12, z - 17.5, z + 17.5, 33, 34.5); B("rail", 12, L - 12, z + 12.5, z + 17.5, 34.5, 40.5); B("rail", 12, L - 12, z - 17.5, z - 12.5, 34.5, 40.5); for (let x = 24; x < L - 24; x += 25) B("trou", x, x + 14, z - 3, z + 3, 34.5, 34.8); };
  const DN = 95.5, POS = {}; // façade des appareils, bornes
  const profil = (m, x0, x1, z) => { const s = new THREE.Shape(); [[40.5, -44], [82, -44], [82, -25], [DN, -22.6], [DN, 22.6], [82, 25], [82, 44], [40.5, 44]].forEach(([d, v], i) => i ? s.lineTo(d, v) : s.moveTo(d, v)); const q = new THREE.ExtrudeGeometry(s, { depth: x1 - x0 - 1, bevelEnabled: true, bevelThickness: .5, bevelSize: .5, bevelOffset: -.5, bevelSegments: 1 }); q.rotateY(-Math.PI / 2); q.translate(x1 - .5, z, 0); met(ou, m, mm(q)); };
  const vis = (x, z, d = 82) => { C("vis", x, z, 2.9, d - 1, d + .7); B("trou", x - 2.3, x + 2.3, z - .45, z + .45, d + .6, d + 1); B("trou", x - .45, x + .45, z - 2.3, z + 2.3, d + .6, d + 1); };
  RANGEES.forEach((r, i) => {
    const z = ZR[i]; rail(z); let x = X0R;
    for (const e of r.items) {
      const w = e.n * MOD, a = x + .25, b = x + w - .25, m = (a + b) / 2; x += w; POS[e.id] = { a, b, m, z, i }; zone(e.id, a, b, z - 44, z + 44, 38, 102);
      if (e.k === "tl" && e.opt) { ou = "capots"; B("gris", a, b, z - 22.8, z + 22.8, DP - 3, DP - .4); face(a, b, z - 22.5, z + 22.5, DP - .2, (c, w, h) => FACE.tl(c, w, h, e)); ou = "fixe"; continue; }
      if (e.k === "wago") { // adaptateur orange et deux bornes superposées, neutre en haut
        B("orange", a, b, z - 38, z + 38, 38, 56); for (const [s, k, t] of [[1, "bleu", "N"], [-1, "rouge", "L"]]) { const u = z + s * 17.5; R("blanc", m - 5, m + 5, u - 15, u + 15, 56, 76, 1); B(k, m - 5.1, m + 5.1, u + 10, u + 15.2, 56, 76.4); for (let j = 0; j < 4; j++) for (const q of [-2.3, 2.3]) B(k, m + q - 1.7, m + q + 1.7, u + 4.5 - j * 5 - 1.7, u + 4.5 - j * 5 + 1.7, 75.5, 76.5); }
        ou = "capots"; B("plastron", a - .3, b + .3, z - 23, z + 23, DP - 2, DP); face(a, b, z - 22, z + 22, DP + .1, (c, w) => { RC(c, 1, 1, w - 2, 9, 1, "#fdfefe", "#8fb0bd", .25); T(c, "Wago", w / 2, 5.7, 4, { g: 700 }); T(c, e.am, w / 2, 16, 4.4, { g: 700 }); }); ou = "fixe"; continue;
      }
      if (e.k === "repart") {
        R("gris", a, b, z - 44, z + 44, 38, 62, 1.5); for (const [u, k, d] of [[13, "bleu", 70], [-13, "rouge", 80]]) { B("laiton", a + 4, b - 4, z + u - 6, z + u + 6, d - 7, d); B(k, a + 1, a + 4, z + u - 7, z + u + 7, 60, d); for (let j = 0; j < 11; j++) vis(a + 9 + j * 8.9, z + u, d); } B("capotbleu", a + 1, b - 1, z - 21.5, z + 21.5, 86, 93);
        face(a + 18, b - 18, z - 6.5, z + 6.5, 93.4, (c, w, h) => { RC(c, 0, 0, w, h, 1.2, "#fdfdf8", "#8fa9b8", .3); T(c, "Répartiteur 100 A", w / 2, 4.8, 5, { g: 700 }); T(c, "4 004 02, 10 départs par pôle", w / 2, 10, 3.2, { g: 500 }); }); continue;
      }
      profil(e.k === "rac" ? "gris" : "module", a, b, z); face(a, b, z - 22.5, z + 22.5, DN + .3, (c, w, h) => FACE[e.k](c, w, h, e));
      if (e.opt) { face(a, b, z - 3, z + 3, DN + .6, (c, w, h) => { RC(c, .5, .3, w - 1, h - .6, .8, "#fffbe2", "#8f8d86", .25); T(c, "option", w / 2, h / 2 + .2, 3.6, { g: 700 }); }); }
      const p = e.k === "id" ? [a + 4.3, a + 12.3, b - 12.3, b - 4.3] : e.k === "spd" ? [a + 4.3, a + 13, b - 13, b - 4.3] : e.k === "gw" && e.n > 2 ? [] : [a + 4.6, b - 4.6], auto = e.k === "dj" && !e.dir;
      p.forEach((q, j) => { // bornes du haut et du bas
        if (auto || (e.k === "id" && j > 1 && !e.bas)) { B("trou", q - 2.3, q + 2.3, z + 31, z + 39, 81, 82.4); B("jaune", q - 1.3, q + 1.3, z + 32, z + 34.5, 82, 82.9); } else vis(q, z + 35);
        if (auto) { B(j ? "gris" : "bleu", q - 3.4, q + 3.4, z - 33.5, z - 28, 81, 84.5); for (const s of [-1.8, 1.8]) B("trou", q + s - 1.2, q + s + 1.2, z - 41, z - 35.5, 81, 82.4); } else if (e.k !== "id" || e.bas) vis(q, z - 35);
      });
      if (e.k === "dj" || e.k === "id") { const h0 = e.k === "id" ? a + 2.6 : a + 2.6, h1 = e.k === "id" ? a + 17.2 : b - 2.6, me = e.opt ? -1 : 1; R(e.k === "id" ? "gris" : "noir", h0, h1, z + (me > 0 ? 3.4 : -1.5), z + (me > 0 ? 11.2 : 6.3), DN - 1, DN + 6.5, 1.2); if (e.k === "id") { R("gris", b - 12.5, b - 2.2, z - 20, z - 13.5, DN - 1, DN + 2, .8); face(b - 9.5, b - 5.2, z - 19, z - 14.5, DN + 2.1, (c, w, h) => T(c, "T", w / 2, h / 2 + .2, 4.4, { g: 700 })); } }
      if (e.k === "tl" || e.k === "ct") { R("noir", a + 3, a + 7.4, z - 7.5, z - 5, DN, DN + 1.6, .6); R("gris", m - 3.4, m + 3.4, z - 18, z - 11.5, DN - 1, DN + 2.4, 1); }
    }
    ou = "capots"; const n = Math.round((X0R + 18 * MOD - x) / MOD - .01); let w = X0R + 18 * MOD - x; for (let q = X0R + 18 * MOD; q - x > 1; q -= MOD) R("plastron", Math.max(x, q - MOD) + .3, q - .3, z - 22.8, z + 22.8, DP - 3, DP + .3, .8); // obturateurs
    face(X0R, X0R + 210, z + 25.5, z + 34.5, DP + .15, (c, w, h) => T(c, i ? `${r.t}, ${r.s}` : "Télérupteurs connectés", .5, h / 2, 5, { a: "left", g: 600, c: "#4c4f4a" }), 6); ou = "fixe";
  });
  // Peignes : un par différentiel, dents vers les disjoncteurs
  ou = "fils"; const peignes = {}; for (const e of Object.values(INFO)) if (e.am?.startsWith("PG-")) (peignes[e.am.slice(3)] ||= []).push(e.id);
  for (const [id, l] of Object.entries(peignes)) { const src = POS[id === "ID4" ? "RAC4" : id], P = l.map(k => POS[k]).filter(Boolean), z = src.z, x0 = src.b - 15, x1 = Math.max(...P.map(p => p.b)); R("peigne", x0, x1, z + 46, z + 54, 66, 76, 1); B("bleu", x0 + 1, x1 - 1, z + 51, z + 52.5, 76, 76.3); B("rouge", x0 + 1, x1 - 1, z + 48, z + 49.5, 76, 76.3); for (const p of [src, ...P]) for (const q of [p.b - 12.8, p.b - 4.6]) B("cuivre", q - 1, q + 1, z + 37, z + 46, 79, 80.5); }
  { const s = POS.SPD, t = POS.IDEXT; R("peigne", s.b - 15, t.a + 15, s.z + 46, s.z + 54, 66, 76, 1); for (const q of [s.b - 13, s.b - 4.3, t.a + 4.3, t.a + 12.3]) B("cuivre", q - 1, q + 1, s.z + 37, s.z + 46, 79, 80.5); }
  // Bornier de terre, en bas du tableau principal
  const ZBT = COTES.tab[0] + 24; R("vert", 40, 315, ZBT - 7, ZBT + 7, 30, 52, 2); for (let j = 0; j < 32; j++) C("vis", 48 + j * 8.3, ZBT + 1, 2.2, 52, 52.7, 8); zone("BT", 40, 315, ZBT - 8, ZBT + 8, 30, 54); zones.at(-1).userData.ouvert = 1; ou = "fixe";

  // ---------- Panneau Enedis
  const [e0, e1] = COTES.pc; coffret("GTL_PC", e0, e1); plaque("plastron", [8.5, e0 + 8.5, L - 8.5, e1 - 8.5, 4], [], 36, 40, .5); R("gris", 52.5, 302.5, e0 + 12.5, e1 - 12.5, 40, 46, 3);
  R("blanc", 70, 198, e0 + 20, e1 - 18, 46, 92, 7, 4); R("lime", 69, 199, e0 + 19, e0 + 92, 45, 97, 8, 4); // compteur : capot bas vert
  face(78, 190, e0 + 104, e1 - 24, 92.3, (c, w, h) => { RC(c, 12, 10, w - 24, 33, 2, "#2e332f"); RC(c, 16, 14, w - 32, 25, 1, LG(c, 50, "#c9d3b4", "#b3bf9c")); T(c, "kWh", w - 20, 33, 6, { a: "right", g: 600, c: "#2c3324" }); T(c, "— — — — — —", 20, 22, 7, { a: "left", g: 700, c: "#2c3324", w: w - 42 }); RC(c, 16, 52, 18, 9, 4.5, "#e9ebe6", "#9fa49c", .5); T(c, "−", 25, 56.5, 9); RC(c, 39, 52, 18, 9, 4.5, "#e9ebe6", "#9fa49c", .5); T(c, "+", 48, 56.5, 9); C2(c, w - 24, 56.5, 1.8, "#d22f27"); for (let i = 0; i < 36; i++) { c.fillStyle = "#262724"; c.fillRect(17 + i * 2.1, 72, (i * 7 % 3 + 1) * .45, 9); } T(c, "Compteur communicant", 17, 89, 5, { a: "left", g: 500 }); }, 5);
  face(86, 182, e0 + 42, e0 + 74, 97.3, (c, w, h) => T(c, "Linky", w / 2, h / 2, 19, { g: 700, c: "#4c5a10" }), 5); zone("LINKY", 69, 199, e0 + 19, e1 - 18, 40, 99);
  R("module", 206, 286, e0 + 45, e1 - 45, 46, 88, 3); R("blanc", 211, 281, e0 + 66, e1 - 66, 86, 93, 2); const zm = COTES.manette; B("trou", 232, 260, zm - 26, zm + 26, 92.6, 93.2); R("noir", 235, 257, zm + 1, zm + 22, 91, 112, 3); // manette en position marche
  face(212, 231.5, zm - 50, zm + 50, 93.3, (c, w, h) => { T(c, "60 A", w / 2, 12, 6.6, { g: 700 }); T(c, "500 mA", w / 2, 88, 4.9, { g: 700 }); RC(c, w / 2 - 4, 76, 8, 7, .6, null, "#333", .4); T(c, "S", w / 2, 79.8, 5.4, { g: 700 }); }, 6); face(261, 280.5, zm - 20, zm + 20, 93.3, (c, w, h) => { T(c, "I", w / 2, 8, 8, { g: 700, c: "#c8352b" }); T(c, "O", w / 2, 33, 8, { g: 700, c: "#2c7a38" }); }, 6); R("jaune", 266, 276, zm - 45, zm - 35, 92, 96, 1.5); for (const x of [226, 266]) for (const z of [e0 + 55, e1 - 55]) C("gris", x, z, 4, 87, 88.6); C("trou", 300, e0 + 40, 6, 40, 40.6); C("trou", 311, e0 + 40, 6, 40, 40.6); zone("AGCP", 206, 286, e0 + 45, e1 - 45, 40, 113);

  // ---------- Coffret de communication
  const [c0, c1] = COTES.com, zh = c1 - 72, zb = c0 + 66; coffret("GTL_COM", c0, c1, [[17, zh - 25, 184, zh + 25, 1.5]]); rail(zh); rail(zb); const RJ = {};
  for (let s = 0; s < 2; s++) { const a = 20 + s * 82; R("gris", a, a + 79, zh - 24, zh + 24, 38, 88, 1.5); for (let j = 0; j < 4; j++) { const n = s * 4 + j + 1, x = a + 3.5 + j * 18.2, lib = n > 6; RJ[n] = x + 8.5; B(lib ? "gris" : "blanc", x, x + 17, zh - 21, zh + 21, 88, 90.5); if (!lib) { B("metal", x + 2, x + 15, zh - 13, zh + 2, 90, 91.5); B("trou", x + 3, x + 14, zh - 12, zh, 91.4, 91.7); for (let k = 0; k < 8; k++) B("laiton", x + 4.2 + k * 1.15, x + 4.8 + k * 1.15, zh - 3, zh, 91.6, 92); } face(x, x + 17, zh + 5, zh + 20.5, 90.8, (c, w, h) => { RC(c, 1, 1, w - 2, h - 2, 1, lib ? "#dadcd8" : "#f3c93a"); T(c, String(n), w / 2, 5.4, 6, { g: 700 }); T(c, lib ? "libre" : ["Séjour 1", "Séjour 2", "Chambre", "Bureau", "PAC", "Borne VE"][n - 1], w / 2, 11.4, 3.7, { w: w - 3, g: 600 }); }); zone("C_P" + n, x, x + 17, zh - 21, zh + 21, 80, 93); } }
  R("blanc", 200, 282, zh - 30, zh + 30, 38, 66, 4); face(206, 276, zh - 18, zh + 24, 66.3, (c, w) => { T(c, "DTIo", w / 2, 14, 12, { g: 700 }); T(c, "posé par l'opérateur", w / 2, 27, 6, { g: 500 }); }, 6); R("vert", 262, 276, zh - 38, zh - 28, 46, 60, 1.5); zone("C_DTIO", 200, 282, zh - 38, zh + 30, 38, 68);
  R("blanc", 20, 64.5, zb - 42, zb + 42, 38, 84, 2); C("gris", 42, zb - 2, 19.5, 82, 85, 32); C("trou", 42, zb - 2, 17.5, 84.6, 85.2, 32); for (const s of [-6, 6]) C("vis", 42 + s, zb - 4, 2.2, 85, 85.6); C("laiton", 42, zb + 9, 1.8, 85, 87.5, 10); face(24, 60, zb + 24, zb + 40, 84.3, (c, w) => { T(c, "VDI", w / 2, 5, 6, { g: 700 }); T(c, "0 042 80", w / 2, 12, 4, { g: 500 }); }); zone("C_PRISE", 20, 64.5, zb - 42, zb + 42, 38, 87);
  R("blanc", 84, 206, zb - 34, zb + 30, 38, 78, 4); face(90, 200, zb - 26, zb + 22, 78.3, (c, w, h) => { T(c, "Alimentation SmartKom", w / 2, 16, 9.4, { g: 700 }); T(c, "12 V, préamplificateur d'antenne", w / 2, 29, 6, { g: 500 }); C2(c, w / 2, 40, 2, "#37a84a"); }, 6); for (const x of [104, 186]) { C("metal", x, zb + 36, 4.4, 50, 60); B("metal", x - 4, x + 4, zb + 29, zb + 41, 50, 60); } zone("C_ALIM", 84, 206, zb - 34, zb + 42, 38, 80);
  R("vert", 240, 310, zb - 9, zb + 9, 38, 56, 2); B("laiton", 246, 304, zb - 4, zb + 4, 55, 58); for (let j = 0; j < 5; j++) vis(252 + j * 11.5, zb, 58); zone("C_BT", 240, 310, zb - 9, zb + 9, 38, 60);

  // ---------- Support réseau : JimCore ports vers le haut, JimSwitch2 ports vers le bas
  const [s0, s1] = COTES.sup; plaque("coffret", [0, s0, 250, s1, 6], [], 24, 29, 1); for (const x of [0, 246]) B("coffret", x, x + 4, s0 + 6, s1 - 6, 4, 40); zone("GTL_SUP", 0, 250, s0, s1, 0, 36);
  const SW = { core: { x0: 14, x1: 155, z0: 432, z1: 547, d0: 31, d1: 59 }, sw2: { x0: 24, x1: 224, z0: 256, z1: 420, d0: 31, d1: 75 } }, { core: K, sw2: W } = SW;
  R("blanc", K.x0, K.x1, K.z0, K.z1, K.d0, K.d1, 2); face(K.x0 + 8, K.x1 - 8, K.z0 + 10, K.z1 - 12, K.d1 + .3, (c, w, h) => { T(c, "JimCore", w / 2, h / 2 - 9, 19, { g: 700 }); T(c, "CRS305, 4 ports SFP+", w / 2, h / 2 + 10, 8.5, { g: 500 });["JimRouter", "TV", "Switch2", "Fibre"].forEach((t, i) => T(c, t, 14 + i * 29, 5, 6, { g: 500 })); }, 4.5);
  const SFP = [0, 1, 2, 3].map(i => K.x0 + 22 + i * 29); for (const x of SFP) { B("metal", x - 8, x + 8, K.z1 - 2, K.z1 + 1.5, 38, 51); B("trou", x - 7, x + 7, K.z1 + 1, K.z1 + 1.8, 39, 50); B("noir", x - 5.5, x + 5.5, K.z1, K.z1 + 13, 40, 49); } B("led", K.x1 - 12, K.x1 - 9, K.z1 - .5, K.z1 + .8, 42, 45);
  R("blanc", W.x0, W.x1, W.z0, W.z1, W.d0, W.d1, 5); face(W.x0 + 12, W.x1 - 12, W.z0 + 8, W.z1 - 14, W.d1 + .3, (c, w, h) => { T(c, "JimSwitch2", w / 2, h / 2 - 10, 21, { g: 700 }); T(c, "CSS610, 8 ports RJ45 et 2 SFP+", w / 2, h / 2 + 11, 9, { g: 500 }); for (let i = 0; i < 8; i++) T(c, String(i + 1), 5.5 + i * 15.2, h - 5, 7, { g: 600 }); }, 4.5);
  const RS = [...Array(8)].map((_, i) => W.x0 + 17.5 + i * 15.2), SF2 = [W.x0 + 150, W.x0 + 172]; for (const x of RS) { B("metal", x - 7, x + 7, W.z0 - 1.5, W.z0 + 2, 46, 62); B("trou", x - 6, x + 6, W.z0 - 1.8, W.z0, 47.5, 60.5); } for (const x of SF2) { B("metal", x - 8, x + 8, W.z0 - 1.5, W.z0 + 2, 47, 60); B("trou", x - 7, x + 7, W.z0 - 1.8, W.z0, 48, 59); }
  zone("C_CORE", K.x0, K.x1, K.z0, K.z1 + 12, 30, 62); zone("C_SW2", W.x0, W.x1, W.z0 - 2, W.z1, 30, 77);
  const pc = (x, z, d, r = 19) => { C("gris", x, z, r, d, d + 1.5, 32); C("trou", x, z, r - 2, d + 1, d + 1.8, 32); for (const s of [-6, 6]) C("vis", x + s, z - 2, 2.1, d + 1.5, d + 2.2, 10); C("laiton", x, z + 9, 1.7, d + 1.5, d + 7, 10); };
  R("blanc", 176, 228, 528, 580, 29, 41, 4); pc(202, 554, 41); R("noir", 174, 230, 428, 520, 29, 54, 5); pc(202, 497, 54, 17); pc(202, 453, 54, 17); zone("PRISE_SUP", 174, 230, 428, 580, 29, 62);

  // ---------- Terre, en pied de GTL
  ou = "fils"; for (const x of [96, 176]) C("noir", x, 150, 6, 3, 26); B("cuivre", 88, 184, 140, 160, 26, 30); for (const x of [98, 118, 154, 174]) C("vis", x, 150, 5, 30, 33, 6); ou = "capots"; face(78, 230, 138, 162, DG + .2, (c, w, h) => { RC(c, 0, 0, w, h, 3, "#e8f2df", "#3c9a47", .8); T(c, "Terre : barrette de coupure", w / 2, h / 2 + .5, 11, { g: 600, c: "#22572b" }); }, 5); ou = "fixe"; zone("GTL_TERRE", 64, 244, 100, 200, 3, 66);

  // ---------- Placard : du caisson de la GTL au bout de la cloison TV
  const q0 = 430, q1 = 964, qd0 = -187, qd1 = 118, qh = 2580, et = 330; for (const [x0, x1] of [[q0, q0 + 18], [q1 - 18, q1]]) B("bois", x0, x1, 0, qh, qd0, qd1); B("bois", q0 + 18, q1 - 18, qh - 18, qh, qd0, qd1); B("bois", q0 + 18, q1 - 18, 60, 78, qd0, qd1); B("bois2", q0 + 18, q1 - 18, 78, qh - 18, qd0, qd0 + 6); for (const z of [et, 760, 1180, 1600, 2020]) B("bois", q0 + 18, q1 - 18, z - 18, z, qd0, qd1 - 15); B("bois", q0 + 18, q1 - 18, 0, 60, qd1 - 60, qd1 - 42); zone("PLACARD", q0, q1, 0, qh, qd0, qd0 + 12); zone("PLACARD", q0, q0 + 18, 0, qh, qd0, qd1); zone("PLACARD", q1 - 18, q1, 0, qh, qd0, qd1); for (const z of [et, 760, 1180, 1600, 2020]) zone("PLACARD", q0, q1, z - 18, z, qd0, qd1);
  const nx = 510, nd = qd1 - 35; R("noir", nx, nx + 103, et + 4, et + 161, nd - 232, nd - 3, 4); R("anthr", nx + 1, nx + 102, et + 5, et + 160, nd - 4, nd, 3); for (const j of [0, 1]) { R("noir", nx + 9 + j * 38, nx + 43 + j * 38, et + 14, et + 148, nd - 2, nd + 2, 1.5); B("anthr", nx + 12 + j * 38, nx + 40 + j * 38, et + 128, et + 131, nd + 1.5, nd + 2.6); } for (const [k, z] of [["led", 140], ["led", 128], ["led", 116]]) C(k, nx + 93, et + z, 1.4, nd - .5, nd + .4, 10); C("metal", nx + 93, et + 24, 5, nd - .5, nd + .8, 20); for (const x of [nx + 14, nx + 89]) for (const d of [nd - 210, nd - 20]) C("noir", x, et + 2, 6, d - 6, d + 6); zone("NAS", nx, nx + 103, et, et + 161, nd - 232, nd + 3);
  const ux = 740; R("anthr", ux, ux + 117, et + 3, et + 52, nd - 112, nd, 5); R("noir", ux + 1, ux + 116, et + 48, et + 54, nd - 111, nd - 1, 2); for (const x of [30, 48]) { B("bleu", ux + x, ux + x + 13, et + 22, et + 28, nd - .5, nd + .4); } C("metal", ux + 96, et + 26, 5, nd - .5, nd + 1, 20); B("led", ux + 84, ux + 86, et + 25, et + 27, nd - .2, nd + .5); zone("NUC", ux, ux + 117, et, et + 55, nd - 112, nd + 2);
  for (const b of [0, 1]) { const x = 560 + b * 190, z = 610, d = qd0 + 6; R("blanc", x - 40, x + 112, z - 40, z + 40, d, d + 9, 5); for (const j of [0, 1]) pc(x + j * 71, z, d + 9); }

  // ---------- Fils et cordons
  const arr = (pts, r) => { const o = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], A = pts[i - 1], Z = pts[i + 1], da = p.distanceTo(A), dz = p.distanceTo(Z), q = Math.min(r, da * .48, dz * .48); if (q < .5) { o.push(p); continue; } const u = p.clone().lerp(A, q / da), v = p.clone().lerp(Z, q / dz); for (let k = 0; k <= 5; k++) { const t = k / 5; o.push(u.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(v, t * t)); } } o.push(pts.at(-1)); return o; };
  function tube(P, r, c1, c2, n = 7, ray = 16) {
    let pts = arr(P.filter((p, i) => !i || Math.hypot(...p.map((v, k) => v - P[i - 1][k])) > .6).map(p => new THREE.Vector3(...p)), ray);
    if (c2) pts = pts.flatMap((p, i) => { if (!i) return [p]; const a = pts[i - 1], n = Math.max(1, Math.round(a.distanceTo(p) / 14)); return Array.from({ length: n }, (_, k) => a.clone().lerp(p, (k + 1) / n)); });
    const pos = [], nor = [], col = [], idx = [], K1 = new THREE.Color(c1), K2 = new THREE.Color(c2 || c1), t = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3(); let prev = null;
    pts.forEach((p, i) => { t.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize(); if (!prev) { prev = new THREE.Vector3(Math.abs(t.x) < .9 ? 1 : 0, Math.abs(t.x) < .9 ? 0 : 1, 0); } N.copy(prev).addScaledVector(t, -prev.dot(t)).normalize(); prev.copy(N); Bn.crossVectors(t, N); for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), v = N.clone().multiplyScalar(x).addScaledVector(Bn, y); pos.push((p.x + v.x * r) / 1000, (p.y + v.y * r) / 1000, (p.z + v.z * r) / 1000); nor.push(v.x, v.y, v.z); const k = c2 && i % 2 ? K2 : K1; col.push(k.r, k.g, k.b); } if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } });
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); q.setIndex(idx); return q;
  }
  const mFil = new THREE.MeshLambertMaterial({ vertexColors: true }), mSel = new THREE.MeshLambertMaterial({ color: 0xe5007d, emissive: 0x7a0043 }), FILS = [];
  const fil = (ids, gs, visible) => { if (!gs.length) return; const m = new THREE.Mesh(mergeGeometries(gs), mFil); m.raycast = () => { }; m.userData.ids = ids; (visible ? S.fixe : S.fils).add(m); FILS.push(m); };
  let nt = 0; const terre = (x, z, d) => { const j = nt++, xb = 48 + (j % 32) * 8.3; return [[x, z, d], [x, ZBT + 32 + j % 4 * 3, d], [xb, ZBT + 22 + j % 4 * 3, 44], [xb, ZBT + 4, 50]]; };
  const gai = []; // une gaine par circuit : fils tirés jusqu'à l'appareil
  FOUR.filter(f => f.pied).forEach((f, k) => {
    const [x, d, z] = [(f.pied[0] - ORIG.x) * 1000, (f.pied[1] - ORIG.y) * 1000, f.pied[2] * 1000], tl = /TL\d+/.exec(f.rep)?.[0], b = f.rep.split(" ")[0];
    if (f.fam === "cou") {
      let e = tl && INFO[tl] && !INFO[tl].opt ? INFO[tl] : Object.values(INFO).find(e => e.l === b && e.k === "dj"); if (!e) return; if (["E1", "E2", "E3"].includes(e.id)) e = INFO["WAGO_" + e.id]; gai.push([f, e.id]);
      const p = POS[e.id], zs = p.z - 56 - k % 3 * 2.6, dv = 12 + k % 5 * 4, r = /^10/.test(e.sec || "") ? 2.9 : /^6/.test(e.sec || "") ? 2.2 : 1.5, G = [], wg = e.k === "wago", ph = tl && !wg ? VIOLET : ROUGE, po = wg ? [p.m - 6, p.m + 6] : [p.a + 4.6 - (e.dir ? 0 : 1.8), p.b - 4.6 - (e.dir ? 0 : 1.8)];
      [[BLEU, po[0], -2.6], [ph, po[1], 2.6]].forEach(([c, xp, o]) => G.push(tube([[x + o, z + 30, d], [x + o, z - 60, dv], [x + o, zs + 16, dv], [x + o, zs, 26], [xp, zs, 66], [xp, p.z - (wg ? 36 : 38), wg ? 72 : 80]], r, c)));
      G.push(tube([[x, z + 30, d + 2.4], [x, z - 60, dv + 2], ...terre(x, ZBT + 60, dv + 2)], r, VERT, JAUNE)); fil([e.id, ...(e.am ? [e.am] : []), ...(e.k === "tl" ? [e.cir] : [])], G, 0); f.appareil = e.id;
    } else if (f.fam === "net") {
      const c = /fibre/i.test(f.nom) ? FIBRE : /TV|Antenne/.test(f.rep) ? "#f1f1ec" : SARC, n = /RJ45 du séjour/.test(f.nom) ? [1, 2] : /chambre/i.test(f.nom) ? [3] : /bureau/i.test(f.nom) && c === SARC ? [4] : /PAC/.test(f.nom) ? [5] : [], xd = 262 + k % 7 * 11, G = [];
      if (c === SARC) for (const [j, i] of n.entries()) { G.push(tube([[x + j * 5, z + 30, d], [xd + j * 5, z - 70, 14 + j * 6], [xd + j * 5, zh + 52 + i * 2, 14 + j * 6], [RJ[i], zh + 44 + i * 2, 30], [RJ[i], zh + 22, 60]], 3.3, c)); f.appareil ||= "C_P" + i; }
      else if (c === FIBRE) { const s = SFP[/bureau/i.test(f.nom) ? 0 : 1]; G.push(tube([[x, z + 30, d], [xd, z - 70, 20], [xd, 614 - s / 20, 20], [s, 607 - s / 20, 34], [s, K.z1 + 30, 44.5], [s, K.z1 + 12, 44.5]], 1.6, c)); f.appareil = "C_CORE"; }
      else { const s = /Antenne/.test(f.rep) ? 104 : 186; G.push(tube([[x, z + 30, d], [xd, z - 70, 14], [xd, zb + 70, 14], [s, zb + 62, 30], [s, zb + 40, 55]], 3.4, c)); f.appareil = "C_ALIM"; }
      if (G.length) fil([f.appareil, ...n.map(i => "C_P" + i)], G, 0);
    }
  });
  // Borne de recharge : pas de point RJ45 séparé sur le plan, le sixième connecteur reçoit son câble par le même chemin
  fil(["C_P6"], [tube([[336, 2530, 20], [336, zh + 66, 20], [RJ[6], zh + 56, 30], [RJ[6], zh + 22, 60]], 3.3, SARC)], 0);
  // Répartition : disjoncteur de branchement, répartiteur, différentiels
  const rp = POS.REPART, vR = j => rp.a + 9 + j * 8.9; fil(["AGCP", "REPART"], [[BLEU, 226, 13, 70, 0], [ROUGE, 266, -13, 80, 1]].map(([c, x, u, d, j]) => tube([[x, e0 + 52, 84], [x, e0 + 28, 78], [x + 30 + j * 8, e0 + 28, 52], [300 + j * 11, e0 + 40, 30], [300 + j * 11, e1 + 6, 30], [300 + j * 11, 1186, 24], [vR(j), 1216 + j * 8, 24], [vR(j), rp.z + u - 30, d + 2], [vR(j), rp.z + u - 5, d]], 3.9, c)), 0);
  fil(["LINKY", "AGCP"], [[BLEU, 150, 226], [ROUGE, 172, 266]].map(([c, x, y], j) => tube([[x, e0 + 24, 52], [x, e0 + 15, 46], [202 + j * 2, e0 + 15, 43], [202 + j * 2, e1 - 24, 44], [y, e1 - 24, 60], [y, e1 - 52, 84]], 3.9, c)), 0);
  ["SPD", "ID3", "ID5", "ID1", "ID2", "ID4", "TDC", "DJVE"].forEach((id, j) => { const p = POS[id], o = p.i === 4, G = [[BLEU, 13, 70, 0], [ROUGE, -13, 80, 1]].map(([c, u, d, i]) => { const xs = vR(j + 2), xt = ["ID3", "ID5", "ID1", "ID2"].includes(id) ? [p.a + 4.3, p.a + 12.3][i] : id === "ID4" ? [p.a + 4.3, p.a + 12.3][i] : id === "SPD" ? [p.a + 4.3, p.a + 13][i] : [p.a + 4.6, p.b - 4.6][i], g = 11 + (j % 5) * 4.6, zt = p.z + 57 + i * 4, d2 = 16 + i * 7; return o ? tube([[xs, rp.z + u + 5, d + 1], [xs, rp.z + 60 + i * 3, 58], [xt, rp.z + 60 + i * 3, 58], [xt, p.z + 38, 82]], 2.5, c) : tube([[xs, rp.z + u + 5, d + 1], [xs, rp.z + 56 + i * 3, 52], [xs, rp.z + 58 + i * 3, d2], [g, rp.z + 62, d2], [g, zt, d2], [g + 6, zt, 52], [xt, zt, 58], [xt, p.z + 38, 82]], 2.5, c); }); fil([id, "REPART"], G, 0); });
  // Bornes Wago vers les télérupteurs, et arrivées E1, E2, E3
  for (const c0 of ["E1", "E2", "E3"]) { const s = POS[c0], w = POS["WAGO_" + c0], G = [[BLEU, s.a + 6.4, -4, 1], [ROUGE, s.b - 2.8, 4, -1]].map(([c, x, o, q], i) => tube([[x, s.z - 38, 80], [x, s.z - 50 - i * 3, 62], [x + 2, s.z - 52 - i * 3, 40], ...(c0 === "E3" ? [[330 + i * 5, s.z - 52, 40], [330 + i * 5, w.z - 50, 40]] : []), [w.m + o, w.z - 50 - i * 3, 40], [w.m + o, w.z + (q > 0 ? 6 : -30), 80], [w.m + o * .6, w.z + (q > 0 ? 8 : -26), 76]], 1.5, c)); fil([c0, "WAGO_" + c0], G, 0); }
  RANGEES[0].items.filter(e => !e.opt).forEach((e, k) => { const s = POS["WAGO_" + e.cir] || POS[e.cir], p = POS[e.id], wg = !!POS["WAGO_" + e.cir], G = [[BLEU, p.a + 3.4, 1], [ROUGE, p.b - 3.4, -1]].map(([c, x, q], i) => wg ? tube([[s.m - q * 2.3, s.z + (q > 0 ? 18 : -17), 76], [s.m - q * 7.2, s.z + (q > 0 ? 22 : -10), 82], [s.m - q * 7.2, s.z + 48 + k % 4 * 2, 62], [s.m - q * 7.2, 1812, 50], [s.m - q * 7.2, p.z - 62 - k % 4 * 3, 46], [x, p.z - 62 - k % 4 * 3, 62], [x, p.z - 36, 82]], 1.4, c) : tube([[s.a + 4.6, s.z - 38, 80], [s.a + 4.6, s.z - 52, 60], [322 + i * 4, s.z - 52, 36], [322 + i * 4, p.z - 72, 36], [x, p.z - 66, 60], [x, p.z - 36, 82]], 1.5, c)); fil([e.id, e.cir, "WAGO_" + e.cir], G, 0); });
  // Arrivée Enedis, terres, alimentation du réseau
  fil(["GTL_PC", "LINKY"], [tube([[32, HPLAF - 10, 30], [32, 1165, 22], [32, e1 - 20, 24], [96, e1 - 30, 42], [96, e1 - 60, 42]], 9.5, NOIR, null, 12, 50)], 0);
  fil(["GTL_TERRE", "BT"], [tube([[108, -5, 20], [108, 142, 28]], 4.2, VERT, JAUNE), tube([[164, 158, 30], [164, 190, 16], [66, 215, 12], [66, ZBT - 20, 16], [66, ZBT - 4, 48]], 4.2, VERT, JAUNE)], 0);
  fil(["SPD", "BT"], [tube([[POS.SPD.b - 8, POS.SPD.z - 36, 80], [POS.SPD.b - 8, POS.SPD.z - 54, 60], [POS.SPD.b - 8, ZBT + 5, 50]], 2.5, VERT, JAUNE)], 0);
  fil(["C_BT", "BT"], [tube([[300, ZBT - 4, 48], [314, ZBT - 20, 16], [314, zb + 20, 16], [298, zb + 3, 58]], 2.2, VERT, JAUNE)], 0);
  fil(["VDI", "C_PRISE", "PRISE_SUP"], [BLEU, ROUGE].flatMap((c, i) => { const p = POS.VDI, x = [p.a + 4.6, p.b - 4.6][i]; return [tube([[x, p.z - 38, 80], [x, p.z - 51, 60], [72 + i * 4, p.z - 53, 14], [72 + i * 4, zb - 50, 14], [36 + i * 12, zb - 50, 44], [36 + i * 12, zb - 38, 60]], 1.5, c), tube([[72 + i * 4, zb - 46, 14], [72 + i * 4, 612, 14], [196 + i * 12, 604, 16], [196 + i * 12, 560, 27]], 1.5, c)]; }), 0);
  // Cordons : brassage, jarretières, placard
  const br = (n, port, k) => tube([[RJ[n], zh - 6, 92], [RJ[n], zh - 14, 104], [RJ[n], zh - 44 - k * 2.2, 90], [262 + k * 7, zh - 52 - k * 2.2, 86], [262 + k * 7, c0 + 14, 80], [262 + k * 7, 600, 46], [262 + k * 7, 236 - k * 2, 46], [RS[port], 232 - k * 2, 54], [RS[port], W.z0 + 2, 54]], 2.5, SARC);
  for (let n = 1; n <= 6; n++) fil(["C_P" + n, "C_SW2"], [br(n, n - 1, n - 1)], 0);
  fil(["C_DTIO", "C_CORE"], [tube([[269, zh - 36, 53], [269, zh - 56, 60], [330, zh - 62, 60], [330, 606, 46], [SFP[3], 592, 46], [SFP[3], K.z1 + 12, 44.5]], 1.5, JAUNE)], 0);
  fil(["C_DTIO"], [tube([[277, 612, 30], [318, 614, 26], [318, zh - 50, 26], [290, zh - 52, 46], [256, zh - 44, 50], [256, zh - 28, 50]], 1.5, JAUNE)], 0);
  fil(["C_CORE", "C_SW2"], [tube([[SFP[2], K.z1 + 12, 44.5], [SFP[2], 582, 48], [165, 582, 50], [165, 428, 50], [236, 424, 52], [236, 238, 52], [SF2[0], 236, 53.5], [SF2[0], W.z0 + 2, 53.5]], 1.5, "#2aa7c9")], 1);
  const bo = (s, x, d, k) => tube([[RS[s], W.z0 + 2, 54], [RS[s], 242 - k * 6, 71], [L + 14 + k * 8, 240 - k * 6, 71], [L + 30 + k * 8, 238 - k * 6, 40], [q0 + 9, 238 - k * 6, 30], [q0 + 70, 236 - k * 6, qd0 + 40], [x - 30, et - 60, qd0 + 30], [x, et + 20, qd0 + 22], [x, et + 40, d]], 2.5, SARC, null, 7, 26);
  fil(["C_SW2", "NAS"], [bo(6, nx + 30, nd - 232, 0)], 1); fil(["C_SW2", "NUC"], [bo(7, ux + 40, nd - 112, 1)], 1);
  for (const [id, x, xp, h, d] of [["NAS", nx + 80, 560, 60, nd - 232], ["NUC", ux + 80, 750, 30, nd - 112]]) fil([id], [tube([[x, et + h, d], [x, et + h, qd0 + 24], [xp, et + h + 20, qd0 + 24], [xp, 580, qd0 + 34], [xp, 606, qd0 + 30]], 2.8, NOIR)], 1), R("noir", xp - 15, xp + 15, 595, 625, qd0 + 16, qd0 + 42, 5);

  // ---------- Assemblage
  for (const [s, o] of Object.entries(seaux)) for (const [m, l] of Object.entries(o)) { const x = new THREE.Mesh(mergeGeometries(l), M[m]); l.forEach(q => q.dispose()); x.raycast = () => { }; S[s].add(x); }
  { // range les façades dans l'image, des plus hautes aux plus basses
    let ax = 0, ay = 0, ah = 0; for (const f of [...faces].sort((a, b) => b.h * b.px - a.h * a.px)) {
      const W = f.W = Math.ceil(f.w * f.px), H = f.H = Math.ceil(f.h * f.px); if (ax + W > AW) { ax = 0; ay += ah + 4; ah = 0; } const X = f.X = ax, Y = f.Y = ay; ax += W + 4; ah = Math.max(ah, H); if (Y + H > AH) throw new Error("image des façades pleine");
      const q = new THREE.PlaneGeometry(f.w, f.h), uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (X + uv.getX(i) * W) / AW, 1 - (Y + (1 - uv.getY(i)) * H) / AH); q.translate(...f.p); geoF[f.s].push(mm(q));
    }
  }
  const mF = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -1 }); mF.color.set(0xf3f3f1);
  for (const s of ["fixe", "capots"]) if (geoF[s].length) { const x = new THREE.Mesh(mergeGeometries(geoF[s]), mF); x.raycast = () => { }; x.renderOrder = 2; S[s].add(x); }
  const peindre = () => { c.clearRect(0, 0, AW, AH); for (const f of faces) { c.save(); c.translate(f.X, f.Y); c.beginPath(); c.rect(0, 0, f.W, f.H); c.clip(); c.scale(f.px, f.px); f.dessin(c, f.w, f.h); c.restore(); } tex.needsUpdate = true; }; peindre();
  const cadre = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xe5007d, depthTest: false, transparent: true })); cadre.raycast = () => { }; cadre.renderOrder = 9; cadre.visible = false; g.add(cadre);
  const voile = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xe5007d, transparent: true, opacity: .16, depthWrite: false })); voile.raycast = () => { }; voile.renderOrder = 8; voile.visible = false; g.add(voile);
  const centre = id => { const z = zones.find(q => q.userData.g === id); return z && { p: z.position, s: z.geometry.parameters }; };
  return {
    g, zones, peindre, centre, gai, POS, tex,
    ouvrir(o) { S.capots.visible = !o; S.fils.visible = o; },
    choisir(id) { const z = centre(id); cadre.visible = voile.visible = !!z; if (z) for (const q of [cadre, voile]) { q.position.copy(z.p); q.scale.set(z.s.width + .002, z.s.height + .002, z.s.depth + .004); } for (const m of FILS) m.material = id && m.userData.ids[0] === id || id && m.userData.ids.includes(id) && !/^(REPART|BT|C_SW2|E\d|EEXT)$/.test(id) ? mSel : mFil; },
  };
}
