// Géométrie des parois à plaquer. Unités : mètres.
// x : de la façade rue (0) vers le jardin. y : du mur mitoyen (0) vers le pignon. z : hauteur depuis le sol du niveau.
// Sources : plans Reynaud Brunet, indice C (rez-de-chaussée) et indice B (étage).
export const H = 3.0, H_EXT = 3.0, PLAQUE = { l: 1.2, h: 3.0, e: 0.0125 };
export const FAUX_PLAFOND = 2.92; // niveau supposé du faux plafond, sans gaine de VMC
export const BAS = { entree: 2.78, cuisine: 2.78, humide: 2.75, etage: 2.80 }; // plafonds abaissés pour les gaines de VMC
export const TYPES = {
  std: { nom: "BA13 standard", court: "BA", liste: 115 },
  hyd: { nom: "BA13 hydrofuge", court: "HY", liste: 18 },
  pho: { nom: "BA13 phonique", court: "PH", liste: 30 },
  hab: { nom: "Habito 13", court: "HA", liste: 9 },
};
const S = "std", Y = "hyd", P = "pho", A = "hab";
const porte = (a0, a1, h = 2.1) => ({ a0, a1, z0: 0, z1: h });
const fen = (a0, a1, z0, z1) => ({ a0, a1, z0, z1, fen: 1 });
// W(id, nom, pièce, niveau, axe, position du nu visible, début, fin, sens de la normale, couches [1re … visible], options)
const W = (id, nom, piece, niv, axe, at, a0, a1, n, couches, o = {}) =>
  ({ id, nom, piece, niv, axe, at, a0, a1, n, couches, trous: o.t || [], z0: o.z0 || 0, z1: o.z1 || (o.ext ? H_EXT : H), g: o.g, sys: o.s, fac: o.fac, hypo: o.hypo, forcer: o.j });

const TV = "Cloison 98/48, montants tous les 40 cm", C72 = "Cloison 72/48, montants doubles tous les 40 cm", GAL = "Cloison 98/48, châssis à galandage",
  MIT = "Contre-cloison M70 désolidarisée du mur", FAC = "Doublage Optima, laine 120 mm et film hygrovariable", HAB = "Habillage de 6 cm, laine 45 mm", COF = "Coffre de la VMC, deux plaques phoniques et laine autour des gaines";
const dS = porte(3.70, 4.53), dC = porte(6.97, 7.71), dW = porte(3.58, 4.31), dCh = porte(3.10, 3.93), dB = porte(6.98, 7.80), dSe = porte(4.05, 4.85);

// Façades : doublage posé avant les cloisons, sans interruption derrière elles ni derrière le caisson de la GTL.
export const PANS = [
  // ---------- Séjour
  W("MS", "Mur mitoyen", "Séjour", 0, "x", .105, .15, 7.94, 1, [P, P], { s: MIT }),
  W("FS", "Façade rue", "Séjour", 0, "y", .15, .105, 3.53, 1, [S], { s: FAC, fac: 1, t: [fen(1.02, 3.01, .85, 2.65)] }),
  W("TA", "Cloison TV, côté façade", "Séjour", 0, "x", 3.43, .15, 1.29, -1, [S, S], { s: TV, g: "tv" }),
  W("TB", "Niche TV, retour gauche", "Séjour", 0, "y", 1.29, 3.43, 3.69, 1, [S, S], { s: TV }),
  W("TV", "Niche TV, fond", "Séjour", 0, "x", 3.69, 1.29, 3.39, -1, [S, A], { s: TV + ", doublés derrière la TV", g: "tv", j: { 1: [1.74, 2.94] } }),
  W("TC", "Niche TV, retour droit", "Séjour", 0, "y", 3.39, 3.43, 3.69, -1, [S, S], { s: TV }),
  W("TD", "Cloison vers entrée, WC et cellier", "Séjour", 0, "x", 3.43, 3.39, 7.94, -1, [S, S], { s: TV, g: "tv", t: [dS, dC], j: { 0: [4.34, 5.54, 6.74], 1: [3.94, 5.14, 6.34, 7.34] } }),
  W("PA", "Ancienne façade, côté mitoyen", "Séjour", 0, "y", 7.94, .105, .31, -1, [S], { s: HAB }),
  W("PB", "Ancienne façade, pile centrale", "Séjour", 0, "y", 7.94, 3.19, 3.43, -1, [S], { s: HAB }),
  W("PC", "Passage, tableau côté mitoyen", "Séjour", 0, "x", .31, 7.94, 8.46, 1, [S], { s: HAB }),
  W("PD", "Passage, tableau côté cellier", "Séjour", 0, "x", 3.19, 7.94, 8.46, -1, [S], { s: HAB }),
  W("LA", "Linteau, face séjour", "Séjour", 0, "y", 7.94, .31, 3.19, -1, [S], { s: HAB, z0: 2.6, hypo: "Retombée supposée de 40 cm" }),
  // ---------- Entrée
  W("FE", "Façade rue", "Entrée", 0, "y", .15, 3.53, 5.27, 1, [S], { s: FAC, fac: 1, t: [porte(4.18, 5.08, 2.15)] }),
  W("EA", "Cloison TV, côté GTL", "Entrée", 0, "x", 3.53, .15, 1.19, 1, [S, S], { s: TV, g: "tv" }),
  W("GT", "GTL, face du caisson", "Entrée", 0, "x", 3.72, .15, .65, 1, [A], { s: "Habillage sur montants M48 rapprochés" }),
  W("GC", "GTL, côté du caisson", "Entrée", 0, "y", .65, 3.53, 3.72, 1, [S], { s: HAB }),
  W("EB", "Dos de la niche TV, retour gauche", "Entrée", 0, "y", 1.19, 3.53, 3.79, -1, [S, S], { s: TV }),
  W("EC", "Dos de la niche TV", "Entrée", 0, "x", 3.79, 1.19, 3.49, 1, [S, S], { s: TV, g: "tv", j: { 0: [1.74, 2.94], 1: [2.34] } }),
  W("ED", "Dos de la niche TV, retour droit", "Entrée", 0, "y", 3.49, 3.53, 3.79, 1, [S, S], { s: TV }),
  W("EE", "Cloison vers séjour", "Entrée", 0, "x", 3.53, 3.49, 4.68, 1, [S, S], { s: TV, g: "tv", t: [dS] }),
  W("EF", "Cloison du WC", "Entrée", 0, "y", 4.68, 3.53, 4.58, -1, [S], { s: C72, g: "wc", t: [dW] }),
  W("EG", "Cloison le long de l'escalier", "Entrée", 0, "x", 4.58, 4.68, 7.06, 1, [S], { s: C72, g: "esc" }),
  // ---------- WC
  W("WA", "Cloison vers séjour", "WC", 0, "x", 3.53, 4.76, 6.25, 1, [S, S], { s: TV, g: "tv", j: { 0: [5.94], 1: [5.54] } }),
  W("WB", "Cloison vers entrée", "WC", 0, "y", 4.76, 3.53, 4.50, 1, [S], { s: C72, g: "wc", t: [dW] }),
  W("WC", "Cloison vers escalier", "WC", 0, "x", 4.50, 4.76, 6.25, -1, [S], { s: C72, g: "esc" }),
  W("WD", "Cloison vers cellier", "WC", 0, "y", 6.25, 3.53, 4.50, -1, [S], { s: C72 }),
  // ---------- Cellier
  W("KA", "Cloison vers séjour", "Cellier", 0, "x", 3.53, 6.32, 7.94, 1, [S, S], { s: TV, g: "tv", t: [dC], j: { 0: [7.34], 1: [6.74] } }),
  W("KB", "Cloison vers WC", "Cellier", 0, "y", 6.32, 3.53, 4.50, 1, [S], { s: C72 }),
  W("KC", "Cloison vers escalier", "Cellier", 0, "x", 4.50, 6.32, 7.06, -1, [S], { s: C72, g: "esc" }),
  W("KD", "Pile centrale", "Cellier", 0, "y", 7.94, 3.53, 3.78, -1, [S], { s: HAB }),
  W("KE", "Niche du lave-linge, joue gauche", "Cellier", 0, "x", 3.78, 7.94, 8.39, 1, [S], { s: HAB }),
  W("KF", "Niche du lave-linge, fond", "Cellier", 0, "y", 8.39, 3.78, 4.53, -1, [S], { s: C72 }),
  W("KG", "Niche du lave-linge, joue droite", "Cellier", 0, "x", 4.53, 7.94, 8.39, -1, [S], { s: HAB }),
  W("KH", "Mur de la nourrice", "Cellier", 0, "y", 7.94, 4.53, 5.27, -1, [S], { s: HAB }),
  // ---------- Cuisine (extension)
  W("CA", "Mur côté mitoyen", "Cuisine", 0, "x", .31, 8.46, 11.62, 1, [S], { s: FAC, ext: 1 }),
  W("CB", "Mur de l'évier", "Cuisine", 0, "x", 5.13, 8.46, 11.62, -1, [A], { s: FAC + ", fourrures tous les 40 cm", ext: 1, fac: 1, t: [fen(9.22, 10.84, 1.10, 2.20)] }),
  W("CC", "Façade jardin, baie", "Cuisine", 0, "y", 11.62, .31, 2.73, -1, [S], { s: FAC, ext: 1, fac: 1, t: [porte(.41, 2.73, 2.15)] }),
  W("CD", "Façade jardin, mur des colonnes", "Cuisine", 0, "y", 11.62, 2.73, 5.13, -1, [A], { s: FAC + ", fourrures tous les 40 cm", ext: 1, fac: 1, t: [porte(2.73, 3.11, 2.15)] }),
  W("CE", "Mur côté maison", "Cuisine", 0, "y", 8.46, 3.19, 5.13, 1, [S], { s: HAB }),
  W("LB", "Linteau, face cuisine", "Cuisine", 0, "y", 8.46, .31, 3.19, 1, [S], { s: HAB, z0: 2.6, hypo: "Retombée supposée de 40 cm" }),
  // ---------- Chambre
  W("HM", "Mur mitoyen", "Chambre", 1, "x", .105, .15, 4.60, 1, [P, P], { s: MIT }),
  W("HF", "Façade rue", "Chambre", 1, "y", .15, .105, 3.10, 1, [S], { s: FAC, fac: 1, t: [fen(1.32, 2.68, .95, 2.49)] }),
  W("HA", "Cloison vers salle d'eau", "Chambre", 1, "x", 3.03, .15, 3.00, -1, [S], { s: C72, g: "chsd" }),
  W("HB", "Cloison vers salle d'eau, retour", "Chambre", 1, "y", 3.00, 3.03, 3.71, 1, [S, S], { s: GAL }),
  W("HC", "Cloison vers palier", "Chambre", 1, "x", 3.71, 3.00, 4.60, -1, [S], { s: C72, g: "chpa", t: [dCh] }),
  W("HD", "Cloison vers bureau", "Chambre", 1, "y", 4.60, .105, 3.71, -1, [S], { s: C72, g: "chbu" }),
  // ---------- Bureau
  W("BM", "Mur mitoyen", "Bureau", 1, "x", .105, 4.67, 7.85, 1, [P, P], { s: MIT }),
  W("BA", "Cloison vers chambre", "Bureau", 1, "y", 4.67, .105, 3.71, 1, [S], { s: C72, g: "chbu" }),
  W("BF", "Façade jardin", "Bureau", 1, "y", 7.85, .105, 3.10, -1, [S], { s: FAC, fac: 1, t: [fen(1.33, 2.32, .95, 2.55)] }),
  W("BB", "Cloison vers palier", "Bureau", 1, "x", 3.03, 5.81, 7.85, -1, [S], { s: C72, g: "bupa", t: [dB] }),
  W("BC", "Niche sous l'escalier, fond", "Bureau", 1, "x", 3.71, 4.67, 6.24, -1, [S], { s: C72, g: "nich" }),
  W("BD", "Niche sous l'escalier, retour", "Bureau", 1, "y", 6.24, 3.10, 3.71, -1, [S], { s: C72 }),
  W("BE", "Niche sous l'escalier, dos de la cloison", "Bureau", 1, "x", 3.10, 5.81, 6.24, 1, [S], { s: C72, g: "bupa" }),
  // ---------- Salle d'eau
  W("DF", "Façade rue", "Salle d'eau", 1, "y", .15, 3.10, 5.21, 1, [Y], { s: FAC, fac: 1, t: [fen(4.17, 5.06, .95, 2.63)] }),
  W("DA", "Cloison vers chambre", "Salle d'eau", 1, "x", 3.10, .15, 2.91, 1, [Y], { s: C72, g: "chsd" }),
  W("DB", "Paroi de douche, côté douche", "Salle d'eau", 1, "y", 1.54, 3.10, 4.00, -1, [Y], { s: C72 }),
  W("DC", "Paroi de douche, côté WC", "Salle d'eau", 1, "y", 1.61, 3.10, 4.00, 1, [Y], { s: C72 }),
  W("DD", "Cloison vers palier, porte coulissante", "Salle d'eau", 1, "y", 2.91, 3.10, 5.21, -1, [Y, Y], { s: GAL, g: "sdpa", t: [dSe], j: { 1: [3.6, 4.65] } }),
  W("DP", "Pignon", "Salle d'eau", 1, "x", 5.21, .15, 2.91, -1, [Y], { s: HAB }),
  W("DG", "Habillage derrière le WC", "Salle d'eau", 1, "y", 2.84, 3.10, 3.93, -1, [Y], { s: HAB }),
  W("DH", "Coffre du WC suspendu, face", "Salle d'eau", 1, "y", 2.65, 3.10, 3.93, -1, [Y], { s: "Coffre du bâti-support", z1: 1.2, hypo: "Hauteur supposée de 1,20 m" }),
  W("DI", "Retour du WC, côté vasque", "Salle d'eau", 1, "x", 4.00, 2.65, 2.91, 1, [Y], { s: C72 }),
  W("DJ", "Retour du WC, côté WC", "Salle d'eau", 1, "x", 3.93, 2.65, 2.84, -1, [Y], { s: C72 }),
  // ---------- Palier
  W("LS", "Cloison vers salle d'eau", "Palier", 1, "y", 3.00, 3.79, 5.27, 1, [S, S], { s: GAL, g: "sdpa", t: [dSe], j: { 0: [4.3], 1: [4.65] } }),
  W("LC", "Cloison vers chambre", "Palier", 1, "x", 3.79, 3.00, 4.67, 1, [S], { s: C72, g: "chpa", t: [dCh] }),
  W("LN", "Dos de la niche du bureau", "Palier", 1, "x", 3.79, 4.67, 6.31, 1, [S], { s: C72, g: "nich" }),
  W("LR", "Dos de la niche, retour", "Palier", 1, "y", 6.31, 3.10, 3.79, 1, [S], { s: C72 }),
  W("LB2", "Cloison vers bureau", "Palier", 1, "x", 3.10, 6.31, 7.85, 1, [S], { s: C72, g: "bupa", t: [dB] }),
  W("VA", "Coffre de la VMC, face", "Palier", 1, "x", 5.07, 3.85, 4.35, -1, [P, P], { s: COF, hypo: "Position à valider avec l'architecte avant de percer les planchers" }),
  W("VB", "Coffre de la VMC, côté salle d'eau", "Palier", 1, "y", 3.85, 5.07, 5.27, -1, [P, P], { s: COF }),
  W("VC", "Coffre de la VMC, côté escalier", "Palier", 1, "y", 4.35, 5.07, 5.27, 1, [P, P], { s: COF }),
  W("LF", "Façade jardin", "Palier", 1, "y", 7.85, 3.10, 5.27, -1, [S], { s: FAC, fac: 1, t: [fen(4.03, 4.82, .95, 2.55)] }),
];
// Horizontaux : r = rectangles [x0, y0, x1, y1] de la zone, sauf = zones retirées
const Z = (id, nom, piece, niv, type, r, o = {}) => ({ id, nom, piece, niv, type, r, sauf: o.sauf || [], z: o.z || FAUX_PLAFOND, sys: o.s || "Fourrures F530 tous les 60 cm", hypo: o.hypo, petit: o.petit });
export const PLAFONDS = [
  Z("XS", "Plafond", "Séjour", 0, S, [[.15, .105, 7.94, 3.43], [1.29, 3.43, 3.39, 3.69]]),
  Z("XE", "Plafond", "Entrée", 0, S, [[.15, 3.53, 4.68, 5.27]], { z: BAS.entree, sauf: [[1.19, 3.53, 3.49, 3.79], [.15, 3.53, .65, 3.72]] }),
  Z("XW", "Plafond", "WC", 0, S, [[4.76, 3.53, 6.25, 4.50]], { z: BAS.humide }),
  Z("XK", "Plafond", "Cellier", 0, S, [[6.32, 3.53, 7.94, 5.27], [7.94, 3.78, 8.39, 4.53]], { z: BAS.humide, sauf: [[6.32, 4.50, 7.06, 5.27]] }),
  Z("XC", "Plafond", "Cuisine", 0, S, [[8.46, .31, 11.62, 5.13]], { z: BAS.cuisine, hypo: "Hauteur à revoir quand celle de l'extension sera connue" }),
  Z("XL", "Linteau, sous-face", "Séjour", 0, S, [[7.94, .31, 8.46, 3.19]], { z: 2.6, s: HAB, petit: 1, hypo: "Retombée supposée de 40 cm" }),
  Z("XH", "Plafond", "Chambre", 1, S, [[.15, .105, 4.60, 3.03], [3.00, 3.03, 4.60, 3.71]]),
  Z("XB", "Plafond", "Bureau", 1, S, [[4.67, .105, 7.85, 3.03], [4.67, 3.03, 6.24, 3.71]], { sauf: [[5.81, 3.03, 6.24, 3.10]] }),
  Z("XP", "Plafond", "Palier", 1, S, [[3.00, 3.79, 7.85, 5.27], [6.31, 3.10, 7.85, 3.79]], { z: BAS.etage, sauf: [[3.85, 5.07, 4.35, 5.27]] }),
  Z("XD", "Plafond", "Salle d'eau", 1, Y, [[.15, 3.10, 2.91, 5.21]], { z: BAS.etage, sauf: [[2.65, 3.93, 2.91, 4.00], [2.84, 3.10, 2.91, 3.93], [1.54, 3.10, 1.61, 4.00]] }),
  Z("XV", "Coffre du WC, dessus", "Salle d'eau", 1, Y, [[2.65, 3.10, 2.84, 3.93]], { z: 1.2, petit: 1, s: "Coffre du bâti-support", hypo: "Hauteur supposée de 1,20 m" }),
];
export const TABLEAU = 0.20; // profondeur supposée des tableaux de fenêtres
