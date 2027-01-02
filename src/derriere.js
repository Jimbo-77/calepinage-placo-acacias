// Ce qu'il y a derrière les plaques : couches des parois, ossature, isolant, film et gaines. Unités : mètres.
import { PANS, PLAFONDS, TYPES, PLAQUE } from "./donnees.js";
import { morceaux } from "./calepinage.js";
import { POINTS } from "./points.js";
import { gainesAir } from "./vmc.js";
import { courber } from "./courbes.js";

const PL = PLAQUE.e, r3 = v => Math.round(v * 1000) / 1000;
export const PAN = Object.fromEntries(PANS.map(p => [p.id, p]));

// ---------- Ouvrages. Cloison : c0 et c1 = nus finis, A = faces côté c0, B = faces côté c1. fin = bouts libres.
const C = (id, niv, axe, c0, c1, a0, a1, A, B, o = {}) => ({ id, niv, axe, c0, c1, a0, a1, z0: 0, z1: o.z1 || 3, A, B, cloison: 1, fin: o.fin || [], couv: o.couv });
const CLOISONS = [
  C("c1", 0, "x", 3.43, 3.53, .15, 1.29, ["TA"], ["EA"]),
  C("c2", 0, "y", 1.19, 1.29, 3.43, 3.79, ["EB"], ["TB"]),
  C("c3", 0, "x", 3.69, 3.79, 1.19, 3.49, ["TV"], ["EC"]),
  C("c4", 0, "y", 3.39, 3.49, 3.43, 3.79, ["TC"], ["ED"]),
  C("c5", 0, "x", 3.43, 3.53, 3.39, 7.94, ["TD"], ["EE", "WA", "KA"]),
  C("c6", 0, "y", 4.68, 4.76, 3.53, 4.58, ["EF"], ["WB"]),
  C("c7", 0, "x", 4.50, 4.58, 4.68, 7.06, ["WC", "KC"], ["EG"], { fin: [1] }),
  C("c8", 0, "y", 6.25, 6.32, 3.53, 4.50, ["WD"], ["KB"]),
  C("e1", 1, "x", 3.03, 3.10, .15, 3.00, ["HA"], ["DA"]),
  C("e2", 1, "y", 2.91, 3.00, 3.03, 5.27, ["DD"], ["HB", "LS"]),
  C("e3", 1, "x", 3.71, 3.79, 3.00, 6.31, ["HC", "BC"], ["LC", "LN"]),
  C("e4", 1, "y", 4.60, 4.67, .105, 3.71, ["HD"], ["BA"]),
  C("e5", 1, "x", 3.03, 3.10, 5.81, 7.85, ["BB"], ["BE", "LB2"]),
  C("e6", 1, "y", 6.24, 6.31, 3.10, 3.79, ["BD"], ["LR"]),
  C("e7", 1, "y", 1.54, 1.61, 3.10, 4.00, ["DB"], ["DC"], { fin: [1] }),
  C("e8", 1, "x", 3.93, 4.00, 2.65, 2.91, ["DJ"], ["DI"]),
];
// Doublages et habillages : une seule face, le reste de l'épaisseur est derrière elle
// Laine et film des façades : prolongés jusqu'au mur voisin dans les angles [laine début, laine fin, film début, film fin]
const ANGLES = { FS: [0, 3.53, 0, 3.53], HF: [0, 3.10, 0, 3.10], BF: [0, 3.10, 0, 3.10], DF: [3.10, 5.27, 3.10, 5.27], CA: [8.46, 11.77, 8.46, 11.638], CB: [8.46, 11.77, 8.46, 11.638], CC: [.292, 2.73, .292, 2.73], CD: [2.73, 5.148, 2.73, 5.148] };
const SYS = w => w.id === "VA" ? "vmc" : w.sys.startsWith("Coffre de la VMC") ? "vmcs" : w.id === "GT" ? "gtl" : w.sys.startsWith("Contre") ? "mit" : w.sys.startsWith("Doublage") ? "fac" : w.sys.startsWith("Coffre") ? "cof" : w.sys.startsWith("Habillage") ? "hab" : w.sys.includes("galandage") ? "gal" : w.sys.startsWith("Cloison 98") ? "tv" : "c72";
// Cloisons sans laine : paroi de douche et retour du WC, même pièce des deux côtés. Les habillages n'en ont pas non plus.
const SANS_LAINE = new Set(["e7", "e8"]);
const EP = { mit: .105, fac: .15, hab: .06, gtl: .0605, cof: .06, c72: .0725, vmc: .2, vmcs: .055 };
const dansCloison = new Set(CLOISONS.flatMap(c => [...c.A, ...c.B]));
export const OUVRAGES = [...CLOISONS, ...PANS.filter(w => !dansCloison.has(w.id)).map(w => {
  const e = EP[SYS(w)], at2 = w.at - w.n * e;
  return { id: w.id, niv: w.niv, axe: w.axe, c0: Math.min(w.at, at2), c1: Math.max(w.at, at2), a0: w.a0, a1: w.a1, z0: w.z0, z1: w.z1, A: w.n < 0 ? [w.id] : [], B: w.n > 0 ? [w.id] : [], fin: [] };
})];
export const OUV = {};
for (const o of OUVRAGES) {
  const P = [...o.A, ...o.B].map(i => PAN[i]), p = P[0]; o.pans = P.map(x => x.id); o.sys = SYS(p); o.pan = p;
  const vus = new Set(); o.trous = P.flatMap(x => x.trous).filter(t => { const k = [t.a0, t.a1, t.z0].join(); if (vus.has(k)) return false; vus.add(k); return true; });
  for (const x of o.pans) OUV[x] = o;
}

// ---------- Couches, de la pièce vers l'arrière
const NOM = { tv: 98, gal: 98, c72: 72, mit: 105, fac: 150, hab: 60, gtl: 61, cof: 60, vmc: 200, vmcs: 55 };
const pq = t => ({ k: t, nom: TYPES[t].nom, mm: 12.5 });
function faceOpposee(w) { const o = OUV[w.id], F = (o.A.includes(w.id) ? o.B : o.A).map(i => PAN[i]); let b = null, m = 0; for (const f of F) { const r = Math.min(f.a1, w.a1) - Math.max(f.a0, w.a0); if (r > m) { m = r; b = f; } } return b; }
export function coupe(w) {
  if (w.r) return { total: null, couches: [] };
  const av = [...w.couches].reverse().map(pq), s = SYS(w), total = NOM[s]; let c;
  if (OUV[w.id].cloison || w.id === "KF") { const f = w.id === "KF" ? PAN.CE : faceOpposee(w); c = [...av, SANS_LAINE.has(OUV[w.id].id) ? { k: "vid", nom: "Montants M48, sans laine", mm: 48 } : { k: "lai", nom: s === "gal" ? "Montants M48, châssis coulissant et laine 45 mm autour" : "Montants M48 et laine 45 mm", mm: 48 }, ...(f ? f.couches.map(pq) : [])]; }
  else if (s === "mit") c = [...av, { k: "lai", nom: "Montants M70 et laine 70 mm", mm: 70 }, { k: "vid", nom: "Vide, aucun contact avec le mur", mm: 10 }, { k: "mur", nom: "Mur mitoyen" }];
  else if (s === "fac") c = [...av, { k: "vid", nom: "Fourrures : passage des gaines électriques", mm: 17.5 }, { k: "film", nom: "Film hygrovariable Vario Xtra", mm: 0 }, { k: "lai", nom: "Laine GR32, R = 3,75", mm: 120 }, { k: "mur", nom: "Mur de façade" }];
  else if (s === "hab") c = [...av, { k: "vid", nom: "Fourrures et vide, sans laine", mm: 47.5 }, { k: "mur", nom: w.id === "DG" ? "Cloison" : "Mur" }];
  else if (s === "vmc") c = [...av, { k: "lai", nom: "Gaines de VMC calées dans la laine", mm: 175 }, { k: "mur", nom: "Pignon" }];
  else if (s === "vmcs") c = [...av, { k: "lai", nom: "Laine, sans contact avec les gaines", mm: 30 }];
  else if (s === "gtl") c = [...av, { k: "vid", nom: "Montants M48 rapprochés", mm: 48 }];
  else c = [...av, { k: "vid", nom: "Ossature du bâti-support", mm: 47.5 }];
  return { total, couches: c };
}
export const passeDans = f => PLAFONDS.filter(c => f.segs.some(s => s.loc === c.id));
export const epaisseur = o => NOM[o.sys];
export const ENTRAXE = { tv: .4, gal: .4, c72: .4, mit: .6, fac: .6, hab: .6, gtl: .25, cof: .4, vmc: .6, vmcs: .6 };
const entraxe = o => o.sys === "fac" && o.pan.couches.includes("hab") ? .4 : ENTRAXE[o.sys];

// ---------- Ossature : un montant à chaque joint de plaque, le reste à l'entraxe du système
export function volumes(pieces) {
  const V = [];
  for (const o of OUVRAGES) {
    const n = (o.pan.n), nbA = o.A.length ? PAN[o.A[0]].couches.length : 0, nbB = o.B.length ? PAN[o.B[0]].couches.length : 0;
    let i0, i1; // creux entre les plaques, le long de la normale
    if (o.cloison) { i0 = o.c0 + nbA * PL; i1 = o.c1 - nbB * PL; } else if (n > 0) { i0 = o.c0; i1 = o.c1 - nbB * PL; } else { i0 = o.c0 + nbA * PL; i1 = o.c1; }
    const av = n > 0 ? i1 : i0, dir = n > 0 ? -1 : 1; // nu arrière de la plaque et sens vers l'arrière
    const prof = { fac: [0, .0175], hab: [0, .0175], mit: [0, .07], gtl: [0, .048], cof: [0, .047], c72: [0, .048], vmc: [0, .0175], vmcs: [0, .0175] }[o.sys];
    const os = o.cloison ? [i0, i1] : [av + dir * prof[0], av + dir * prof[1]].sort((a, b) => a - b);
    const la = SANS_LAINE.has(o.id) ? null : o.id === "KF" ? [av, av + dir * .048] : o.cloison ? [i0, i1] : o.sys === "fac" ? [av + dir * .018, av + dir * .138]  : o.sys === "mit" ? [av, av + dir * .07] : o.sys === "vmc" ? [av + dir * .0175, av + dir * .17] : null;
    if (la) la.sort((a, b) => a - b);
    const J = new Set(); for (const p of pieces) if (o.pans.includes(p.pan) && !p.tab) for (const u of [p.bb[0], p.bb[2]]) if (u > o.a0 + .05 && u < o.a1 - .05) { if (o.pans.some(i => Math.abs(PAN[i].a0 - u) < .002 || Math.abs(PAN[i].a1 - u) < .002) && (u < o.a0 + .12 || u > o.a1 - .12)) continue; J.add(r3(u)); }
    const pas = entraxe(o), joints = [...J].sort((a, b) => a - b), base = joints[0] ?? o.a0, M = [o.a0 + .025, o.a1 - .025];
    for (const t of o.trous) for (const u of [t.a0 - .025, t.a1 + .025]) if (u > o.a0 && u < o.a1) M.push(u);
    for (const j of joints) if (M.every(m => Math.abs(m - j) > .03)) M.push(j);
    for (let u = base - Math.floor((base - o.a0) / pas) * pas; u < o.a1; u += pas) if (M.every(m => Math.abs(m - u) > .1)) M.push(r3(u));
    M.sort((a, b) => a - b);
    const larg = o.sys === "fac" || o.sys === "hab" || o.sys === "vmc" ? .047 : .036, dbl = o.sys === "c72" || o.sys === "mit" || o.id === "c3";
    const mont = [], double = o.id === "KF" || o.sys === "vmcs"; // fond de niche : même ossature que le mur de la cuisine
    for (const m of M) {
      let S = [[o.z0, o.z1]]; for (const t of o.trous) if (m > t.a0 && m < t.a1) S = S.flatMap(([a, b]) => [[a, Math.min(b, t.z0)], [Math.max(a, t.z1), b]]).filter(([a, b]) => b - a > .03);
      for (const [a, b] of S) for (const d of (dbl || (o.cloison && o.trous.some(t => Math.abs(m - t.a0 + .025) < .002 || Math.abs(m - t.a1 - .025) < .002))) && m > o.a0 + .05 && m < o.a1 - .05 ? [-.5, .5] : [0]) { const c = Math.max(o.a0 + larg / 2, Math.min(o.a1 - larg / 2, m + d * (larg + .003))); mont.push([c - larg / 2, a, c + larg / 2, b]); }
    }
    const rails = []; const tr = o.trous.map(t => [t.a0, t.z0, t.a1, t.z1]);
    for (const m of morceaux([o.a0, o.z0, o.a1, o.z0 + .03], [[o.a0, o.z0, o.a1, o.z1]], tr)) rails.push(...m.cel); rails.push([o.a0, o.z1 - .03, o.a1, o.z1]);
    for (const t of o.trous) { if (t.z1 < o.z1 - .1) rails.push([t.a0, t.z1, t.a1, t.z1 + .03]); if (t.z0 > .1) rails.push([t.a0, t.z0 - .03, t.a1, t.z0]); }
    const lignes = []; // fourrures horizontales qui portent les appuis, contre le mur
    if ((o.sys === "fac" || o.sys === "hab") && o.id !== "KF") for (const z of o.z0 ? [2.8] : [1.3, 2.6, ...(o.sys === "fac" && o.pan.couches.includes("hab") ? [1.95] : [])]) for (const m of morceaux([o.a0, z - .0235, o.a1, z + .0235], [[o.a0, o.z0, o.a1, o.z1]], tr)) lignes.push([m.bb[0], z - .0235, m.bb[2], z + .0235]);
    const plein = morceaux([o.a0, o.z0, o.a1, o.z1], [[o.a0, o.z0, o.a1, o.z1]], tr).flatMap(m => m.cel);
    const G = ANGLES[o.id], etire = (i, j) => G ? morceaux([G[i], o.z0, G[j], o.z1], [[G[i], o.z0, G[j], o.z1]], tr).flatMap(m => m.cel) : plein;
    // Axe des gaines dans l'épaisseur
    const axe = o.sys === "fac" ? av + dir * .0095 : (os[0] + os[1]) / 2;
    Object.assign(o, { i0, i1, os, montants: M, axeF: axe });
    V.push({ o, os, lignes, fond: dir > 0 ? [o.c1 - .018, o.c1] : [o.c0, o.c0 + .018], mont: double ? [] : mont, rails: double ? [] : rails, la: double && o.id !== "KF" ? null : la, plein, pleinLa: etire(0, 1), pleinFilm: etire(2, 3), film: o.sys === "fac" ? av + dir * .0178 : null });
  }
  return V;
}
// Fourrures des plafonds : en travers des plaques, tous les 60 cm
export function fourrures() {
  return PLAFONDS.filter(c => !c.petit).map(c => {
    const x0 = Math.min(...c.r.map(r => r[0])), y0 = Math.min(...c.r.map(r => r[1])), x1 = Math.max(...c.r.map(r => r[2])), y1 = Math.max(...c.r.map(r => r[3])), parY = y1 - y0 > x1 - x0, B = [];
    for (let u = (parY ? y0 : x0) + .024; u < (parY ? y1 : x1) + .3; u += .6) { const m = Math.min(u, (parY ? y1 : x1) - .024), R = parY ? [x0, m - .0235, x1, m + .0235] : [m - .0235, y0, m + .0235, y1]; B.push(...morceaux(R.map(r3), c.r, c.sauf).flatMap(q => q.cel)); }
    return { c, B };
  });
}

// ---------- Gaines électriques
// Points et circuits : plan électrique. Trajets, hauteurs et colonne montante : proposition de tracé.
const HP = .3, HPT = 1.15, PLEN = 2.972, GTL = { y: 3.77, x0: .2, x1: .6, z: 2.78, pied: 2.52 }; // haut du cornet et pied des gaines, dans la goulotte
const HAUT = p => p.nom.startsWith("Prises du plan") ? HPT : p.nom.startsWith("Volet") ? 2.75 : p.nom.includes("escalier") ? 2.3 : p.nom === "Sèche-linge" ? 1.2 : p.nom.startsWith("Éclairage sous") ? 1.45 : p.nom.startsWith("Pompe à chaleur, unité int") ? 1.2 : p.nom.startsWith("Télécommande") ? 1.3 : HP;
const FORCE = { "Lave-linge": ["KF", 4.0], "Sèche-linge": ["KF", 4.3], "Nourrice et adoucisseur": ["KH", 4.97], "Éclairage sous meubles hauts": ["CB", 9.1], "Volet roulant du séjour, côté rue": ["FS", 1.19] };
FORCE["Éclairage de l'escalier (RDC)"] = ["EG", 6.01]; // pas de plafond au-dessus de l'escalier
const ILOT = p => p.piece === "Cuisine" && /îlot|Plaque de/.test(p.nom);
const DEHORS = { "Éclairage de la façade (rue)": ["FE", 3.95, -.42, 2.5], "Éclairage côté jardin": ["CC", 1.04, 12, 2.5], "Prise extérieure, côté jardin": ["CD", 3.5, 12, .5], "Borne de recharge": [null, 4.11, 5.75, 1.2], "Pompe à chaleur, unité extérieure": [null, 7.52, 5.75, .5] };
const pris = {}; // places déjà occupées dans chaque paroi
function place(cle, a, o) {
  const P = pris[cle] ||= [], gene = u => P.some(q => Math.abs(q - u) < .028) || (o && (o.montants.some(m => Math.abs(m - u) < (o.sys === "c72" || o.sys === "mit" || o.id === "c3" ? .055 : .04)) || u < o.a0 + .04 || u > o.a1 - .04));
  for (let d = 0; d < .8; d += .01) for (const s of [1, -1]) if (!gene(a + s * d)) { P.push(a + s * d); return r3(a + s * d); }
  return a;
}
const LARGE = { "1": 16, "2": 20, "6": 25 };
function gaine(p) {
  if (p.t === "net") return /fibre/i.test(p.nom) ? [25, "Fibre LC multimode, gaine ICTA Ø 25 dédiée", "net"] : /TV et DAB/.test(p.nom) ? [20, "Coaxial 17 VATC, gaine ICTA Ø 20", "net"] : [20, `${p.nb ? p.nb + " câbles" : "Câble"} grade 3 TV, gaine ICTA Ø 20${p.nb ? ", une par prise" : ""}`, "net"];
  if (p.c === "DJVE") return [32, "Ligne 10 mm², gaine à dimensionner", "cou"];
  if (p.c === "PAC1") return [25, "Câble U-1000 R2V 3G2,5, sans gaine préfilée", "cou"]; if (p.c === "PEXT") return [20, "Câble U-1000 R2V 3G2,5, sans gaine préfilée", "cou"]; if (p.c === "EEXT") return [16, "Câble U-1000 R2V 3G1,5, sans gaine préfilée", "cou"];
  const s = p.sec[0]; return [LARGE[s], s === "6" ? "Fils 6 mm², gaine ICTA Ø 25" : `Gaine ICTA préfilée 3G${s === "2" ? "2,5 (Ø 20)" : "1,5 (Ø 16)"}`, "cou"];
}
export function fourreaux() {
  const L = [], parCle = {};
  for (const p of POINTS) { // une gaine par départ : mêmes circuit et télérupteur, chaînés
    const k = p.t === "net" || DEHORS[p.nom] || p.nom.startsWith("Éclairage sous") || p.nom.startsWith("Suspension") ? "u" + L.length : [p.c, p.tl || "", p.t === "lum", ILOT(p), p.n].join("|");
    let f = parCle[k]; if (!f) { f = parCle[k] = { pts: [], n: p.n }; L.push(f); } f.pts.push(p);
  }
  for (const f of L) { const p = f.pts[0]; [f.d, f.cable, f.fam] = gaine(p); f.rep = p.lab ? p.lab + (p.tl ? " · " + p.tl : "") : p.c; f.nom = f.pts.length > 1 ? (p.t === "lum" ? `Éclairage ${p.tl === "TL4" ? "entrée et dégagement" : p.tl === "TL11" ? "cuisine 1 et 3" : p.tl === "TL16" ? "du palier" : "chambre, dressing et bureau"}` : ILOT(p) ? "Prises de l'îlot" : p.c === "P2" ? "Prises entrée, WC et cellier" : p.c === "P3" ? "Prises du plan de travail" : p.c === "P4" ? "Hotte et réfrigérateur" : p.c === "P7" ? "Prises palier et salle d'eau" : p.nom.replace(/^Prise /, "Prises ")) : p.nom; }
  const sup = (nom, rep, d, cable, fam, n, x, y, o = {}) => L.push({ nom, rep, d, cable, fam, n, pts: [{ n, x, y, nom, piece: o.piece || "Combles", t: "sup" }], ...o });
  sup("VMC, caisson des combles", "VMC", 16, "Gaine ICTA préfilée 3G1,5 (Ø 16)", "cou", 1, 3.35, 4.3, { mont: 1 });
  sup("Départ vers les combles", "TD-C", 25, "6 mm², gaine ICTA Ø 25", "cou", 1, 3.45, 4.3, { mont: 1 });
  sup("Coaxial de l'antenne du toit", "Antenne", 20, "Coaxial, gaine ICTA Ø 20", "net", 1, 3.55, 4.3, { mont: 1 });
  sup("Photovoltaïque, en attente", "PV", 40, "Gaine ICTA Ø 40 vide, avec tire-fil", "att", 1, 3.65, 4.3, { mont: 1 });
  sup("Alimentation du chalet, en attente", "Chalet", 40, "Gaine ICTA Ø 40 vide, avec tire-fil", "att", 0, 0, 0, { dehors: ["CD", 3.75, 12, .5], piece: "Extérieur" });
  sup("Réseau du chalet, en attente", "Chalet", 25, "Gaine ICTA Ø 25 vide, avec tire-fil", "att", 0, 0, 0, { dehors: ["CD", 4.05, 12, .5], piece: "Extérieur" });
  sup("Télécommande de la VMC", "VMC", 20, "Câble blindé 4 conducteurs, gaine ICTA Ø 20, du cellier aux combles", "net", 0, 7.76, 3.61, { piece: "Cellier" });

  // Couloirs du plafond de l'entrée, rangés pour limiter les croisements
  const cibl = f => f.dehors ? PAN[f.dehors[0]].at : f.n ? 0 : f.pts[0].y, cx = f => f.n ? 2.3 : f.pts[0].x || 11.6;
  const nord = L.filter(f => f.n || (cibl(f) < 3.6 && cx(f) < 8)).sort((a, b) => cx(a) - cx(b)), sud = L.filter(f => !nord.includes(f)).sort((a, b) => cx(b) - cx(a)), T = [...nord, ...sud];
  const montee = L.filter(f => f.n); let iM = 0;
  T.forEach((f, i) => { f.i = i; f.voie = r3(3.85 + .62 * i / (T.length - 1)); f.zp = f.d > 30 ? PLEN : PLEN + (i % 2 ? .011 : -.011); });
  // Dans la goulotte : courant fort au milieu, courants faibles à droite, sur 3 rangs
  const couloir = (F, a, b, A, B) => F.forEach((f, i) => { const k = (i * 7) % F.length / Math.max(1, F.length - 1); f.xg = r3(A + (B - A) * k); f.pied = [r3(a + (b - a) * k), r3(3.735 + .017 * (i % 3)), GTL.pied]; if (f.d >= 40) f.xg = f.pied[0]; });
  const fort = T.filter(f => f.fam === "cou" || f.rep === "PV" || (f.rep === "Chalet" && f.d === 40)), faible = T.filter(f => !fort.includes(f)); couloir(fort, .296, .458, GTL.x0 + .03, .5); couloir(faible, .487, .555, .515, GTL.x1);
  for (const f of T) {
    const S = f.segs = []; let cur; // segment : { n, loc, a: [x, y, z], b: [x, y, z] }
    const va = (q, loc, n = cur.n) => { if (Math.hypot(...q.map((v, i) => v - cur.p[i])) > .004) S.push({ n, loc, a: cur.p, b: q, de: cur.de }); else if (cur.de) { cur = { n, p: q, de: cur.de }; return; } cur = { n, p: q }; };
    cur = { n: 0, p: f.pied }; va([f.pied[0], f.pied[1], GTL.z], "gtl"); va([f.pied[0], f.pied[1], f.zp], "plaf"); va([f.xg, f.pied[1], f.zp], "plaf"); va([f.xg, f.voie, f.zp], "plaf");
    let z = f.zp, direct = true;
    if (f.n) { // colonne montante dans la cloison chambre / salle d'eau
      const o = OUV.HA, xm = place("e1", 1.75 + 1.05 * iM++ / montee.length, o); va([xm, f.voie, z], "plaf"); va([xm, o.axeF, z], "plaf"); va([xm, o.axeF, 3.02], "plaf"); cur = { n: 1, p: [xm, o.axeF, -.28] }; va([xm, o.axeF, z], "e1"); f.colonne = 1;
      f.voie2 = r3(2.35 + (iM % 12) * .045);
    }
    const reste = [...f.pts]; let prec = null, murP = null, aP = null, zP = null; f.dessert = [];
    const plafond = (x, y) => { // parcours à plat, d'équerre
      if (direct && !f.n) { const passe = cur.p[1]; va([x, passe, z], "plaf"); va([x, y, z], "plaf"); }
      else if (direct && f.n) { const v = y < 3.03 ? f.voie2 : f.voie; va([cur.p[0], v, z], "plaf"); va([x, v, z], "plaf"); va([x, y, z], "plaf"); }
      else if (cur.p[0] < 8.2 !== x < 8.2) { va([cur.p[0], f.voie, z], "plaf"); va([x, f.voie, z], "plaf"); va([x, y, z], "plaf"); }
      else { const m = cur.p[1] + ((f.i % 7) - 3) * .022 * (Math.abs(y - cur.p[1]) > .2 ? 0 : 0); va([x, m, z], "plaf"); va([x, y, z], "plaf"); }
      direct = false;
    };
    while (reste.length) {
      reste.sort((a, b) => Math.hypot(a.x - cur.p[0], a.y - cur.p[1]) - Math.hypot(b.x - cur.p[0], b.y - cur.p[1]) + 20 * (a.n !== b.n ? a.n - b.n : 0)); const p = reste.shift();
      const de = f.dehors || DEHORS[p.nom]; if (f.dessert.length && S.length) S.at(-1).fin = 1; f.dessert.push(p);
      if (p.t === "lum" && !de && !FORCE[p.nom] || p.nom === "Hotte") { remonte(); plafond(p.x, p.y); const zc = PLAFONDS.find(c => c.niv === p.n && !c.petit && c.r.some(r => p.x > r[0] && p.x < r[2] && p.y > r[1] && p.y < r[3]))?.z || 2.92; va([p.x, p.y, zc + .03], "plaf"); p.pos = [p.x, p.y, zc - .005]; p.plaf = 1; cur = { n: p.n, p: [p.x, p.y, z], de: [p.x, p.y, zc + .03] }; murP = null; continue; }
      if (f.mont) { p.y = f.voie; plafond(p.x, p.y); va([p.x, p.y, 3.35], "plaf"); continue; }
      if (ILOT(p)) { // descente dans le mur côté maison, puis au sol jusqu'à l'îlot
        if (!murP) { const o = OUV.CE, a = place("CE", 3.9, o); plafond(o.axeF, a); va([o.axeF, a, .02], "CE"); va([p.x, a, .02], "sol"); } else va([p.x, cur.p[1], .02], "sol");
        va([p.x, p.y, .02], "sol"); va([p.x, p.y, .4], "sol"); p.pos = [p.x, p.y, .4]; cur = { n: 0, p: [p.x, p.y, .02], de: [p.x, p.y, .4] }; murP = { ilot: 1 }; p.sol = 1; continue;
      }
      if (de && de[0] === null) { const a = de[1]; remonte(); plafond(a, 5.24); va([a, 5.24, de[3]], "mac"); va([a, de[2], de[3]], "mac"); p.pos = cur.p; p.mac = 1; continue; }
      let w, a, zf = HAUT(p);
      if (de) { w = PAN[de[0]]; a = de[1]; zf = de[3]; } else if (FORCE[p.nom]) { w = PAN[FORCE[p.nom][0]]; a = FORCE[p.nom][1]; }
      else {
        let b = .33; for (const q of PANS) if (q.niv === p.n && q.z1 > 1.5 && !q.z0 && !q.sys.startsWith("Coffre de la VMC")) { const u = q.axe === "x" ? p.x : p.y, v = ((q.axe === "x" ? p.y : p.x) - q.at) * q.n; if (u > q.a0 - .02 && u < q.a1 + .02 && v > -.06 && v < b && !q.trous.some(t => u > t.a0 && u < t.a1 && t.z0 < zf && t.z1 > zf)) { b = v; w = q; } }
        if (w?.id === "DI" || w?.id === "DG") w = null; a = w ? (w.axe === "x" ? p.x : p.y) : p.x;
        if (/TV|LC du meuble|RJ45 du séjour/.test(p.nom) && p.n === 0) w = PAN.TV;
      }
      if (!w) { remonte(); const a = place("mac" + p.n, p.x, null); plafond(a, 5.25); va([a, 5.25, zf], "mac"); p.pos = [a, 5.25, zf]; p.mac = 1; murP = { mac: 1 }; aP = a; zP = zf; continue; }
      const o = OUV[w.id], P = (u, v) => w.axe === "x" ? [u, o.axeF, v] : [o.axeF, u, v], bloque = (u0, u1, v) => o.trous.some(t => Math.min(u0, u1) < t.a1 && Math.max(u0, u1) > t.a0 && t.z0 < v && t.z1 > v);
      p.pan = w.id;
      if (murP === o && !bloque(aP, a, zf) && Math.abs(zP - zf) < .02) { const a2 = place(o.id + "h", a, o); va(P(a2, zf), o.id); a = a2; } // le long du mur, à travers les montants
      else {
        remonte(); let d = a; for (const t of o.trous) if (d > t.a0 - .05 && d < t.a1 + .05 && t.z1 > zf) { const g = t.a0 - .12, h = t.a1 + .12; d = g < o.a0 + .05 ? h : h > o.a1 - .05 ? g : Math.abs(d - g) < Math.abs(d - h) ? g : h; }
        const droit = d === a; d = place(o.id, d, o); if (droit) a = d; else a = place(o.id + "h", a, o);
        const q = P(d, z); plafond(q[0], q[1]); va(P(d, zf), o.id); va(P(a, zf), o.id);
      }
      murP = o; aP = a; zP = zf; p.a = a; p.z = zf;
      const nu = w.at, s = w.axe === "x" ? [a, nu, zf] : [nu, a, zf]; p.pos = s; p.nrm = w.axe === "x" ? [0, w.n] : [w.n, 0];
      if (de) { va([de[2], a, zf], "mac"); p.pos = cur.p; p.nrm = null; }
    }
    if (f.nom === "Télécommande de la VMC") f.note = "Ce câble part du cellier vers le caisson des combles, et non de la GTL. Seule sa descente dans le cellier est tracée.";
    function remonte() { if (murP && !murP.ilot && !murP.mac) { const o = murP, a = place(o.id, aP, o), P = v => o.axe === "x" ? [a, o.axeF, v] : [o.axeF, a, v]; va(P(zP), o.id); va(P(z), o.id); } else if (murP?.mac) { const a = place("mac" + cur.n, aP, null); va([a, 5.25, zP], "mac"); va([a, 5.25, z], "mac"); } murP = null; }
    f.long = S.reduce((s, q) => s + Math.hypot(...q.a.map((v, i) => v - q.b[i])), 0) + (f.colonne ? .3 : 0);
  }
  const tc = T.find(f => f.nom === "Télécommande de la VMC"); tc.segs = tc.segs.filter(s => s.loc === "c5"); tc.long = null; delete tc.pied;
  // Gaines de la batterie et arrivée de la fibre : par le bas de la GTL et par la façade
  const ajt = (nom, rep, d, cable, fam, pts, loc, piece, note) => T.push({ nom, rep, d, cable, fam, n: 0, note, pts: [], dessert: [{ nom, piece, n: 0 }], segs: pts.slice(1).map((b, i) => ({ n: 0, loc: loc[i] || "sol", a: pts[i], b })), long: pts.slice(1).reduce((s, b, i) => s + Math.hypot(...b.map((v, j) => v - pts[i][j])), 0) });
  ajt("Batterie en cave, puissance, en attente", "Batterie", 50, "Gaine ICTA Ø 50 vide, avec tire-fil", "att", [[.43, 3.75, .4], [.43, 3.75, .03], [.43, 4.2, .03], [5.4, 4.2, .03]], ["gtl"], "WC");
  ajt("Batterie en cave, communication, en attente", "Batterie", 25, "Gaine ICTA Ø 25 vide, avec tire-fil", "att", [[.52, 3.75, .4], [.52, 3.75, .02], [.52, 4.3, .02], [5.4, 4.3, .02]], ["gtl"], "WC");
  ajt("Arrivée de la fibre opérateur", "Fibre", 25, "Gaine ICTA Ø 25 avec tire-fil", "att", [[.5, 3.75, .612], [.1415, 3.75, .612], [-.42, 3.75, .612]], ["gtl", "mac"], "Entrée", "Point d'entrée en façade à fixer avec l'opérateur.");
  T.push(...gainesAir(PLAFONDS, s => [s])); T.forEach(f => { courber(f); f.segs = f.segs.flatMap(parZone); f.arcs = f.arcs.map(zoneDe); }); T.forEach((f, i) => { f.id = i; }); return T;
}
// Partage les parcours du plafond entre les pièces : chaque plafond s'ouvre séparément
function zoneDe(s) { // petit morceau de courbe : plafond au-dessus duquel il passe
  if (s.loc !== "plaf") return s;
  const x = (s.a[0] + s.b[0]) / 2, y = (s.a[1] + s.b[1]) / 2; return { ...s, loc: PLAFONDS.find(c => c.niv === s.n && !c.petit && c.r.some(r => x > r[0] - .001 && x < r[2] + .001 && y > r[1] - .001 && y < r[3] + .001))?.id || "plaf" };
}
function parZone(s) {
  if (s.loc !== "plaf") return [s];
  const Z = PLAFONDS.filter(c => c.niv === s.n && !c.petit), ou = (x, y) => Z.find(c => c.r.some(r => x > r[0] - .001 && x < r[2] + .001 && y > r[1] - .001 && y < r[3] + .001)), k = [0, 1].find(i => Math.abs(s.a[i] - s.b[i]) > .002);
  if (k === undefined) return [{ ...s, loc: ou(s.a[0], s.a[1])?.id || "plaf" }];
  const lo = Math.min(s.a[k], s.b[k]), hi = Math.max(s.a[k], s.b[k]), C = [lo, hi]; for (const c of Z) for (const r of c.r) for (const v of [r[k], r[k + 2]]) if (v > lo + .002 && v < hi - .002) C.push(v);
  C.sort((a, b) => a - b); const o = [];
  for (let i = 0; i < C.length - 1; i++) { if (C[i + 1] - C[i] < .001) continue; const a = [...s.a], b = [...s.a]; a[k] = C[i]; b[k] = C[i + 1]; const loc = ou((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)?.id || "plaf", d = o[o.length - 1]; if (d && d.loc === loc) d.b = b; else o.push({ n: s.n, loc, a, b }); }
  return o;
}
// Nombre de barres de 3,00 m, ouvrage par ouvrage
export function ossature(V) {
  const L = [], aj = (id, nom, niv, profil, T) => { let e = 0, m = 0; for (let t of T) { while (t > 2.9) { e++; t -= Math.min(t, 3); } if (t > .02) m += t; } L.push({ id, nom, niv, profil, entieres: e, metres: r3(m), T }); };
  for (const v of V) { const o = v.o, pf = { mit: "M70", fac: "F530", hab: "F530", vmc: "F530" }[o.sys] || "M48"; const T = [...v.mont.map(m => m[3] - m[1]), ...v.lignes.map(l => l[2] - l[0])]; if (T.length) aj(o.pans.join(" + "), o.pan.nom, o.niv, pf, T); }
  for (const { c, B } of fourrures()) aj(c.id, c.nom + ", " + c.piece.toLowerCase(), c.niv, "F530", B.map(b => Math.max(b[2] - b[0], b[3] - b[1])));
  return L;
}
