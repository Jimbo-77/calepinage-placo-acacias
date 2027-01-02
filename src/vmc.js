// VMC Aldes EasyHOME SensAIR : caisson fixé au pignon dans les combles, gaines d'air et bouches. Unités : mètres.
// z est compté depuis le sol de chaque niveau ; le plancher des combles est à 3,30 m au-dessus de celui de l'étage.
export const SOL_COMBLES = 3.3;
export const CAISSON = { x0: 3.944, x1: 4.456, y0: 5.03, y1: 5.24, z0: 3.9, z1: 4.412 }; // posé à la verticale, 51 × 51 × 21 cm
export const PLACARD = { x0: 3.77, x1: 4.62, y0: 4.67, y1: 5.27, z0: 3.3, z1: 5.5 }; // place réservée au futur placard technique
export const REJET = { x: 4.2, y: 5.135, z0: 4.412, z1: 5.9, d: .21 }; // Ø 160 isolé, vers la sortie de toit
const Y = 5.17, ZH = 2.875, ZE = 2.9; // axe dans le coffre, hauteur des gaines au plafond du rez-de-chaussée et de l'étage
const RIG = d => `Conduit rigide galvanisé Ø ${d}, gaine souple acoustique à la sortie du caisson`;
const DESC = [ // descente dans le coffre du palier, puis plafond du rez-de-chaussée
  { nom: "Extraction de la cuisine", piece: "Cuisine", d: 125, x: 4.2, y: 4.42, bx: 9.1 },
  { nom: "Extraction du cellier", piece: "Cellier", d: 80, x: 4.04, y: 4.29, bx: 7.25 },
  { nom: "Extraction du WC", piece: "WC", d: 80, x: 3.94, y: 4.17, bx: 5.6 },
];
const Z = (L, p) => L.find(c => c.niv === p.n && !c.petit && c.r.some(r => p.x > r[0] && p.x < r[2] && p.y > r[1] && p.y < r[3]));
export function gainesAir(PLAFONDS, parZone) {
  const fini = (o, pts) => {
    const p = { ...pts, t: "bouche", nom: o.nom, piece: o.piece, plaf: 1 }; p.pos = [p.x, p.y, Z(PLAFONDS, p).z - .005];
    o.segs.push({ n: p.n, loc: "plaf", a: [p.x, p.y, p.n ? ZE : ZH], b: [p.x, p.y, p.pos[2]] });
    const long = Math.round((o.segs.reduce((s, q) => s + Math.hypot(...q.a.map((v, i) => v - q.b[i])), 0) + (p.n ? 0 : .28)) * 10) / 10;
    return { rep: "VMC", fam: "air", n: p.n, pts: [p], dessert: [p], ...o, segs: o.segs.flatMap(parZone), long, cable: RIG(o.d) };
  };
  const L = DESC.map(({ x, y, bx, ...o }) => fini({ ...o, note: "Elle descend dans le coffre du palier, contre le pignon. Position exacte à valider avec l'architecte, à cause des solives et du bord de la trémie.", segs: [
    { n: 1, loc: "combles", a: [x, Y, CAISSON.z0], b: [x, Y, 3] }, { n: 1, loc: "VA", a: [x, Y, 3], b: [x, Y, -.28] },
    { n: 0, loc: "plaf", a: [x, Y, 3.02], b: [x, Y, ZH] }, { n: 0, loc: "plaf", a: [x, Y, ZH], b: [x, y, ZH] }, { n: 0, loc: "plaf", a: [x, y, ZH], b: [bx, y, ZH] },
  ] }, { n: 0, x: bx, y }));
  const sx = 3.68, sy = 5.15, by = 4.2;
  L.push(fini({ nom: "Extraction de la salle d'eau", piece: "Salle d'eau", d: 80, note: "C'est la gaine la plus courte : la gaine souple acoustique y est la plus utile.", segs: [
    { n: 1, loc: "combles", a: [CAISSON.x0 + .06, sy, CAISSON.z0], b: [sx, sy, 3.45] }, { n: 1, loc: "combles", a: [sx, sy, 3.45], b: [sx, sy, 3] },
    { n: 1, loc: "plaf", a: [sx, sy, 3], b: [sx, sy, ZE] }, { n: 1, loc: "plaf", a: [sx, sy, ZE], b: [sx, by, ZE] }, { n: 1, loc: "plaf", a: [sx, by, ZE], b: [2.25, by, ZE] },
  ] }, { n: 1, x: 2.25, y: by }));
  return L;
}
