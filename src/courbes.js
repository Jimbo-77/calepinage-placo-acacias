// Courbes des gaines : le trajet d'équerre de derriere.js devient un trajet arrondi. Unités : mètres.
// Rayon minimal des gaines ICTA : fiche Legrand F00442FR. Le tracé vise environ 8 fois le diamètre quand la place le permet.
export const R_MIN = { 16: .048, 20: .06, 25: .075, 32: .096, 40: .16, 50: .2 };
const moins = (a, b) => a.map((v, i) => v - b[i]), plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), pt = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), nor = a => Math.hypot(...a);
const lisse = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const MONDE = (s, p) => [p[0], p[1], p[2] + 3.3 * s.n];

export function courber(f) {
  const air = f.fam === "air", D = f.d / 1000, vise = air ? D : Math.min(.28, 8 * D), chaines = [[]]; let prec = null;
  for (const s of f.segs) { // un bout de trajet entre deux boîtes
    const a = MONDE(s, s.a), b = MONDE(s, s.b); if (prec && (s.de || prec.fin || nor(moins(a, prec.b)) > .02)) chaines.push([]);
    if (s.de) chaines.at(-1).push({ a: MONDE(s, s.de), b: a, s });
    chaines.at(-1).push({ a, b, s }); prec = { b, fin: s.fin };
  }
  const out = []; let rmin = 9; for (const c of chaines) if (c.length) { const r = chaine(c, { air, vise, D }, out); if (r < rmin) rmin = r; }
  f.arcs = out; f.rayon = rmin < 9 ? rmin : null;
}

function chaine(c, { air, vise, D }, out) {
  // Tronçons : les morceaux alignés sont réunis, en gardant la paroi traversée par chacun
  let T = []; for (const q of c) { const v = moins(q.b, q.a), l = nor(v); if (l < .002) continue; const u = v.map(x => x / l), p = T.at(-1); if (p && pt(p.u, u) > .9995) { p.parts.push({ de: p.l, s: q.s }); p.l += l; } else T.push({ a: q.a, u, l, parts: [{ de: 0, s: q.s }], dec: [] }); }
  if (!T.length) return 9;
  // Aller et retour inutile : le tronçon revient sur ses pas juste après un petit détour
  for (let i = 1; i < T.length - 1; i++) { const p = T[i - 1], t = T[i], n = T[i + 1]; if (!air && p.l < .7 && t.l < .3 && n.l > p.l + .2 && pt(p.u, n.u) < -.99) { t.a = p.a; n.a = plus(t.a, t.u, t.l); n.parts = n.parts.map(q => ({ de: Math.max(0, q.de - p.l), s: q.s })); n.l -= p.l; T.splice(i - 1, 1); i = 0; } }
  // Un petit décalage entre deux tronçons ne fait pas deux coudes : il est pris en biais, sur la longueur du voisin
  if (!air) for (; ;) {
    let k = -1, kv = 9; const desc = q => q && q.l < .26 && Math.abs(q.u[2]) > .9 && q.parts[0].s.loc === "plaf"; T.forEach((t, i) => { const bout = i === 0 || i === T.length - 1, vert = Math.abs(t.u[2]) > .9 && t.parts[0].s.loc === "plaf", pres = !bout && T.length > 3 && ((i === 1 && desc(T[0])) || (i === T.length - 2 && desc(T.at(-1)))), lim = bout ? (vert ? .26 : Math.max(.6 * vise, 1.2 * (R_MIN[Math.round(D * 1000)] || 0))) : pres ? .5 : vise * 1.1, cle = t.l - (pres ? 1 : 0); if (T.length > 1 && !t.dec.length && !t.fixe && t.l < lim && cle < kv) { k = i; kv = cle; } });
    if (k < 0) break; const t = T[k], p = T[k - 1], n = T[k + 1];
    if (p && n && pt(p.u, n.u) < -.5) { t.fixe = 1; continue; } // demi-tour
    const versP = p && (!n || p.l >= n.l);
    if (versP) { p.dec.push({ v: t.u, h: t.l, fin: 1 }); } else n.dec.unshift({ v: t.u, h: t.l, fin: 0 });
    if (!versP) n.a = t.a; // le voisin part du début du petit tronçon
    T.splice(k, 1);
    if (p && n && pt(p.u, n.u) > .9995) { const d = versP ? p.l : p.l; n.parts.forEach(q => p.parts.push({ de: q.de + d, s: q.s })); p.dec.forEach(e => { if (e.fin === 1) e.pos = p.l; }); n.dec.forEach(e => { if (e.fin === 0) e.pos = p.l; else if (e.pos != null) e.pos += p.l; }); p.dec.push(...n.dec); p.l += n.l; T.splice(k, 1); }
  }
  // Coudes : longueur prise sur chaque tronçon
  const N = T.length, co = []; for (let i = 0; i < N - 1; i++) {
    const A = T[i], B = T[i + 1], th = Math.acos(Math.max(-1, Math.min(1, pt(A.u, B.u)))), loc = [A, B].map(q => Math.abs(q.u[2]) > .9 ? q.parts.at(q === A ? -1 : 0).s.loc : null).find(Boolean); let R = vise;
    if (air) { if ([A, B].some(q => q.parts.some(x => x.s.loc === "combles"))) R = 1.5 * D; } else if (loc && loc !== "plaf" && loc !== "gtl" && loc !== "sol") R = Math.min(R, D >= .04 ? .2 : .138); // entre un mur et le faux plafond, la hauteur manque
    co.push({ th, t: R * Math.tan(th / 2) });
  }
  T.forEach((t, i) => { const g = co[i - 1], d = co[i], s = (g?.t || 0) + (d?.t || 0); if (s > t.l * .98) { const k = t.l * .98 / s; if (g) g.t *= k; if (d) d.t *= k; } });
  // Points
  const P = [], pose = (q, s) => P.push({ q, s }), partie = (t, x) => { let r = t.parts[0].s; for (const p of t.parts) if (x >= p.de - 1e-6) r = p.s; return r; };
  T.forEach((t, i) => {
    const t0 = co[i - 1]?.t || 0, t1 = co[i]?.t || 0, x0 = t0, x1 = t.l - t1, libre = x1 - x0;
    for (const e of t.dec) { const L = Math.min(libre / t.dec.length, Math.max(.22, 1.15 * Math.sqrt(6 * e.h * vise))), m = e.pos; e.L = Math.max(.02, L); e.x = m != null ? Math.max(x0, Math.min(x1 - e.L, m - e.L / 2)) : e.fin ? x1 - e.L : x0; }
    const plat = !air && Math.abs(t.u[2]) < .1 && t.parts.every(p => p.s.loc === "plaf") && libre > 1, cote = [-t.u[1], t.u[0], 0].map(Math.abs);
    const en = x => { let q = plus(t.a, t.u, x); for (const e of t.dec) q = plus(q, e.v, e.h * lisse((x - e.x) / e.L)); if (plat) { const s = pt(q, t.u.map(Math.abs)), b = lisse((x - x0) / .5) * lisse((x1 - x) / .5) * (t.dec.length ? Math.min(...t.dec.map(e => x < e.x ? lisse((e.x - x) / .4) : x > e.x + e.L ? lisse((x - e.x - e.L) / .4) : 0)) : 1); q = plus(q, cote, b * (.011 * Math.sin(s * 2.3 + .6) + .006 * Math.sin(s * 5.1))); } return q; };
    const X = new Set([x0, x1, ...t.parts.map(p => p.de).filter(v => v > x0 && v < x1)]); if (t.parts.some(p => p.s.loc === "plaf")) for (let x = x0; x < x1; x += .09) X.add(x); for (const e of t.dec) for (let k = 0; k <= 12; k++) X.add(e.x + e.L * k / 12);
    for (const x of [...X].filter(v => v >= x0 - 1e-9 && v <= x1 + 1e-9).sort((a, b) => a - b)) if (!P.length || nor(moins(en(x), P.at(-1).q)) > .0015) pose(en(x), partie(t, x + 1e-4));
    const B = T[i + 1]; if (B) { // arc de cercle
      const d = co[i], R = d.t / Math.tan(d.th / 2), p0 = en(x1), w = plus(B.u, A(t.u, pt(B.u, t.u)), -1), lw = nor(w), v = w.map(z => z / lw), nb = Math.max(4, Math.round(d.th / Math.PI * 18));
      for (let k = 1; k < nb; k++) { const a = d.th * k / nb, q = plus(plus(p0, t.u, R * Math.sin(a)), v, R * (1 - Math.cos(a))); pose(q, k / nb < .5 ? partie(t, t.l) : partie(B, 0)); }
    }
  });
  // Rayon le plus petit, mesuré sur les points
  let r = 9; for (let i = 1; i < P.length - 1; i++) { const a = nor(moins(P[i].q, P[i - 1].q)), b = nor(moins(P[i + 1].q, P[i].q)), k = nor(moins(P[i + 1].q, P[i - 1].q)), s = (a + b + k) / 2, S = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - k))); if (S > 1e-9) r = Math.min(r, a * b * k / 4 / S); }
  for (let i = 1; i < P.length; i++) { const s = P[i - 1].s, z = 3.3 * s.n, a = P[i - 1].q, b = P[i].q; out.push({ n: s.n, loc: s.loc, a: [a[0], a[1], a[2] - z], b: [b[0], b[1], b[2] - z] }); }
  return r;
}
const A = (v, k) => v.map(x => x * k);
