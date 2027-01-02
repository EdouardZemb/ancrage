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
  return (cours.exercices?.familles ?? []).filter(compose);
}

/**
 * Le lendemain du jour où tous les exercices fixes de la famille ont eu leur première réponse : la règle est
 * découverte, et se révise. Absent tant qu'il en reste un.
 */
function entreeDeLaRegle(
  { exercices }: FamilleComposee,
  premieres: ReadonlyMap<string, string>,
): string | undefined {
  const jours = exercices.map(({ id }) => premieres.get(id) ?? '').sort();
  const dernier = jours.at(-1);
  return jours[0] && dernier ? ajouterJours(dernier, 1) : undefined;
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
  return Array.from({ length: Math.max(0, total - duJour) }, (_, n) =>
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
    if (evenement.type === 'reponse' && !premieres.has(evenement.unite)) {
      premieres.set(evenement.unite, jourDe(evenement.repondu_a));
    }
  }
  const parRegle = phrasesRepondues(evenements, new Set(familles.map(({ compose: { id } }) => id)));
  const regles = familles.map((famille) => {
    const repondues = parRegle.get(famille.compose.id) ?? [];
    const avant = repondues.filter(({ jour }) => jour < aujourdhui);
    const code = fauteDuBilan(repondues, aujourdhui);
    return {
      famille,
      repondues,
      echeance: etatDeLaRegle(avant).echeance ?? entreeDeLaRegle(famille, premieres),
      // Une faute retirée du cours n'a plus de nom : elle n'appelle pas de bilan.
      faute: famille.compose.fautes.find((prevue) => prevue.code === code)?.nom,
    };
  });
  const auBilan = regles.find(({ faute }) => faute !== undefined);
  const revisions = regles
    .filter((regle) => regle !== auBilan)
    .flatMap((regle) => {
      const { echeance } = regle;
      return echeance !== undefined && echeance <= aujourdhui ? [{ ...regle, echeance }] : [];
    })
    .sort((a, b) => (a.echeance < b.echeance ? -1 : a.echeance > b.echeance ? 1 : 0))
    .map(({ famille, repondues }) => ({
      famille,
      phrases: phrasesQuiRestent(famille, repondues, aujourdhui, PHRASES_D_UNE_REVISION),
    }))
    .filter(({ phrases }) => phrases.length > 0);
  if (auBilan === undefined) return revisions;
  const { famille, repondues, faute } = auBilan;
  const phrases = phrasesQuiRestent(famille, repondues, aujourdhui, PHRASES_DU_BILAN);
  return [...revisions, { famille, phrases, faute: faute as string }];
}
