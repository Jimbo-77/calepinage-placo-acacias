import { PANS, PLAFONDS, PLAQUE, TYPES, TABLEAU } from "./donnees.js";
const E = 1e-6, r3 = v => Math.round(v * 1000) / 1000;

// Découpe un rectangle [a0,b0,a1,b1] selon une zone (inclus) moins des trous : renvoie des morceaux d'un seul tenant.
export function morceaux(R, inclus, trous) {
  const us = new Set([R[0], R[2]]), vs = new Set([R[1], R[3]]);
  for (const q of [...inclus, ...trous]) {
    for (const u of [q[0], q[2]]) if (u > R[0] + E && u < R[2] - E) us.add(r3(u));
    for (const v of [q[1], q[3]]) if (v > R[1] + E && v < R[3] - E) vs.add(r3(v));
  }
  const U = [...us].sort((a, b) => a - b), V = [...vs].sort((a, b) => a - b), dans = (q, u, v) => u > q[0] && u < q[2] && v > q[1] && v < q[3];
  const ok = U.slice(1).map((_, i) => V.slice(1).map((_, j) => { const u = (U[i] + U[i + 1]) / 2, v = (V[j] + V[j + 1]) / 2; return inclus.some(q => dans(q, u, v)) && !trous.some(q => dans(q, u, v)); }));
  const out = [];
  for (let i = 0; i < ok.length; i++) for (let j = 0; j < ok[i].length; j++) if (ok[i][j]) {
    const pile = [[i, j]], cel = []; ok[i][j] = false;
    while (pile.length) { const [p, q] = pile.pop(); cel.push([p, q]); for (const [x, y] of [[p + 1, q], [p - 1, q], [p, q + 1], [p, q - 1]]) if (ok[x]?.[y]) { ok[x][y] = false; pile.push([x, y]); } }
    const S = new Set(cel.map(c => c.join())), bords = [];
    for (const [p, q] of cel) {
      if (!S.has(`${p - 1},${q}`)) bords.push([U[p], V[q], U[p], V[q + 1]]); if (!S.has(`${p + 1},${q}`)) bords.push([U[p + 1], V[q], U[p + 1], V[q + 1]]);
      if (!S.has(`${p},${q - 1}`)) bords.push([U[p], V[q], U[p + 1], V[q]]); if (!S.has(`${p},${q + 1}`)) bords.push([U[p], V[q + 1], U[p + 1], V[q + 1]]);
    }
    const c = cel.map(([p, q]) => [U[p], V[q], U[p + 1], V[q + 1]]);
    const bb = [Math.min(...c.map(k => k[0])), Math.min(...c.map(k => k[1])), Math.max(...c.map(k => k[2])), Math.max(...c.map(k => k[3]))];
    out.push({ cel: c, bords, bb, l: r3(bb[2] - bb[0]), h: r3(bb[3] - bb[1]), aire: c.reduce((s, k) => s + (k[2] - k[0]) * (k[3] - k[1]), 0) });
  }
  return out;
}
// Position des joints verticaux : évite les jambages, les languettes et les joints de l'autre couche ou de l'autre face.
function joints(a0, a1, trous, eviter, pas) {
  const L = a1 - a0; if (L <= PLAQUE.l + E) return [];
  let best;
  for (let p = .2; p <= PLAQUE.l + E; p += .05) {
    const j = []; for (let a = a0 + p; a < a1 - E; a += PLAQUE.l) j.push(r3(a));
    const fin = a1 - j[j.length - 1]; let c = j.length * 1.5;
    if (p < .3) c += 4; if (fin < .3) c += 6; c += (PLAQUE.l - p) * .3;
    for (const a of j) {
      for (const t of trous) for (const b of [t.a0, t.a1]) if (b > a0 + E && b < a1 - E && Math.abs(a - b) < .2 - E) c += 20;
      for (const e of eviter) { const d = Math.abs(a - e.a); if (d < e.d) c += e.p; const m = d / pas; if (Math.abs(m - Math.round(m)) * pas > .03) c += 4; }
    }
    if (!best || c < best.c - E) best = { c, j };
  }
  return best.j;
}
export function calepiner() {
  const pieces = [], groupes = {};
  const ajouter = (m, base) => pieces.push({ ...m, ...base });
  for (const w of PANS) {
    const trous = w.trous.map(t => [t.a0, t.z0, t.a1, t.z1]), zone = [[w.a0, w.z0, w.a1, w.z1]];
    const g = w.g ? (groupes[w.g] ||= []) : []; let prec = [];
    w.couches.forEach((type, k) => {
      const ev = [...prec.map(a => ({ a, d: .4, p: 9 })), ...g.map(a => ({ a, d: .2, p: 3 }))];
      const j = w.forcer?.[k] || joints(w.a0, w.a1, w.trous, ev, w.couches[0] === "pho" ? .6 : .4); prec = j;
      const B = [w.a0, ...j, w.a1]; let n = 0;
      // Au-dessus de 3,00 m, une plaque ne couvre plus la hauteur : raccord horizontal en haut
      const Zs = [w.z0]; for (let z = w.z0 + PLAQUE.h; z < w.z1 - E; z += PLAQUE.h) Zs.push(z); Zs.push(w.z1);
      for (let i = 0; i < B.length - 1; i++) for (let q = 0; q < Zs.length - 1; q++)
        for (const m of morceaux([B[i], Zs[q], B[i + 1], Zs[q + 1]], zone, trous))
          ajouter(m, { pan: w.id, type, couche: k, nbc: w.couches.length, num: `${w.id}${w.couches.length > 1 ? (k ? "b" : "a") : ""}-${++n}` });
      if (k === w.couches.length - 1) g.push(...j);
    });
    if (w.fac) w.trous.filter(t => t.fen || t.a0 > w.a0 || t.a1 < w.a1).forEach((t, i) => { // tableaux
      const ty = w.couches[w.couches.length - 1] === "hab" ? "std" : w.couches[w.couches.length - 1]; let n = 0;
      const t0 = { pan: w.id, type: ty, couche: w.couches.length - 1, nbc: w.couches.length, tab: 1 };
      const ajt = (sens, l) => pieces.push({ ...t0, sens, ouv: t, l: TABLEAU, h: r3(l), aire: TABLEAU * l, num: `${w.id}t${w.trous.length > 1 ? i + 1 : ""}-${++n}` });
      if (t.a0 > w.a0 + E) ajt("g", t.z1 - t.z0); if (t.a1 < w.a1 - E) ajt("d", t.z1 - t.z0); ajt("h", t.a1 - t.a0); if (t.z0 > 0) ajt("b", t.a1 - t.a0);
    });
  }
  for (const c of PLAFONDS) { // plaques en longueur, rangées décalées de 1,80 m pour que chaque joint tombe sur une fourrure (tous les 60 cm)
    const x0 = Math.min(...c.r.map(r => r[0])), y0 = Math.min(...c.r.map(r => r[1])), x1 = Math.max(...c.r.map(r => r[2])), y1 = Math.max(...c.r.map(r => r[3]));
    const parY = c.petit || (y1 - y0 > x1 - x0), [u0, u1, v0, v1] = parY ? [y0, y1, x0, x1] : [x0, x1, y0, y1]; let n = 0, rang = 0;
    for (let v = v0; v < v1 - E; v += PLAQUE.l, rang++) {
      const U = [u0]; if (u1 - u0 > PLAQUE.h + E) for (let u = u0 + (rang % 2 ? 1.8 : PLAQUE.h); u < u1 - E; u += PLAQUE.h) U.push(r3(u)); U.push(u1);
      for (let i = 0; i < U.length - 1; i++) {
        const R = parY ? [v, U[i], Math.min(v + PLAQUE.l, v1), U[i + 1]] : [U[i], v, U[i + 1], Math.min(v + PLAQUE.l, v1)];
        for (const m of morceaux(R.map(r3), c.r, c.sauf)) ajouter(m, { pan: c.id, type: c.type, couche: 0, nbc: 1, plaf: 1, parY, num: `${c.id}-${++n}` });
      }
    }
  }
  return { pieces, debit: debiter(pieces) };
}
// Débit : place chaque morceau (rectangle enveloppe) dans des plaques de 3,00 × 1,20 m, chutes réutilisées, sans rotation.
function debiter(pieces) {
  const res = {};
  for (const type of Object.keys(TYPES)) {
    const P = pieces.filter(p => p.type === type).map(p => { const d = p.plaf && !p.parY ? [p.h, p.l] : [p.l, p.h]; return { p, w: d[0], h: d[1] }; }).sort((a, b) => b.h - a.h || b.w - a.w);
    const F = []; let n = 0;
    for (const o of P) {
      let b = null;
      for (const f of F) if (o.w <= f.w + E && o.h <= f.h + E) { const s = Math.min(f.w - o.w, f.h - o.h); if (!b || s < b.s) b = { s, f }; }
      if (!b) { const f = { n: ++n, x: 0, y: 0, w: PLAQUE.l, h: PLAQUE.h }; F.push(f); b = { f }; }
      const f = b.f; F.splice(F.indexOf(f), 1); o.p.stock = f.n; o.p.pos = [f.x, f.y, o.w, o.h];
      const a = f.w - o.w, c = f.h - o.h, t = .005; // trait de coupe
      if (a * f.h >= c * f.w) F.push({ n: f.n, x: f.x + o.w + t, y: f.y, w: a - t, h: f.h }, { n: f.n, x: f.x, y: f.y + o.h + t, w: o.w, h: c - t });
      else F.push({ n: f.n, x: f.x, y: f.y + o.h + t, w: f.w, h: c - t }, { n: f.n, x: f.x + o.w + t, y: f.y, w: a - t, h: o.h });
    }
    const aire = P.reduce((s, o) => s + o.p.aire, 0);
    res[type] = { plaques: n, morceaux: P.length, aire, chute: n ? 1 - aire / (n * 3.6) : 0 };
  }
  return res;
}
