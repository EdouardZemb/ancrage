import type { FamilleExercices, RegleComposee } from '../contenu/modele.js';
import type { CoursPrepare } from '../cours/prepare.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, jourDe } from '../journal/temps.js';
import { journalDesRevisions } from '../progression/etat.js';
import { type PhraseComposee, phraseDuRang, phrasesDansLOrdre } from './composer.js';
import {
  etatDeLaRegle,
  fauteDuBilan,
  PHRASES_D_UNE_REVISION,
  PHRASES_DU_BILAN,
  type PhraseRepondue,
  phrasesRepondues,
} from './seances.js';

/*
 * Les règles composées qui se révisent un jour donné (LG6-D8, D9), dérivées du cours et du journal : la même
 * réponse sur tout appareil, et une révision quittée au milieu reprend à la phrase suivante.
 */

/** Une échéance qu'aucun jour n'atteint. */
const JAMAIS = '9999-12-31';

/** Une famille qui compose ses phrases. */
export type FamilleComposee = FamilleExercices & { compose: RegleComposee };

export interface RevisionDeRegle {
  famille: FamilleComposee;
  /** Les phrases qui restent à poser aujourd'hui. */
  phrases: readonly PhraseComposee[];
  /** Le nom de la faute qui revient, quand c'est elle qui appelle ces phrases. */
  faute?: string;
}

const compose = (famille: FamilleExercices): famille is FamilleComposee =>
  famille.compose !== undefined;

export function famillesComposees(cours: Pick<CoursPrepare, 'exercices'>): FamilleComposee[] {
  // Stryker disable next-line ArrayDeclaration: équivalent, une chaîne ne compose rien
  return (cours.exercices?.familles ?? []).filter(compose);
}

/**
 * Le lendemain du jour où tous les exercices fixes de la famille ont eu leur première réponse : la règle est
 * découverte, et se révise. Jamais tant qu'il en reste un.
 */
function entreeDeLaRegle(
  { exercices }: FamilleComposee,
  premieres: ReadonlyMap<string, string>,
): string {
  // Stryker disable next-line ArrayDeclaration: équivalent, un texte de plus ne rend pas la famille finie
  const jours = exercices.flatMap(({ id }) => premieres.get(id) ?? []).sort();
  const dernier = jours.at(-1);
  if (dernier === undefined || jours.length < exercices.length) return JAMAIS;
  return ajouterJours(dernier, 1);
}

/** Les phrases qui suivent celles déjà répondues, jusqu'à `total` pour la journée. */
function phrasesQuiRestent(
  { compose }: FamilleComposee,
  repondues: readonly PhraseRepondue[],
  aujourdhui: string,
  total: number,
): PhraseComposee[] {
  const duJour = repondues.filter(({ jour }) => jour === aujourdhui).length;
  const ordre = phrasesDansLOrdre(compose);
  return Array.from({ length: total - duJour }, (_, n) =>
    phraseDuRang(ordre, repondues.length + n),
  );
}

/**
 * Ce qui se révise au jour `aujourdhui` : les règles dues, la plus en retard d'abord, puis le bilan de la
 * première faute qui revient. Une règle au bilan ne se révise pas en plus : ses dix phrases en tiennent lieu.
 */
export function reglesDuJour(
  cours: Pick<CoursPrepare, 'exercices'>,
  evenements: readonly Evenement[],
  aujourdhui: string,
): RevisionDeRegle[] {
  const familles = famillesComposees(cours);
  if (familles.length === 0) return [];
  const premieres = new Map<string, string>();
  for (const evenement of journalDesRevisions(evenements)) {
    if (!premieres.has(evenement.unite)) {
      premieres.set(evenement.unite, jourDe(evenement.repondu_a));
    }
  }
  const parRegle = phrasesRepondues(evenements, new Set(familles.map(({ compose: { id } }) => id)));
  const regles = familles.map((famille) => {
    const repondues = parRegle.get(famille.compose.id) ?? [];
    const code = fauteDuBilan(repondues, aujourdhui);
    return {
      famille,
      repondues,
      // Une séance finie aujourd'hui repousse l'échéance : ses cinq phrases sont faites.
      echeance: etatDeLaRegle(repondues).echeance ?? entreeDeLaRegle(famille, premieres),
      // Une faute retirée du cours n'a plus de nom : elle n'appelle pas de bilan.
      faute: famille.compose.fautes.find((prevue) => prevue.code === code)?.nom,
    };
  });
  // Un bilan par jour : celui d'une autre règle, fini aujourd'hui, renvoie le suivant à demain.
  const bilanFait = regles.some(
    ({ repondues }) =>
      repondues.filter(({ jour }) => jour === aujourdhui).length >= PHRASES_DU_BILAN,
  );
  const auBilan = bilanFait ? undefined : regles.find(({ faute }) => faute !== undefined);
  const revisions = regles
    .filter((regle) => regle !== auBilan && regle.echeance <= aujourdhui)
    .sort((a, b) => a.echeance.localeCompare(b.echeance))
    .map(({ famille, repondues }) => ({
      famille,
      phrases: phrasesQuiRestent(famille, repondues, aujourdhui, PHRASES_D_UNE_REVISION),
    }));
  if (auBilan === undefined) return revisions;
  const { famille, repondues, faute } = auBilan;
  const phrases = phrasesQuiRestent(famille, repondues, aujourdhui, PHRASES_DU_BILAN);
  return [...revisions, { famille, phrases, faute: faute as string }];
}
