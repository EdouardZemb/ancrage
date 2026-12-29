/*
 * Juger une réponse dite à voix haute (lot E2). Le modèle n'écrit pas ce qu'il entend : il s'y
 * tromperait quatre fois sur cinq. On lui demande à quel point le son ressemble à la réponse
 * attendue, et si elle lui ressemble plus que ses voisines du cours.
 *
 * Trois verdicts, et non deux : une réponse qui n'est ni nettement juste, ni nettement une autre, est
 * un doute, et la personne juge.
 */

/** La sortie du modèle : pour chaque trame, le logarithme de la probabilité de chaque jeton. */
export interface Ecoutee {
  trames: number;
  jetons: number;
  valeurs: Float32Array;
}

/** Les jetons du modèle, des bouts de mots, chacun à son rang ; le dernier est le blanc. */
export interface Vocabulaire {
  rangs: ReadonlyMap<string, number>;
  blanc: number;
}

export type Verdict = 'juste' | 'autre' | 'doute';

/** Le début d'un mot, dans les jetons du modèle. */
const DEBUT_DE_MOT = '▁';
/**
 * Au-dessus, le son ressemble au terme. Réglé sur 1 200 sons pour n'accepter à tort qu'un terme sur
 * cent pris au hasard, puis gelé avant d'entendre une vraie voix.
 */
export const SEUIL = -3.4;
/** Combien de voisines sont comparées. */
export const VOISINES = 20;

/** Le vocabulaire, d'après `tokens.txt` : un jeton et son rang par ligne. */
export function lireVocabulaire(texte: string): Vocabulaire {
  const rangs = new Map<string, number>();
  let blanc = 0;
  for (const ligne of texte.split('\n')) {
    const coupe = ligne.lastIndexOf(' ');
    if (coupe <= 0) continue;
    const rang = Number(ligne.slice(coupe + 1));
    rangs.set(ligne.slice(0, coupe), rang);
    blanc = Math.max(blanc, rang);
  }
  return { rangs, blanc };
}

/** Un jeton posé sur le terme, de la lettre `de` à la lettre `a` exclue. */
interface Pose {
  de: number;
  a: number;
  jeton: number;
}

function poses(terme: string, { rangs }: Vocabulaire): Pose[] {
  // Stryker disable next-line ArrayDeclaration: équivalent, une pose sans rang ne vaut jamais rien : ses comparaisons sont fausses
  const trouvees: Pose[] = [];
  // Stryker disable next-line EqualityOperator: seul `<=` est équivalent : après la dernière lettre, il n'y a plus de jeton ; `>=` est tué par « un_son_qui_dit_le_terme_vaut_zero »
  for (let de = 0; de < terme.length; de++) {
    // Stryker disable next-line ArithmeticOperator: équivalent, partir plus tôt n'ajoute que des suites vides, qui ne sont pas des jetons
    for (let a = de + 1; a <= terme.length; a++) {
      const jeton = rangs.get(terme.slice(de, a));
      if (jeton !== undefined) trouvees.push({ de, a, jeton });
    }
  }
  return trouvees;
}

/** La meilleure façon de lire `terme` dans le son, tous découpages en jetons permis. */
function lecture(ecoutee: Ecoutee, terme: string, vocabulaire: Vocabulaire): number {
  const jetons = poses(terme, vocabulaire);
  // Les poses qui finissent où chacune commence. Deux fois le même jeton de suite n'en font qu'un : il
  // faut un blanc entre eux, et cette suite-là n'est pas directe.
  const precedentes = jetons.map(({ de, jeton }) =>
    jetons.flatMap((avant, k) => (avant.a === de && avant.jeton !== jeton ? [k] : [])),
  );
  const finales = jetons.flatMap(({ a }, k) => (a === terme.length ? [k] : []));
  // Le meilleur chemin qui finit sur un blanc avant la lettre i, et celui qui finit sur la pose k.
  const surBlanc = new Float64Array(terme.length + 1).fill(Number.NEGATIVE_INFINITY);
  surBlanc[0] = 0;
  let surJeton = new Float64Array(jetons.length).fill(Number.NEGATIVE_INFINITY);
  const meilleur = (depart: number, rangs: readonly number[]) =>
    rangs.reduce((mieux, k) => Math.max(mieux, surJeton[k]), depart);
  for (let t = 0; t < ecoutee.trames; t++) {
    const debut = t * ecoutee.jetons;
    const suivant = jetons.map(
      ({ de, jeton }, k) =>
        Math.max(surJeton[k], meilleur(surBlanc[de], precedentes[k])) +
        ecoutee.valeurs[debut + jeton],
    );
    jetons.forEach(({ a }, k) => {
      surBlanc[a] = Math.max(surBlanc[a], surJeton[k]);
    });
    const blanc = ecoutee.valeurs[debut + vocabulaire.blanc];
    surBlanc.forEach((note, i) => {
      surBlanc[i] = note + blanc;
    });
    surJeton = Float64Array.from(suivant);
  }
  return meilleur(surBlanc[terme.length], finales);
}

/** Ce que le son donne au mieux, sans terme imposé. */
function lectureLibre({ trames, jetons, valeurs }: Ecoutee): number {
  let somme = 0;
  for (let t = 0; t < trames; t++) {
    somme += valeurs.subarray(t * jetons, (t + 1) * jetons).reduce((a, b) => Math.max(a, b));
  }
  return somme;
}

/**
 * À quel point le son ressemble à `terme` : zéro s'il le dit parfaitement, et d'autant moins qu'il
 * s'en éloigne, par lettre. Le modèle écrit un nom avec ou sans capitale : les deux valent.
 */
export function ressemblance(
  ecoutee: Ecoutee,
  terme: string,
  vocabulaire: Vocabulaire,
  libre = lectureLibre(ecoutee),
): number {
  const [initiale, reste] = [terme.slice(0, 1), terme.slice(1)];
  const lectures = [initiale.toLowerCase(), initiale.toUpperCase()].map((lettre) =>
    lecture(ecoutee, DEBUT_DE_MOT + (lettre + reste).replace(/[\s-]+/g, DEBUT_DE_MOT), vocabulaire),
  );
  return (Math.max(...lectures) - libre) / terme.length;
}

/**
 * Le verdict. `attendues` sont les réponses acceptées ; `voisines`, d'autres réponses du cours. Une
 * réponse juste passe le seuil et bat toutes ses voisines ; une autre réponse passe le seuil et bat
 * toutes les attendues ; le reste est un doute.
 */
export function juger(
  ecoutee: Ecoutee,
  attendues: readonly string[],
  voisines: readonly string[],
  vocabulaire: Vocabulaire,
): Verdict {
  const libre = lectureLibre(ecoutee);
  const meilleure = (termes: readonly string[]) =>
    Math.max(
      Number.NEGATIVE_INFINITY,
      ...termes.map((terme) => ressemblance(ecoutee, terme, vocabulaire, libre)),
    );
  const juste = meilleure(attendues);
  const autre = meilleure(voisines);
  if (juste > SEUIL && juste > autre) return 'juste';
  return autre > SEUIL && autre > juste ? 'autre' : 'doute';
}
