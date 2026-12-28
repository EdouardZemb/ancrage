/*
 * Ce que le modèle de reconnaissance entend d'un son (lot E2) : 80 bandes de fréquences sur une
 * échelle proche de l'oreille, toutes les 10 ms, chacune ramenée à sa moyenne et à son écart. Les
 * réglages sont ceux avec lesquels le modèle a été entraîné (NeMo) : en changer un seul fausse son
 * jugement, sans erreur visible.
 */

/** Les échantillons par seconde qu'attend le modèle. */
export const FREQUENCE = 16_000;
/** Le nombre de bandes de fréquences. */
export const BANDES = 80;

const PAS = 160;
const FENETRE = 400;
const TAILLE = 512;
const RAIES = TAILLE / 2 + 1;
const PREACCENTUATION = 0.97;
/** Ajouté avant le logarithme : un silence parfait n'a pas de logarithme. */
const PLANCHER = 2 ** -24;
const ECART_MINIMAL = 1e-5;

/** Un son vu par le modèle : `valeurs` range les bandes l'une après l'autre, `trames` par bande. */
export interface Spectre {
  trames: number;
  valeurs: Float32Array;
}

/** L'échelle de Slaney : droite jusqu'à 1 000 Hz, logarithmique ensuite. */
const versHertz = (mel: number): number =>
  // Stryker disable next-line EqualityOperator: seul `<=` est équivalent, les deux côtés donnent 1 000 Hz à 15 ; `>=` est tué par « le_spectre_est_celui_qu_attend_le_modele »
  mel < 15 ? (mel * 200) / 3 : 1000 * Math.exp(((mel - 15) * Math.log(6.4)) / 27);

/** Les bandes : pour chacune, le poids de chaque raie du spectre, un triangle d'aire constante. */
function bandes(): Float64Array[] {
  // Le plus aigu, la moitié de la fréquence, sur la même échelle.
  const dernier = 15 + (Math.log(FREQUENCE / 2000) * 27) / Math.log(6.4);
  const bords = Array.from({ length: BANDES + 2 }, (_, i) =>
    versHertz((dernier * i) / (BANDES + 1)),
  );
  return Array.from({ length: BANDES }, (_, b) => {
    const [bas, milieu, haut] = bords.slice(b, b + 3);
    return Float64Array.from({ length: RAIES }, (_, raie) => {
      const hertz = (raie * FREQUENCE) / TAILLE;
      const pente = Math.min((hertz - bas) / (milieu - bas), (haut - hertz) / (haut - milieu));
      return (Math.max(0, pente) * 2) / (haut - bas);
    });
  });
}

/**
 * La transformée de Fourier rapide, sur place ; la longueur est une puissance de deux. Son sens est
 * indifférent : seule la puissance de chaque raie se lit.
 */
function fourier(reel: Float64Array, imaginaire: Float64Array): void {
  const n = reel.length;
  // Stryker disable next-line EqualityOperator: seul `<=` est équivalent : au rang n, j est revenu à 0 et rien ne s'échange ; `>=` est tué par « le_spectre_est_celui_qu_attend_le_modele »
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    // Stryker disable next-line EqualityOperator: équivalent, chaque paire s'échange une fois, par un bout ou par l'autre, et un rang avec lui-même ne change rien
    if (i < j) {
      [reel[i], reel[j]] = [reel[j], reel[i]];
      [imaginaire[i], imaginaire[j]] = [imaginaire[j], imaginaire[i]];
    }
  }
  for (let taille = 2; taille <= n; taille *= 2) {
    const moitie = taille / 2;
    for (let k = 0; k < moitie; k++) {
      const angle = (2 * Math.PI * k) / taille;
      const cosinus = Math.cos(angle);
      const sinus = Math.sin(angle);
      // Stryker disable next-line EqualityOperator: seul `<=` est équivalent : au rang n, une écriture hors du tableau est sans effet ; `>=` est tué par « le_spectre_est_celui_qu_attend_le_modele »
      for (let a = k; a < n; a += taille) {
        const b = a + moitie;
        const r = reel[b] * cosinus - imaginaire[b] * sinus;
        const i = reel[b] * sinus + imaginaire[b] * cosinus;
        reel[b] = reel[a] - r;
        imaginaire[b] = imaginaire[a] - i;
        reel[a] += r;
        imaginaire[a] += i;
      }
    }
  }
}

/** Ramène une bande à une moyenne nulle et à un écart de un, d'une trame à l'autre. */
function normaliser(bande: Float32Array): void {
  const moyenne = bande.reduce((somme, v) => somme + v, 0) / bande.length;
  const carres = bande.reduce((somme, v) => somme + (v - moyenne) ** 2, 0);
  const ecart = Math.sqrt(carres / (bande.length - 1)) + ECART_MINIMAL;
  bande.forEach((v, i) => {
    bande[i] = (v - moyenne) / ecart;
  });
}

/** Le spectre d'un son à `FREQUENCE`, qui dure au moins un pas. */
export function spectre(son: Float32Array): Spectre {
  const trames = 1 + Math.floor(son.length / PAS);
  const valeurs = new Float32Array(BANDES * trames);
  const accentue = (i: number): number => {
    if (i < 0 || i >= son.length) return 0;
    return i === 0 ? son[0] : son[i] - PREACCENTUATION * son[i - 1];
  };
  // La fenêtre est centrée sur sa trame.
  const cloche = Float64Array.from(
    { length: FENETRE },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FENETRE),
  );
  const puissances = Array.from({ length: trames }, (_, t) => {
    const reel = new Float64Array(TAILLE);
    const imaginaire = new Float64Array(TAILLE);
    const debut = t * PAS - FENETRE / 2;
    for (let i = 0; i < FENETRE; i++) reel[i] = accentue(debut + i) * cloche[i];
    fourier(reel, imaginaire);
    return reel.map((r, raie) => r ** 2 + imaginaire[raie] ** 2);
  });
  bandes().forEach((poids, b) => {
    const bande = valeurs.subarray(b * trames, (b + 1) * trames);
    puissances.forEach((puissance, t) => {
      bande[t] = Math.log(poids.reduce((somme, p, raie) => somme + p * puissance[raie], PLANCHER));
    });
    normaliser(bande);
  });
  return { trames, valeurs };
}
