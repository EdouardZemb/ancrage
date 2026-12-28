/*
 * Les sons d'un cours (lot E1, ADR-0017) : un fichier par texte dit, nommé par sa clé. La clé est
 * l'empreinte du texte dit et de la voix : un texte corrigé n'a plus de son tant que le sien n'est
 * pas refait, et aucun son ne dit un ancien texte.
 */
import { type UniteDeCarte, unitesDeCartes } from '../cartes/unites.js';
import type { Cours } from '../contenu/modele.js';
import { texteDit } from './texte-dit.js';

/** Le dossier des sons, dans celui du cours. */
export const DOSSIER_DES_SONS = 'sons';

/** La voix et ses réglages (`scripts/fabriquer-sons.py`) : les changer change toutes les clés. */
const VOIX = 'de_DE-thorsten-high/1';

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
function empreinte(texte: string): string {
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

/** La clé du son d'un texte dit. */
export function cleDuSon(dit: string): string {
  return empreinte(`${VOIX}|${dit}`);
}

/** Les clés des deux sons d'une carte ; `undefined` si l'un des deux textes ne se dit pas. */
export function sonsDeLUnite(
  unite: Pick<UniteDeCarte, 'question' | 'reponse'>,
  langue: string,
): { question: string; reponse: string } | undefined {
  const question = texteDit(unite.question, langue);
  const reponse = texteDit(unite.reponse, langue);
  if (question === undefined || reponse === undefined) return undefined;
  return { question: cleDuSon(question), reponse: cleDuSon(reponse) };
}

/** Ce que dit un son d'une carte : le thème qui l'annonce, sa question ou sa réponse. */
export const COTES = ['theme', 'question', 'reponse'] as const;
export type Cote = (typeof COTES)[number];

/** Les clés des sons d'une carte ; un thème qui ne se dit pas n'empêche pas de l'écouter. */
type ClesDUneCarte = Readonly<Record<Exclude<Cote, 'theme'>, string> & { theme?: string }>;

const cartesDuCours = (cours: Cours): UniteDeCarte[] =>
  unitesDeCartes(
    cours.modules.filter((module) => module.type === 'cartes'),
    cours.langueApprise,
  );

/**
 * Le thème qui s'annonce avant une carte : le début du titre de son chapitre, sans ce qui suit un
 * « · » ni une seconde façon de le dire. La même question a une autre réponse dans un autre chapitre
 * (ancrage-donnees#327).
 */
export function themeDit(titre: string, langue: string): string | undefined {
  return texteDit(titre.split(/ [·/] /)[0], langue);
}

/** Le thème dit de chaque module, par identifiant. */
const themesDuCours = (cours: Cours): ReadonlyMap<string, string | undefined> =>
  new Map(cours.modules.map(({ id, titre }) => [id, themeDit(titre, cours.langue)]));

/** Les clés des sons de chaque unité de carte du cours qui se dit, par identifiant d'unité. */
export function sonsParUnite(cours: Cours): ReadonlyMap<string, ClesDUneCarte> {
  const themes = themesDuCours(cours);
  return new Map(
    cartesDuCours(cours).flatMap((unite) => {
      const cles = sonsDeLUnite(unite, cours.langue);
      if (cles === undefined) return [];
      const theme = themes.get(unite.module);
      return [
        [unite.id, theme === undefined ? cles : { ...cles, theme: cleDuSon(theme) }] as const,
      ];
    }),
  );
}

export interface SonsDuCours {
  /** Le texte dit de chaque son que le cours demande, par clé. */
  attendus: ReadonlyMap<string, string>;
  /** Les clés attendues qui n'ont pas de fichier. */
  manquants: readonly string[];
  /** Les clés des fichiers qu'aucun texte ne demande plus. */
  enTrop: readonly string[];
}

/** Ce que les cartes du cours demandent comme sons, comparé à ceux qu'il a. */
export function sonsDuCours(cours: Cours): SonsDuCours {
  const attendus = new Map<string, string>();
  const themes = themesDuCours(cours);
  for (const unite of cartesDuCours(cours)) {
    const question = texteDit(unite.question, cours.langue);
    const reponse = texteDit(unite.reponse, cours.langue);
    if (question === undefined || reponse === undefined) continue;
    for (const dit of [themes.get(unite.module), question, reponse]) {
      if (dit === undefined) continue;
      const cle = cleDuSon(dit);
      const deja = attendus.get(cle);
      // Stryker disable next-line ConditionalExpression,StringLiteral,CallExpression: garde contre une collision de 64 bits, qu'aucun test ne sait fabriquer.
      if (deja !== undefined && deja !== dit) throw new Error(`deux textes pour le son ${cle}`);
      attendus.set(cle, dit);
    }
  }
  const presents = cours.sons ?? new Set<string>();
  return {
    attendus,
    manquants: [...attendus.keys()].filter((cle) => !presents.has(cle)),
    enTrop: [...presents].filter((cle) => !attendus.has(cle)),
  };
}
