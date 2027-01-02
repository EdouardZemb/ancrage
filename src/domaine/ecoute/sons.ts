/*
 * Les sons d'un cours (lot E1, ADR-0017) : un fichier par texte dit, nommé par sa clé. La clé est
 * l'empreinte du texte dit et de la voix : un texte corrigé n'a plus de son tant que le sien n'est
 * pas refait, et aucun son ne dit un ancien texte.
 */
import { type UniteDeCarte, unitesDeCartes } from '../cartes/unites.js';
import type { Cours, LangueApprise } from '../contenu/modele.js';
import type { Cote } from './cotes.js';
import { motsDits } from './mots-du-cours.js';
import { phraseDite } from './phrase-dite.js';
import { estUnDialogue, repliquesDuTexte } from './repliques.js';
import { texteDit } from './texte-dit.js';

/** Le dossier des sons, dans celui du cours. */
export const DOSSIER_DES_SONS = 'sons';

/**
 * La voix de chaque langue et la version de ses réglages (`scripts/fabriquer-sons.py`) : les changer
 * change toutes ses clés.
 */
const VOIX: Readonly<Record<LangueApprise, { nom: string; reglages: number }>> = {
  de: { nom: 'de_DE-thorsten-high', reglages: 1 },
  en: { nom: 'en_US-ljspeech-high', reglages: 1 },
  fr: { nom: 'fr_FR-siwis-medium', reglages: 1 },
};

/**
 * La voix qui ouvre un dialogue ; celle des cartes lui répond, et l'une est une femme. Une langue qui n'en a pas
 * garde la sienne pour les deux rôles.
 */
const VOIX_QUI_OUVRE: Partial<typeof VOIX> = {
  de: { nom: 'de_DE-kerstin-medium', reglages: 1 },
  en: { nom: 'en_US-norman-medium', reglages: 1 },
};

const MOTIF_DE_SON = new RegExp(`^[^/]+/${DOSSIER_DES_SONS}/([0-9a-f]{16})\\.mp3$`);

/** Le chemin d'un son, relatif au dossier de contenu. */
export function cheminDuSon(dossier: string, cle: string): string {
  return `${dossier}/${DOSSIER_DES_SONS}/${cle}.mp3`;
}

/** La clé que nomme `chemin`, relatif au dossier de contenu ; `undefined` si ce n'est pas un son. */
export function cleDuChemin(chemin: string): string | undefined {
  return MOTIF_DE_SON.exec(chemin)?.[1];
}

/**
 * L'empreinte de 64 bits d'un texte (cyrb53 de bryc, sans la réduction à 53 bits). Elle ne protège
 * rien.
 */
export function empreinte(texte: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < texte.length; i++) {
    const code = texte.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return [a, b].map((moitie) => (moitie >>> 0).toString(16).padStart(8, '0')).join('');
}

/** Un texte tel qu'une voix le dit. */
interface Dit {
  texte: string;
  langue: LangueApprise;
  /** Dit par la voix qui ouvre un dialogue. */
  ouvre?: boolean;
}

const voixDe = (langue: LangueApprise, ouvre: boolean) =>
  (ouvre ? VOIX_QUI_OUVRE[langue] : undefined) ?? VOIX[langue];

/** La clé du son d'un texte dit. */
export function cleDuSon(texte: string, langue: LangueApprise = 'de', ouvre = false): string {
  const { nom, reglages } = voixDe(langue, ouvre);
  return empreinte(`${nom}/${reglages}|${texte}`);
}

type LanguesDuCours = Pick<Cours, 'langue' | 'langueApprise'>;

/** Ce que dit un côté : dans un cours de langue, chaque côté a la voix de sa langue (LG1-D7). */
function coteDit(texte: string, estAppris: boolean, cours: LanguesDuCours): Dit | undefined {
  const { langue, langueApprise } = cours;
  if (langueApprise === undefined) {
    const dit = texteDit(texte, langue);
    return dit === undefined ? undefined : { texte: dit, langue: 'de' };
  }
  const langueDuVerso = langue === 'fr' ? 'fr' : 'de';
  const langueDuCote = estAppris ? langueApprise : langueDuVerso;
  const dit = phraseDite(texte, langueDuCote);
  return dit === undefined ? undefined : { texte: dit, langue: langueDuCote };
}

/** Ce que disent les deux côtés d'une unité ; `undefined` si l'un des deux ne se dit pas. */
function cotesDits(
  unite: Pick<UniteDeCarte, 'question' | 'reponse' | 'sens'>,
  cours: LanguesDuCours,
): { question: Dit; reponse: Dit } | undefined {
  const question = coteDit(unite.question, unite.sens === 'direct', cours);
  const reponse = coteDit(unite.reponse, unite.sens === 'inverse', cours);
  return question === undefined || reponse === undefined ? undefined : { question, reponse };
}

/** Les clés des sons d'une carte ; un thème qui ne se dit pas n'empêche pas de l'écouter. */
type ClesDUneCarte = Readonly<Record<Exclude<Cote, 'theme'>, string> & { theme?: string }>;

/** Les unités qui se disent : une carte à extrait se lit ou s'entend, une voix n'en dit rien (MU1-D11). */
const cartesDuCours = (cours: Cours): UniteDeCarte[] =>
  unitesDeCartes(
    cours.modules.filter((module) => module.type === 'cartes'),
    cours.langueApprise,
  ).filter((unite) => unite.musique === undefined && unite.portees === undefined);

/**
 * Le thème qui s'annonce avant une carte : le début du titre de son chapitre, sans ce qui suit un
 * « · » ni une seconde façon de le dire. La même question a une autre réponse dans un autre chapitre
 * (ancrage-donnees#327).
 */
export function themeDit(titre: string, langue: string): string | undefined {
  return texteDit(titre.split(/ [·/] /)[0], langue);
}

/** Le thème dit de chaque module, par identifiant. Un cours de langue n'en annonce pas (LG1-D8). */
const themesDuCours = (cours: Cours): ReadonlyMap<string, string | undefined> =>
  new Map(
    cours.langueApprise === undefined
      ? cours.modules.map(({ id, titre }) => [id, themeDit(titre, cours.langue)])
      : [],
  );

/** Les clés des sons de chaque unité de carte du cours qui se dit, par identifiant d'unité. */
export function sonsParUnite(cours: Cours): ReadonlyMap<string, ClesDUneCarte> {
  const themes = themesDuCours(cours);
  return new Map(
    cartesDuCours(cours).flatMap((unite) => {
      const cotes = cotesDits(unite, cours);
      if (cotes === undefined) return [];
      const cles = {
        question: cleDuSon(cotes.question.texte, cotes.question.langue),
        reponse: cleDuSon(cotes.reponse.texte, cotes.reponse.langue),
      };
      const theme = themes.get(unite.module);
      return [
        [unite.id, theme === undefined ? cles : { ...cles, theme: cleDuSon(theme) }] as const,
      ];
    }),
  );
}

/**
 * Ce que disent les répliques de chaque texte annoté d'un cours de langue, par identifiant de texte. Un
 * texte dont une réplique ne se dit pas n'y est pas : un dialogue troué ne se comprend plus.
 */
function textesDits(cours: Cours): ReadonlyMap<string, Dit[]> {
  const { langueApprise: langue } = cours;
  if (langue === undefined) return new Map();
  const textes = cours.modules.flatMap((module) =>
    module.type === 'texte-annote' ? module.textes : [],
  );
  return new Map(
    textes.flatMap((texte) => {
      const dialogue = estUnDialogue(texte.segments);
      const repliques = repliquesDuTexte(texte);
      const dits = repliques.flatMap((replique, rang): Dit[] => {
        const dit = phraseDite(replique, langue);
        return dit === undefined ? [] : [{ texte: dit, langue, ouvre: dialogue && rang % 2 === 0 }];
      });
      return dits.length < repliques.length ? [] : [[texte.id, dits] as const];
    }),
  );
}

/** Les clés des sons de chaque texte que le cours peut faire écouter en entier, par identifiant de texte. */
export function sonsParTexte(cours: Cours): ReadonlyMap<string, readonly string[]> {
  return new Map(
    [...textesDits(cours)]
      .map(([id, dits]) => [id, dits.map((d) => cleDuSon(d.texte, d.langue, d.ouvre))] as const)
      .filter(([, cles]) => cles.every((cle) => cours.sons?.has(cle))),
  );
}

/** Un son à fabriquer : son texte, et le nom de la voix qui le dit. */
export interface SonAttendu {
  texte: string;
  voix: string;
}

export interface SonsDuCours {
  /** Chaque son que le cours demande, par clé. */
  attendus: ReadonlyMap<string, SonAttendu>;
  /** Les clés attendues qui n'ont pas de fichier. */
  manquants: readonly string[];
  /** Les clés des fichiers qu'aucun texte ne demande plus. */
  enTrop: readonly string[];
}

/** Ce que les cartes, les textes et les mots affichés du cours demandent comme sons, comparé à ceux qu'il a. */
export function sonsDuCours(cours: Cours): SonsDuCours {
  const attendus = new Map<string, SonAttendu>();
  const attendre = ({ texte, langue, ouvre = false }: Dit) => {
    const cle = cleDuSon(texte, langue, ouvre);
    const deja = attendus.get(cle);
    // Stryker disable next-line ConditionalExpression,StringLiteral,CallExpression: garde contre une collision de 64 bits, qu'aucun test ne sait fabriquer.
    if (deja !== undefined && deja.texte !== texte) throw new Error(`deux textes : ${cle}`);
    attendus.set(cle, { texte, voix: voixDe(langue, ouvre).nom });
  };
  const themes = themesDuCours(cours);
  for (const unite of cartesDuCours(cours)) {
    const cotes = cotesDits(unite, cours);
    if (cotes === undefined) continue;
    const theme = themes.get(unite.module);
    if (theme !== undefined) attendre({ texte: theme, langue: 'de' });
    [cotes.question, cotes.reponse].forEach(attendre);
  }
  for (const dits of textesDits(cours).values()) dits.forEach(attendre);
  for (const mot of motsDits(cours).values()) attendre(mot);
  const presents = cours.sons ?? new Set<string>();
  return {
    attendus,
    manquants: [...attendus.keys()].filter((cle) => !presents.has(cle)),
    enTrop: [...presents].filter((cle) => !attendus.has(cle)),
  };
}
