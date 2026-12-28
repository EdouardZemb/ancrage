/*
 * Les noms qu'une nouveauté cite entre guillemets, rendus dans la langue de l'écran qui les porte
 * (lot U2, U2-D26).
 *
 * Une ligne des nouveautés nomme des boutons et des onglets : « Heute », « Konto ». Un nom qui est
 * un texte de l'interface d'un cours (`TEXTES_COURS`) s'affiche dans la langue du cours ; un nom qui
 * est un texte de l'application (`textes`) s'affiche dans celle de la personne. Pour une personne
 * dont l'interface est dans une langue et le cours dans une autre, la ligne, écrite dans une seule
 * langue, nommerait un bouton autrement que l'écran : le nom est donc remplacé au rendu. Le texte
 * des nouveautés ne change pas, une entrée publiée ne se retouche pas.
 *
 * Un nom se rend par la clé de son texte. Quand plusieurs clés d'un dictionnaire portent le même
 * texte et se traduisent autrement, `CLES_CHOISIES` dit laquelle la nouveauté cite ; sans elle, le
 * nom est ambigu et reste tel quel. Un test lit chaque nom cité par chaque nouveauté
 * (`noms-cites.test.ts`).
 */
import { TEXTES_COURS } from './cours/textes-cours.js';
import { type Langue, textes } from './textes.js';

/** D'où vient un nom : l'interface d'un cours, ou l'application autour. */
export type Dictionnaire = 'cours' | 'application';

/** La clé d'un nom cité, dans son dictionnaire. */
export interface CleDUnNom {
  dictionnaire: Dictionnaire;
  cle: string;
}

/** Les langues d'un écran : celles de ses cours, et celle de la personne. */
export interface LanguesDeLEcran {
  /** La langue de chaque cours que l'écran porte : une dans un cours, toutes à l'accueil. */
  cours: readonly Langue[];
  /** La langue de la personne, celle de l'application autour des cours. */
  application: Langue;
}

const DICTIONNAIRES: Record<Dictionnaire, Record<Langue, Record<string, string>>> = {
  cours: TEXTES_COURS,
  application: textes,
};

/**
 * Les noms que plusieurs clés portent avec des traductions différentes, et la clé que la nouveauté
 * cite. « Weiter » est le mot d'une carte, d'une question et de la descente : la nouveauté parle de
 * la descente. « Annuler » est aussi le renoncement d'une demande de confirmation : elle parle de la
 * réponse.
 */
const CLES_CHOISIES: Record<Langue, Record<string, CleDUnNom>> = {
  de: { Weiter: { dictionnaire: 'cours', cle: 'descente_weiter' } },
  fr: {
    Continuer: { dictionnaire: 'cours', cle: 'descente_weiter' },
    Annuler: { dictionnaire: 'cours', cle: 'annuler' },
  },
};

/**
 * Les noms cités qui ne sont le texte d'aucun écran : deux boutons de l'écran verrouillé, que le
 * système nomme, et deux exemples de prononciation. Un libellé renommé, que cite une entrée déjà
 * publiée, les rejoint.
 */
export const AUTRES_NOMS: Record<Langue, readonly string[]> = {
  de: ['weiter', 'zurück', '-heit', 'im 5. Jh.'],
  fr: ['suivant', 'précédent', '-heit', 'im 5. Jh.'],
};

/** `nom`, écrit en `langue`, a une clé écrite à la main. */
export function estUneCleChoisie(nom: string, langue: Langue): boolean {
  return Object.hasOwn(CLES_CHOISIES[langue], nom);
}

/** Un nom entre guillemets, collés en allemand («Nom»), espacés en français (« Nom »). */
const NOM_CITE = /«( ?)([^«»]+?)( ?)»/g;

/** Les noms qu'une ligne cite, dans l'ordre. */
export function nomsCites(ligne: string): string[] {
  return Array.from(ligne.matchAll(NOM_CITE), (trouve) => trouve[2]);
}

function autre(langue: Langue): Langue {
  return langue === 'de' ? 'fr' : 'de';
}

/**
 * La clé de `nom`, écrit en `langue` : celle choisie à la main, sinon celle du texte d'un cours,
 * sinon celle du texte de l'application. `'ambigu'` quand plusieurs clés portent ce texte et se
 * traduisent autrement ; `undefined` quand aucun écran ne porte ce nom.
 */
export function classerUnNom(nom: string, langue: Langue): CleDUnNom | 'ambigu' | undefined {
  // `Object.hasOwn` : un nom comme « constructor » ne lit pas le prototype de la table.
  if (estUneCleChoisie(nom, langue)) return CLES_CHOISIES[langue][nom];
  for (const dictionnaire of ['cours', 'application'] as const) {
    const ici = DICTIONNAIRES[dictionnaire][langue];
    const ailleurs = DICTIONNAIRES[dictionnaire][autre(langue)];
    const cles = Object.keys(ici).filter((cle) => ici[cle] === nom);
    if (cles.length === 0) continue;
    const traductions = new Set(cles.map((cle) => ailleurs[cle]));
    return traductions.size === 1 ? { dictionnaire, cle: cles[0] } : 'ambigu';
  }
  return undefined;
}

/**
 * `ligne`, écrite en `langue`, où chaque nom cité est celui que l'écran affiche. Un nom d'un cours
 * prend la langue des cours de l'écran ; quand ils en ont deux, il est donné dans les deux, celle de
 * la ligne d'abord. Un nom de l'application prend la langue de la personne. La ligne garde ses
 * guillemets et le reste de son texte ; un nom inconnu, ambigu ou déjà dans la bonne langue ne
 * change pas.
 */
export function rendreLesNoms(ligne: string, langue: Langue, ecran: LanguesDeLEcran): string {
  return ligne.replace(NOM_CITE, (cite, avant: string, nom: string, apres: string) => {
    const classe = classerUnNom(nom, langue);
    if (classe === undefined || classe === 'ambigu') return cite;
    const traduit = DICTIONNAIRES[classe.dictionnaire][autre(langue)][classe.cle];
    const langues = classe.dictionnaire === 'cours' ? ecran.cours : [ecran.application];
    if (!langues.includes(autre(langue))) return cite;
    const traduction = `«${avant}${traduit}${apres}»`;
    return langues.includes(langue) ? `${cite} (${traduction})` : traduction;
  });
}
