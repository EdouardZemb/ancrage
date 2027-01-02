/*
 * Le texte que propose la fin d'une série (lot M32) : un texte annoté dont les mots sont connus, à la
 * place de cartes neuves. Il en remplace autant qu'il demande de réponses, réparties sur les sept jours
 * qui commencent à sa lecture, et ne touche pas aux révisions. Le domaine ne lit ni l'horloge ni le hasard.
 */
import { lireLangueApprise } from '../cartes/phrases.js';
import { alternatives, canonique } from '../cartes/reponses.js';
import type { TexteAnnote } from '../contenu/modele.js';
import type { CoursPrepare } from '../cours/prepare.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, jourDe, joursEntre } from '../journal/temps.js';
import { type EtatUnite, etatDe } from '../progression/etat.js';
import { decouvertesLe } from './heute.js';
import { jetonsDuTexte, textesAnnotes } from './textes.js';

/**
 * Après un texte lu, ou refusé, aucun autre pendant ce nombre de jours (M32-D3). C'est aussi sur autant
 * de jours que s'étale son échange (M32-D6) : il est fini quand le texte suivant peut venir.
 */
const JOURS_ENTRE_TEXTES = 7;

/** Un texte à proposer, avec son rang parmi ceux du cours et le nombre de réponses qu'il demande. */
export interface TexteALire {
  rang: number;
  texte: TexteAnnote;
  reponses: number;
}

const estDeLangue = (cours: CoursPrepare): boolean =>
  lireLangueApprise(cours.cours.langueApprise) !== undefined;

const reponsesDuTexte = (texte: TexteAnnote): number =>
  jetonsDuTexte(texte).length + texte.questions.length;

/**
 * Ce que `reponses` places retirent au jour de `rang` 0 à 6 depuis la lecture : des parts égales, les
 * plus grandes d'abord, dont la somme est `reponses`.
 */
const partDuJour = (reponses: number, rang: number): number =>
  Math.ceil((reponses * (rang + 1)) / JOURS_ENTRE_TEXTES) -
  Math.ceil((reponses * rang) / JOURS_ENTRE_TEXTES);

/**
 * Les places que les textes lus au `jour`, ou dans les six jours d'avant, y prennent aux cartes neuves
 * (M32-D1, M32-D6), par texte : à chaque lecture finie, la part de ce jour. Vide sans lecture.
 * Vide aussi dans un cours de langue, où le dialogue a son étape et ne remplace aucune carte (LG5-D11).
 */
export function placesDesTextesLus(
  cours: CoursPrepare,
  evenements: readonly Evenement[],
  jour: string,
): ReadonlyMap<string, number> {
  const places = new Map<string, number>();
  if (estDeLangue(cours)) return places;
  const textes = new Map(textesAnnotes(cours).map(({ texte }) => [texte.id, texte]));
  for (const { unite, repondu_a } of evenements) {
    const texte = textes.get(unite);
    if (texte === undefined) continue;
    const rang = joursEntre(jourDe(repondu_a), jour);
    if (rang < 0 || rang >= JOURS_ENTRE_TEXTES) continue;
    places.set(unite, (places.get(unite) ?? 0) + partDuJour(reponsesDuTexte(texte), rang));
  }
  return places;
}

/**
 * Dit si les mots d'un texte sont connus (M32-D4) : la moitié de ses termes au moins s'écrivent comme
 * une carte, et toutes ces cartes, sauf une au plus, ont déjà eu une réponse, dans un sens ou l'autre.
 * Un texte sans terme ne dit rien de ses mots : il ne se propose pas.
 */
function motsConnus(
  cours: CoursPrepare,
  etats: ReadonlyMap<string, EtatUnite>,
): (texte: TexteAnnote) => boolean {
  const vues = new Set(
    cours.unites.filter(({ id }) => etatDe(etats, id).boite > 0).map(({ carte }) => carte),
  );
  /** Chaque écriture d'un recto, et si une carte qui la porte a été vue. */
  const ecritures = new Map<string, boolean>();
  for (const { carte, sens, question } of cours.unites) {
    if (sens !== 'direct') continue;
    for (const ecriture of alternatives(question)) {
      ecritures.set(ecriture, ecritures.get(ecriture) === true || vues.has(carte));
    }
  }
  return (texte) => {
    const termes = jetonsDuTexte(texte).map(({ forme }) => ecritures.get(canonique(forme)));
    const enCartes = termes.filter((vue) => vue !== undefined);
    return (
      enCartes.length > 0 &&
      enCartes.length * 2 >= termes.length &&
      enCartes.filter((vue) => !vue).length <= 1
    );
  };
}

/**
 * Le premier texte du cours jamais lu et dont les mots sont connus. Rien dans les sept jours qui
 * suivent une lecture ou `refuse`, le jour du dernier « Pas maintenant » (M32-D3) ; rien non plus si la
 * journée, avec les cartes découvertes et les `neuves` qui restent, n'en a pas autant que la première
 * part de l'échange (M32-D2).
 * Rien dans un cours de langue (LG5-D11).
 */
export function texteALire(
  cours: CoursPrepare,
  {
    etats,
    evenements,
    aujourdhui,
  }: {
    etats: ReadonlyMap<string, EtatUnite>;
    evenements: readonly Evenement[];
    aujourdhui: string;
  },
  { refuse, neuves }: { refuse: string | null; neuves: number },
): TexteALire | undefined {
  if (estDeLangue(cours)) return undefined;
  const textes = textesAnnotes(cours);
  // Des dates `AAAA-MM-JJ` se classent comme des chaînes.
  const recent = (jour: string): boolean => aujourdhui < ajouterJours(jour, JOURS_ENTRE_TEXTES);
  if (refuse !== null && recent(refuse)) return undefined;
  const ids = new Set(textes.map(({ texte }) => texte.id));
  const lectures = evenements.filter(({ unite }) => ids.has(unite));
  if (lectures.some(({ repondu_a }) => recent(jourDe(repondu_a)))) return undefined;
  const lus = new Set(lectures.map(({ unite }) => unite));
  const connus = motsConnus(cours, etats);
  const rang = textes.findIndex(({ texte }) => !lus.has(texte.id) && connus(texte));
  const choisi = textes[rang];
  if (choisi === undefined) return undefined;
  const reponses = reponsesDuTexte(choisi.texte);
  const duJour =
    neuves + decouvertesLe(evenements, aujourdhui, new Set(cours.unites.map(({ id }) => id)));
  return partDuJour(reponses, 0) <= duJour ? { rang, texte: choisi.texte, reponses } : undefined;
}
