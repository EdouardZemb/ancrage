/*
 * « Heute » (M2), la séance du jour : une seule file qui mêle tout ce qui est dû aujourd'hui, quel
 * que soit le type de l'unité, puis quelques cartes neuves (`composerSeance`). Sans planning, les
 * neuves viennent du choix fait dans Karteikarten (M2-P10), et `nouvelles_par_seance` est un
 * plafond par jour (M2-P9) : le quota est ce que laissent les cartes déjà découvertes aujourd'hui,
 * où qu'elles aient été répondues, et une fois le plafond atteint « Nächste Runde » ne reprend que
 * les dues. Chaque élément se pose avec l'écran de son onglet (`questions/`), et sa réponse entre
 * au journal comme une réponse ordinaire : rien de nouveau n'est écrit. Une faute remet l'élément
 * en fin de file une fois.
 *
 * La séance vit dans l'écran du cours (`useEtatDOnglet`) : un détour par un autre onglet retrouve
 * la même question et la même file, et retient la mise à jour de l'application (`heuteEnCours`).
 * Elle se compose avant tout geste, puisque le cours s'ouvre ici : tant qu'aucune réponse n'y est
 * donnée, elle se recompose quand la liste des dues, les cartes neuves candidates ou le quota
 * changent (M2-P6) ; après la première réponse, elle ne suit plus le journal, comme une séance de
 * cartes.
 *
 * Avec un planning (M4), les cartes neuves viennent des modules ouverts, l'étape la plus récente
 * d'abord (M13-D1), sans égard au chapitre choisi dans Karteikarten (B-D2), à un rythme calculé :
 * ce que demande le but de la personne, dans la place que son temps laisse aux cartes neuves une fois
 * les révisions servies (M22, `neuvesDuJour`). Ce qui est dû reste dû (A1-D7). Le compte à rebours avant
 * l'examen se dit sur les trois écrans de l'onglet, sans lien avec le planning (A1-D8).
 *
 * À une étape de révision (M4, C-D8), la séance mêle aux dues et aux cartes neuves des révisions :
 * des éléments déjà vus des étapes ouvertes, repris à la moitié de leur intervalle, tour à tour
 * entre les étapes (`revisionsDuJour`, `avecRevisions`). Sans planning, ou à une autre étape, rien
 * ne change : même file, même clé, même hasard. Une séance entamée ne change pas de file.
 *
 * L'arrêt (M12) : dès la première réponse, un lien sous la question arrête la séance d'un seul
 * geste. Les éléments restants ne sont ni jugés ni écrits : ils restent dus et reviennent à la
 * séance suivante ; l'écran de fin dit combien, et « Nächste Runde » les reprend le jour même. Une
 * séance d'un autre jour, finie ou non, se recompose, sauf sous un verdict affiché ; le retour sur
 * la page un autre jour redessine l'écran (`surRetourUnAutreJour`, dans `useProgression`).
 *
 * Un geste, une écriture (M2-P7) : la réponse et le verdict, ou la suite et la question d'après,
 * s'écrivent d'un seul bloc.
 *
 * Les éléments rebelles (M6) : un rebelle qui a déjà une réponse aujourd'hui, dans « Heute » ou dans
 * un onglet, est écarté pour aujourd'hui, et l'onglet le retire de ses posables avant tout calcul
 * (ce qui est dû, la clé de la séance, les comptes, la composition). L'ordonnanceur, lui, ne change
 * pas : un rebelle manqué reste dû, mais « Heute » ne le repose plus (T2-D3). Un rebelle manqué
 * pendant la séance sort au lieu de revenir en fin de file ; son verdict « rebelle » se lit au geste
 * qui juge, avant que le journal ne range la réponse, et se garde jusqu'au passage à la suite.
 *
 * Le bilan dit les cartes découvertes, puis ce qui était juste du premier coup, à part de ce qui ne
 * l'a été qu'au retour (M16-D4, M16-D5). La journée finie se conclut là, sans envoyer à l'aperçu
 * (M16-D6) ; les écrans de fin proposent la suite, la fiche à remplir, sinon le plan (U2-D31,
 * `SuiteDeSeance.tsx`). L'écran sans rien à faire garde son bouton vers l'aperçu.
 *
 * L'écran de fin, ou d'arrêt, liste sous ses boutons ce que la séance a vu manqué (M16), avec la
 * réponse et l'aide. La séance le retient en mémoire : rien n'est écrit, et une ronde neuve repart
 * de rien.
 *
 * La descente (lot N2) : une carte manquée qui en emploie d'autres s'arrête sur une halte, qui propose
 * ses notions, avant la question suivante. La file a déjà avancé quand elle s'ouvre : la halte et la
 * carte d'une notion se montrent à la place de la question de tête, sans la juger. Une notion sue
 * sort de la file si elle y attendait, une notion manquée n'y change rien. Le bilan de la file ne
 * bouge pas : ces réponses s'y disent à part, et la progression les ajoute.
 *
 * La carte qui grandit (lot N3) : une notion dont la carte porte des questions pose celle de son cran, un
 * cas, une explication ou une situation neuve, et sa réponse part avec ce niveau. La question suit le
 * cran tant qu'aucun geste n'y est fait, sans dépasser celui que la séance a trouvé. Manquée à un niveau
 * haut, elle sort sans revenir. La réponse d'une explication ou d'une situation se montre en points à
 * cocher : montrés, ils tiennent la question sous les yeux comme un verdict.
 *
 * L'horizon (lot N4) : dans un cours sans planning, l'écran de fin et celui de l'arrêt proposent des
 * notions jamais vues, voisines d'une notion solide sue aujourd'hui (`Horizon.tsx`). La carte touchée se
 * pose à la place de l'écran de fin, hors de la file : le bilan ne bouge pas, sauf les cartes
 * découvertes. Manquée, elle peut ouvrir la descente ; on revient ensuite à l'écran de fin.
 *
 * Un autre appareil (H3) : ce que la personne y fait pendant la séance sort de la file, sauf la carte de
 * tête, et compte à la ligne du jour. Un appareil qui n'a jamais reçu l'historique l'attend un instant, au
 * lieu d'annoncer une journée fausse.
 *
 * « Anhören » (E1) ouvre la séance à écouter (`EcouteDeHeute`), quand le cours a des sons et que la
 * personne a déjà vu une carte.
 *
 * La portion (M20) : quand ce qui était dû ce matin dépasse l'habitude de la personne de plus d'un
 * quart, l'onglet ne propose que cette portion (`usePortionDuCours`), un ensemble fixé pour la
 * journée, sans carte neuve ni révision d'étape. Dans un cours qui a un planning et une date d'examen,
 * le temps choisi borne la journée aussi, et l'étape en cours y garde une part pour ses cartes neuves
 * (M25-D4, M25-D5), que chaque série mêle à ses révisions (M25-D7). L'écran dit alors ce qui attend, et
 * pourquoi (`JourneePleine`). La portion faite, la journée est finie ; un bouton rouvre le reste
 * (`heute/libre`, pour ce jour, perdu au rechargement). Les écrans de fin disent ce qui vient
 * (`CeQuiVient`).
 *
 * Le but et le temps par jour (M22) se règlent ici, hors d'une séance entamée (`RythmeReglages`). Une
 * petite journée se choisit avant la première réponse du jour : c'est la portion, au plafond d'une
 * séance, et « continuer » rend la journée entière. Tant qu'il reste des cartes neuves pour
 * aujourd'hui, la fin d'une séance propose la suivante (M22-D7).
 *
 * Le jour libre et la pause (M24) se règlent au même endroit (`AbsenceReglages`). Ce jour-là, l'écran le
 * dit, ne donne aucune carte neuve, et garde les révisions à qui veut en faire.
 *
 * À une étape sans carte qui sert à rattraper (M25-D1), l'écran dit avant la première réponse du jour
 * combien de cartes neuves il faut par jour, et ce qu'il en restera à l'ouverture suivante (M25-D3,
 * `EffortDuCours`) ; pas un jour libre ni un jour qui déborde, où rien ne se rattrape.
 *
 * La pose des cartes (M5-D7) : sous une carte à saisir, un lien passe la séance en cartes
 * retournées, et un autre y rend la saisie. Ce choix est un état d'onglet à part, `heute/pose`,
 * sans prédicat de séance (il ne retient pas la mise à jour) : il tient d'une série à la suivante,
 * ne touche ni le journal ni la préférence, et se perd au rechargement.
 */

import { Fragment } from 'preact';
import { useCallback, useMemo, useRef, useState } from 'preact/hooks';
import { estTiree, type UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { QuestionDeCarte } from '../../../domaine/contenu/modele.js';
import type { CoursPrepare } from '../../../domaine/cours/prepare.js';
import { estAEcouter } from '../../../domaine/ecoute/seance.js';
import { type Hasard, uniquesPar } from '../../../domaine/hasard.js';
import { MODE_DE_SERIE, type ModeDeReponse } from '../../../domaine/journal/evenement.js';
import type { NiveauHaut } from '../../../domaine/niveaux.js';
import {
  type EtatUnite,
  etatDe,
  reponsesParJour,
  serie,
} from '../../../domaine/progression/etat.js';
import {
  type Cran,
  cransDesNotions,
  notionsMontees,
  questionDuCran,
} from '../../../domaine/progression/niveaux.js';
import { reponduesLe } from '../../../domaine/progression/rebelles.js';
import {
  avecLaManquee,
  ecoutees,
  estEcoutee,
  faitesAilleurs,
  reponsesDuJour,
} from '../../../domaine/seances/ailleurs.js';
import { saisieJuste } from '../../../domaine/seances/feuilles.js';
import {
  apresReponseDuJour,
  arreterLaSeance,
  bilanDuJour,
  cartesNeuves,
  composerSeance,
  duesDuJour,
  type Posable,
  parEcheance,
  posablesDuCours,
  type SeanceDuJour,
  sansLaNotionSue,
  sansLesEcartes,
  sansLesFaitesAilleurs,
  TAILLE_DE_SEANCE,
} from '../../../domaine/seances/heute.js';
import { pointsDeDepart } from '../../../domaine/seances/horizon.js';
import { joursAvantExamen } from '../../../domaine/seances/planning.js';
import { pretestDuJour } from '../../../domaine/seances/pretest.js';
import { optionsQcm } from '../../../domaine/seances/quiz.js';
import { avecRevisions, revisionsDuJour } from '../../../domaine/seances/revisions.js';
import { optionsDuPoint } from '../../../domaine/seances/schemas.js';
import { etapeEnCours, modulesDesPosables } from '../../../domaine/seances/semestre.js';
import { InvitationAInstaller } from '../../InvitationAInstaller.js';
import { LigneDesCompteurs, type OffreDAnnuler, sansOffre, useAnnulation } from '../annulation.js';
import {
  accueillirLeRetour,
  assourdirLeCours,
  ligneDExamen,
  ligneDeSerie,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import {
  apresUneFaute,
  apresUneNotion,
  SANS_DESCENTE,
  type SuiviDeDescente,
} from '../descente-en-cours.js';
import {
  avecRepondu,
  CLE_REBELLES_REPONDUS,
  ecartesDuMoment,
  type RebellesRepondus,
} from '../ecartes-du-jour.js';
import { EcouteDeHeute } from '../ecoute/EcouteDeHeute.js';
import { ReglageDeLaReponse } from '../ecoute/EntendreLaCarte.js';
import { usePreparation } from '../ecoute/oreille-du-cours.js';
import type { BilanGarde } from '../musique/SerieDeNotes.js';
import { SerieDifferee } from '../musique/SerieDifferee.js';
import { debutAVenir, useLeRestePeutAttendre, usePlanningDuCours } from '../planning-du-cours.js';
import { useNeuvesDuCours, usePortionDuCours } from '../portion-du-cours.js';
import { BilanDeDescente, EcranDeDescente } from '../questions/EcranDeDescente.js';
import { LigneDElement } from '../questions/LigneDElement.js';
import {
  QuestionAChoix,
  type QuestionDeChoix,
  questionDeLElement,
} from '../questions/QuestionAChoix.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte, QuestionCarte } from '../questions/QuestionCarte.js';
import { QuestionDExercice, type ReponseDExercice } from '../questions/QuestionDExercice.js';
import { QuestionDeSchema, type TacheDeSchema } from '../questions/QuestionDeSchema.js';
import { QuestionHaute, uniteDeLaQuestion } from '../questions/QuestionHaute.js';
import { QuestionMot, type TacheDeMot, tacheDeMot } from '../questions/QuestionMot.js';
import {
  etapeDuJourEnCours,
  heuteEnCours,
  pointsMontres,
  pretestEnCours,
} from '../seances-en-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';
import { AbsenceReglages } from './AbsenceReglages.js';
import { CeQuiVient, EffortDuCours, useEtapeARattraper } from './CeQuiVient.js';
import { ChapitreFini, chapitreSuivant } from './ChapitreSuivant.js';
import {
  AnnonceDesEtapes,
  EtapeDeLaJournee,
  EtapeProposee,
  type EtatDeLEtape,
  etapePerimee,
  SemaineFinie,
  useSuiteDuJour,
} from './EtapesDuJour.js';
import { ExamenDePalierDuJour } from './ExamenDePalier.js';
import { CarteDeLHorizon, Horizon, type SuiviDeLHorizon } from './Horizon.js';
import { JourneePleine } from './JourneePleine.js';
import {
  demarrerPretest,
  type EtatDuPretest,
  OffreDePretest,
  PretestDeHeute,
} from './PretestDeHeute.js';
import { RythmeReglages } from './RythmeReglages.js';
import { FinDePortion, SuiteDeSeance } from './SuiteDeSeance.js';

/**
 * L'état de la question de tête, selon le genre de l'élément posé. `haute` est la question du cran d'une
 * notion montée (N3-D10) ; sans elle, la carte demande sa définition.
 */
export type QuestionDeTete =
  | {
      genre: 'carte';
      etat: EtatDeCarte;
      haute?: QuestionDeCarte;
      /** Une inverse à portées se pose par choix, ses options tirées une fois (MU1-D15). */
      choix?: QuestionDeChoix;
      /** Le bilan d'une série de notes finie et rangée ; la série en cours n'est pas ici (MU2-D10). */
      serie?: BilanGarde;
    }
  | { genre: 'mot'; tache: TacheDeMot }
  | { genre: 'point'; tache: TacheDeSchema }
  | { genre: 'exercice'; reponse: ReponseDExercice | null }
  | { genre: 'fermee'; question: QuestionDeChoix };

/**
 * La séance en cours. `cle` dit de quoi elle est issue : le jour, les dues, les cartes neuves
 * candidates, le quota et, s'il y en a, les révisions (`cleDuJour`). `question`
 * est `null` quand la file est vide ; `repondue` est le verdict de la question de tête, tant que sa
 * suite n'est pas donnée.
 */
export interface EtatDeHeute {
  cle: string;
  seance: SeanceDuJour;
  question: QuestionDeTete | null;
  repondue: boolean | null;
  /** Les révisions retenues par la séance (C-D12) ; absent sans révision. */
  revisions?: readonly string[];
  /** Les cartes neuves de la séance ; à l'arrêt, celles qui ont reçu une réponse (M16-D5). */
  neuves?: readonly string[];
  /**
   * Vrai si l'élément de tête était rebelle au geste qui l'a jugé, avant que le journal ne range sa
   * réponse (T2-D3) ; absent tant que la tête n'est pas jugée.
   */
  rebelle?: boolean;
  /**
   * Le nombre d'éléments que l'arrêt a laissés dans la file (M12-D2) ; absent hors arrêt, et quand
   * l'arrêt n'en laisse aucun. `composer()` ne le pose jamais.
   */
  arretee?: number;
  /**
   * Ce qu'un autre appareil avait déjà fait quand la séance s'est composée, ou quand la carte a été manquée
   * ici (H3-D3) ; absent si rien.
   */
  ailleurs?: readonly string[];
  /** Les réponses du jour d'un autre appareil quand la séance s'est composée (H3-D4) ; absent si aucune. */
  dAilleurs?: number;
  /** Les réponses du jour jugées ici à l'écoute quand la séance s'est composée (M31-D5) ; absent si aucune. */
  aLEcoute?: number;
  /** Le cran où la séance a trouvé chaque notion qui a des questions (N3-D13). */
  crans?: Readonly<Record<string, Cran>>;
  /** Les questions d'un niveau haut manquées, telles qu'elles ont été posées (N3-D13). */
  hautes?: Readonly<Record<string, QuestionDeCarte>>;
  /** La descente et ce qu'elle a compté (lot N2) ; absent tant que la séance n'en a ouvert aucune. */
  descente?: SuiviDeDescente;
  /** La carte d'une notion proposée et les réponses données là (lot N4) ; absent tant qu'on n'en a touché aucune. */
  horizon?: SuiviDeLHorizon;
  /** La dernière réponse, qui peut encore s'annuler (U4-D7) ; absente dès qu'un geste la fait tomber. */
  annulable?: OffreDeHeute;
  /**
   * L'état est revenu par une annulation, sa réponse encore à redonner : il compte comme un geste, et
   * la séance ne se recompose pas sous la carte (U4-D8).
   */
  revenue?: true;
}

/**
 * Ce que rend une annulation dans « Heute » : l'état d'avant la réponse, et ce que la séance garde à
 * côté de lui (U4-D6).
 */
interface OffreDeHeute extends OffreDAnnuler<EtatDeHeute> {
  /** L'élément répondu, et s'il comptait parmi les réussis de la séance avant cette réponse. */
  id: string;
  reussi: boolean;
  repondus: RebellesRepondus;
  retournees: boolean;
}

/** L'état tel que la réponse qui vient le laisse : ni l'offre d'avant, ni la carte revenue. */
function apresLaReponse(etat: EtatDeHeute): EtatDeHeute {
  const { revenue: _redonnee, ...reste } = sansOffre(etat);
  return reste;
}

/** Un seul tableau vide : les propositions ne se refont pas à chaque rendu. */
const AUCUNE_NEUVE: readonly string[] = [];

/** Une séance qui n'a rien trouvé de fait sur un autre appareil. */
const RIEN_AILLEURS: readonly string[] = [];

/** Et un seul tableau sans départ, hors d'un écran de fin. */
const AUCUNE_NOTION: readonly UniteDeCarte[] = [];

/**
 * La séance recomposée le même jour garde en tête l'élément déjà à l'écran, et sa question telle quelle,
 * s'il y est toujours (H3-D4) : les réponses d'un autre appareil arrivent parfois sous une carte retournée
 * ou une réponse à moitié tapée. Une carte pas touchée laisse sinon la place, aux dues par exemple.
 */
function avecLaMemeTete(neuve: EtatDeHeute, ancienne: EtatDeHeute): EtatDeHeute {
  const { file } = neuve.seance;
  const tete = ancienne.seance.file[0];
  const { question } = ancienne;
  const retournee = question?.genre === 'carte' && question.etat !== ETAT_DE_CARTE_NEUF;
  if (tete === undefined || (!retournee && neuve.dAilleurs === ancienne.dAilleurs)) return neuve;
  // Le même contenu, pas seulement le même identifiant : un cours neuf refait la question.
  const contenu = Object.values(tete);
  const gardee = file.find((posable) => Object.values(posable).every((v, n) => v === contenu[n]));
  if (gardee === undefined) return neuve;
  return {
    ...neuve,
    seance: { ...neuve.seance, file: [gardee, ...file.filter((posable) => posable !== gardee)] },
    question,
  };
}

/** Une séance où aucune notion proposée n'a été touchée. */
const SANS_HORIZON: SuiviDeLHorizon = { posee: null, reponses: 0, montrees: [] };

/**
 * Un verdict est affiché sur la question de tête (M12-D3, M12-D5) : la tête est jugée et attend sa
 * suite, ou c'est une carte à saisir vérifiée, dont la réponse n'est rangée qu'à « Weiter ». Une réponse
 * montrée en points attend la sienne de même (N3-D11). Une explication ouverte, ou lue sous une carte
 * pas encore jugée, retient la carte aussi : on y revient (N5-D11).
 */
export function verdictAffiche(etat: Pick<EtatDeHeute, 'question' | 'repondue'>): boolean {
  const { question, repondue } = etat;
  if (repondue !== null) return true;
  return (
    question?.genre === 'carte' &&
    (question.etat.verdict !== null ||
      question.etat.mecanisme !== undefined ||
      pointsMontres(question))
  );
}

/**
 * La question du cran d'une notion, si elle est montée (N3-D10). Montée depuis que la séance l'a
 * trouvée à `crans`, dans un autre onglet, elle garde ce jour-là la question d'alors.
 */
function hauteDe(
  unite: UniteDeCarte,
  etats: ReadonlyMap<string, EtatUnite>,
  crans: EtatDeHeute['crans'],
): QuestionDeCarte | undefined {
  const notion = etats.get(unite.id)?.notion;
  return notion && questionDuCran(notion, unite.questions ?? [], crans?.[unite.id]);
}

/**
 * La clé d'une séance : le jour, les identifiants des dues du moment, ceux des cartes neuves
 * candidates, puis le quota du jour (M2-P6, M2-P9, B-D7). Le rythme y entre par ces candidates et
 * ce quota. Une carte neuve répondue ailleurs, ou un changement de chapitre dans Karteikarten sans
 * planning, change la clé, comme une due. Les révisions s'y ajoutent en cinquième part, seulement
 * quand il y en a (C-D12) : sans révision, la clé est celle d'avant.
 */
export function cleDuJour(
  aujourdhui: string,
  dues: readonly Posable[],
  neuves: readonly Posable[],
  quota: number,
  revisions: readonly Posable[] = [],
): string {
  const ids = (liste: readonly Posable[]) => liste.map(({ id }) => id).join(',');
  const base = `${aujourdhui}|${ids(dues)}|${ids(neuves)}|${quota}`;
  return revisions.length === 0 ? base : `${base}|${ids(revisions)}`;
}

/**
 * La question d'un élément qu'on pose, ses propositions tirées (M2-P4) : un mot se décompose ou se
 * bâtit au hasard, un point se nomme parmi quatre propositions, une notion pose la question de son
 * cran. `null` pour une file vide.
 */
export function questionDe(
  tete: Posable | undefined,
  cours: CoursPrepare,
  hasard: Hasard,
  etats: ReadonlyMap<string, EtatUnite>,
  crans?: EtatDeHeute['crans'],
): QuestionDeTete | null {
  if (tete === undefined) return null;
  switch (tete.genre) {
    case 'carte': {
      if (tete.unite.portees !== undefined) {
        return {
          genre: 'carte',
          etat: ETAT_DE_CARTE_NEUF,
          choix: {
            id: tete.unite.id,
            reponse: tete.unite.reponse,
            enonce: { type: 'carte', unite: tete.unite },
            options: optionsQcm(tete.unite, [], cours.index, hasard),
            choisie: null,
          },
        };
      }
      const haute = hauteDe(tete.unite, etats, crans);
      return {
        genre: 'carte',
        etat: ETAT_DE_CARTE_NEUF,
        ...(haute === undefined ? {} : { haute }),
      };
    }
    case 'mot': {
      const module = cours.morphologie;
      // Un mot ne vient que du module de morphologie du cours.
      if (module === undefined) throw new Error(`Mot sans module de morphologie : ${tete.id}`);
      const mode = hasard() < 0.5 ? 'zerlegen' : 'bilden';
      return { genre: 'mot', tache: tacheDeMot(tete.mot, mode, module, hasard) };
    }
    case 'point':
      return {
        genre: 'point',
        tache: {
          cible: tete.rang,
          options: optionsDuPoint(tete.schema, tete.rang, hasard),
          choisi: null,
        },
      };
    case 'exercice':
      return { genre: 'exercice', reponse: null };
    case 'fermee':
      return { genre: 'fermee', question: questionDeLElement(tete.element, hasard) };
  }
}

export function Heute() {
  const {
    cours,
    t,
    langueDeLaPersonne,
    etats,
    evenements,
    aujourdhui,
    appareil,
    historiqueAttendu,
    enregistrer,
    finDeSeance,
    preferences,
    hasard,
    aller,
    useEtatDOnglet,
    rebelles,
    ecartes: ecartesDuJournal,
    joursLibres,
    absence,
    prendreLeContenuNeuf,
  } = useCours();
  // Les rebelles auxquels l'onglet a fait répondre aujourd'hui : gardés avec leur jour, dans la
  // mémoire de l'onglet, pour que la séance ne les repose pas même si la réponse n'est pas au journal.
  const [repondus, setRepondus] = useEtatDOnglet<RebellesRepondus>(CLE_REBELLES_REPONDUS, () => ({
    jour: aujourdhui,
    ids: [],
  }));
  const ecartes = useMemo(
    () => ecartesDuMoment(ecartesDuJournal, repondus, aujourdhui),
    [ecartesDuJournal, repondus, aujourdhui],
  );
  // Tous les posables, et ceux de « Heute » : sans les écartés, avant tout calcul (T2-D3).
  const tous = useMemo(() => posablesDuCours(cours), [cours]);
  const posables = useMemo(() => sansLesEcartes(tous, ecartes), [tous, ecartes]);
  const toutesLesDues = useMemo(
    () => duesDuJour(posables, etats, aujourdhui),
    [posables, etats, aujourdhui],
  );
  // La portion du jour (M20-D3), tant que la personne n'a pas choisi de continuer au-delà.
  const { jours, portion, gardees, enRetard, capacite, courte, choisirCourte } =
    usePortionDuCours();
  const [libre, setLibre] = useEtatDOnglet<string | null>('heute/libre', () => null);
  const dues = useMemo(
    () =>
      portion === undefined || libre === aujourdhui
        ? toutesLesDues
        : toutesLesDues.filter(({ id }) => portion.has(id)),
    [toutesLesDues, portion, libre, aujourdhui],
  );
  const reste = toutesLesDues.length - dues.length;
  // La journée déborde, tant que tout ce qui est dû n'est pas fait : ni rattrapage ni révision d'étape
  // (M20-D4), et, des cartes neuves, la seule part gardée à l'étape en cours (M25-D5).
  const deborde = portion !== undefined && toutesLesDues.length > 0;
  // Le planning ne règle que les cartes neuves : ce qui est dû reste dû (A1-D7).
  const { planning, depart, examen } = usePlanningDuCours();
  const restePeutAttendre = useLeRestePeutAttendre();
  // Les cartes neuves du jour et leur quota (M2-P9, M22-D1 à M22-D4), et celles que le but laisse de
  // côté.
  const { candidates, quota, melees, aCote } = useNeuvesDuCours(
    posables,
    capacite,
    deborde ? gardees : undefined,
  );
  const etapeARattraper = useEtapeARattraper();
  // Les révisions du jour (C-D8 à C-D10) : vides hors d'une étape de révision, et sans planning.
  // Elles relisent le journal : elles ne se refont que si le journal, le jour ou le cours changent.
  const modules = useMemo(() => modulesDesPosables(cours), [cours]);
  const revisions = useMemo(
    () =>
      planning === undefined || deborde
        ? []
        : // Elle garde les posables entiers : son compte des éléments répondus ne doit pas baisser.
          sansLesEcartes(
            revisionsDuJour(
              tous,
              modules,
              { etats, evenements, aujourdhui },
              { planning, depart, examen },
            ),
            ecartes,
          ),
    [deborde, tous, modules, etats, evenements, aujourdhui, planning, depart, examen, ecartes],
  );
  // Le titre de l'étape de révision en cours, pour dire la raison des révisions (C-D13).
  const etapeDeRevision = useMemo(() => {
    if (planning === undefined) return undefined;
    const courante = etapeEnCours({ planning, depart, examen }, aujourdhui);
    return courante?.genre === 'revision' ? courante.titre : undefined;
  }, [planning, depart, examen, aujourdhui]);
  const cle = cleDuJour(aujourdhui, dues, candidates, quota, revisions);
  // Le pré-test que le jour propose (B-D11) : il se dérive du journal, du planning et du jour.
  const propose = useMemo(
    () =>
      planning === undefined
        ? undefined
        : pretestDuJour(planning, depart, aujourdhui, cours.unites, etats, evenements),
    [planning, depart, aujourdhui, cours, etats, evenements],
  );

  // Ce que la personne fait aujourd'hui sur un autre appareil (H3) : la ligne du jour le compte dès qu'il
  // arrive, et la séance ne le repose pas.
  const duJourMeme = useMemo(
    () => reponsesDuJour(evenements, aujourdhui),
    [evenements, aujourdhui],
  );
  const dAilleurs = duJourMeme.filter((e) => e.appareil !== appareil).length;
  const aLEcoute = duJourMeme.filter((e) => e.appareil === appareil && estEcoutee(e)).length;
  // Une carte jugée à l'écoute là-bas compte aussi, même manquée : elle revient demain (M31-D5).
  const faitesLaBas = useMemo(
    () => [
      ...new Set([
        ...faitesAilleurs(duJourMeme, appareil, etats, aujourdhui),
        ...ecoutees(duJourMeme, appareil),
      ]),
    ],
    [duJourMeme, appareil, etats, aujourdhui],
  );

  // Les éléments que la séance en cours a réussis : le journal ne les montre qu'une fois rangés,
  // et l'écran de fin ne les compte plus parmi les dues. Une séance neuve repart d'un ensemble vide.
  const reussis = useRef(new Set<string>());
  const composer = (): EtatDeHeute => {
    reussis.current = new Set();
    // Sans planning, une carte neuve vient après celles qu'elle emploie, quand il y a le choix (N4-D8).
    const liens = planning === undefined ? cours.unites : undefined;
    const composee = composerSeance(
      dues,
      etats,
      aujourdhui,
      { candidates, quota, melees, liens },
      hasard,
    );
    // Sans révision, `avecRevisions` n'est pas appelé : même séance, mêmes tirages (C-D11).
    const seance =
      revisions.length === 0 ? composee : avecRevisions(composee, revisions, etats, hasard, melees);
    // Les révisions que la séance a retenues : celles qu'elle ajoute à la file composée.
    const avant = new Set(composee.file.map(({ id }) => id));
    const retenues = seance.file.filter(({ id }) => !avant.has(id)).map(({ id }) => id);
    const crans = cransDesNotions(
      seance.file.flatMap((posable) => (posable.genre === 'carte' ? [posable.unite] : [])),
      etats,
    );
    return {
      cle,
      seance,
      question: questionDe(seance.file[0], cours, hasard, etats, crans),
      repondue: null,
      ...(Object.keys(crans).length === 0 ? {} : { crans }),
      ...(faitesLaBas.length === 0 ? {} : { ailleurs: faitesLaBas }),
      ...(dAilleurs === 0 ? {} : { dAilleurs }),
      ...(aLEcoute === 0 ? {} : { aLEcoute }),
      neuves: cartesNeuves(seance.file, etats).map(({ id }) => id),
      ...(retenues.length === 0 ? {} : { revisions: retenues }),
    };
  };
  const [courante, setCourante] = useEtatDOnglet<EtatDeHeute>('heute', composer, heuteEnCours);
  // Le pré-test commencé : une sous-clé de la séance, qui reste gardée telle quelle (B-D16).
  const [pretest, setPretest] = useEtatDOnglet<EtatDuPretest | null>(
    'heute/pretest',
    () => null,
    pretestEnCours,
  );
  // L'étape ouverte d'un cours de langue (LG5), une autre sous-clé de la séance.
  const [etapeOuverte, setEtapeOuverte] = useEtatDOnglet<EtatDeLEtape | null>(
    'heute/etape',
    () => null,
    etapeDuJourEnCours,
  );
  // Les réponses du jour données avant cette séance, dans cet onglet ou ailleurs : le compte de la
  // ligne ne repart pas de zéro après un rechargement (U1, partie D). Il suit le journal tant que
  // la séance n'a jugé aucune réponse, puis c'est elle qui compte.
  const parJour = useMemo(() => reponsesParJour(evenements), [evenements]);
  const reponduCeJour = parJour.get(aujourdhui) ?? 0;
  // Celles d'un autre appareil se comptent à part : elles peuvent arriver en pleine séance (H3-D5).
  const reponduIci = reponduCeJour - dAilleurs;
  const [deja, setDeja] = useEtatDOnglet<number>('heute/deja', () => reponduIci);
  if (
    courante.seance.faites === 0 &&
    !verdictAffiche(courante) &&
    // Arrêtée sans réponse, elle compte elle-même celles d'une notion proposée (N4-D7).
    courante.horizon === undefined &&
    deja !== reponduIci
  ) {
    setDeja(reponduIci);
  }
  // La pose des cartes de la séance : à part d'elle, tenue d'une série à la suivante, sans toucher
  // la préférence, perdue au rechargement (M5-D7). Vrai : les cartes se retournent.
  const [retournees, setRetournees] = useEtatDOnglet<boolean>('heute/pose', () => false);
  // Un pré-test terminé ne survit pas à l'onglet : au montage, son écran de fin est déjà vu et
  // l'état se vide ; un pré-test en cours, lui, revient tel quel (B-D16).
  const aMonter = useRef(true);
  const auMontage = aMonter.current;
  aMonter.current = false;
  let pretestCourant = pretest;
  if (auMontage) {
    if (pretest !== null && pretest.rang >= pretest.questions.length) {
      pretestCourant = null;
      setPretest(null);
    }
  }
  // La séance à écouter (E1), à la place de la séance du jour, qui reste gardée. Quitter l'onglet
  // l'arrête : son état n'est qu'ici.
  const [ecoute, setEcoute] = useState(false);
  // Les dues ou les cartes neuves ont changé avant le premier geste, ou la séance est d'un autre jour
  // (une application restée ouverte la nuit), finie ou non, sans verdict affiché (M12-D5) : on
  // recompose. Un verdict affiché reste sous les yeux jusqu'à sa suite.
  // Un détour par un autre onglet fait tomber l'offre d'annuler (U4-D7).
  let etat = auMontage ? sansOffre(courante) : courante;
  // Une carte à saisir vérifiée est déjà un geste : son verdict reste sous les yeux.
  // L'arrêt aussi, même sur les points d'une première question, qui ne rangent rien (N3-D11).
  const avantLePremierGeste =
    courante.seance.faites === 0 &&
    !verdictAffiche(courante) &&
    courante.arretee === undefined &&
    courante.revenue === undefined;
  // Une descente ouverte se finit, elle aussi, avant de changer de jour (N2-D9).
  const dUnAutreJour =
    !courante.cle.startsWith(`${aujourdhui}|`) &&
    !verdictAffiche(courante) &&
    (courante.descente?.ouverte ?? null) === null &&
    // Ni la carte d'une notion proposée (N4-D7).
    (courante.horizon?.posee ?? null) === null;
  if (dUnAutreJour) etat = composer();
  else if (courante.cle !== cle && avantLePremierGeste) {
    etat = avecLaMemeTete(composer(), courante);
  }
  // Des cartes jugées à l'écoute en pleine série : la série repart sans elles, et la ligne du jour les compte
  // (M31-D5). Un écran de fin reste ce qu'il est.
  const revientDeLEcoute =
    !ecoute &&
    etat.seance.file.length > 0 &&
    (etat.descente?.ouverte ?? null) === null &&
    (etat.aLEcoute ?? 0) !== aLEcoute;
  if (revientDeLEcoute) etat = composer();
  // Tant qu'aucun geste n'y est fait, la question de tête suit le cran : une définition manquée en
  // descendant, ou dans un autre onglet, remplace la question d'un niveau haut (N3-D10).
  if (
    etat.question?.genre === 'carte' &&
    etat.question.etat === ETAT_DE_CARTE_NEUF &&
    etat.seance.file[0]?.genre === 'carte' &&
    hauteDe(etat.seance.file[0].unite, etats, etat.crans)?.id !== etat.question.haute?.id
  ) {
    const { file } = etat.seance;
    etat = { ...etat, question: questionDe(file[0], cours, hasard, etats, etat.crans) };
  }
  // Ce qui a été fait sur un autre appareil depuis le début de la séance sort de la file, sauf la tête
  // (H3-D3, H3-D4). Une carte neuve sortie ainsi n'a pas été découverte ici, à moins d'y avoir été vue.
  const sansElles = sansLesFaitesAilleurs(etat.seance, faitesLaBas, etat.ailleurs ?? RIEN_AILLEURS);
  if (sansElles !== etat.seance) {
    const vues = new Set([
      ...sansElles.file.map(({ id }) => id),
      ...sansElles.manques,
      ...(etat.descente?.revues ?? []),
    ]);
    const sorties = new Set(etat.seance.file.map(({ id }) => id).filter((id) => !vues.has(id)));
    etat = {
      ...etat,
      seance: sansElles,
      ...(etat.neuves && { neuves: etat.neuves.filter((id) => !sorties.has(id)) }),
    };
  }
  if (etat !== courante) setCourante(etat);

  const { seance, question, repondue, descente = SANS_DESCENTE, horizon = SANS_HORIZON } = etat;
  const tete = seance.file[0];
  usePreparation(seance.file.flatMap((p) => (p.genre === 'carte' ? [p.unite] : [])));
  /** La question d'un niveau haut que pose la tête ; absente pour une définition. */
  const haute = question?.genre === 'carte' ? question.haute : undefined;
  /** La tête est une carte tirée : elle se pose en série de notes (lot MU2). */
  const tiree = tete?.genre === 'carte' && estTiree(tete.unite);

  const versLEcoute = cours.cours.sons === true && posables.some((p) => estAEcouter(p, etats)) && (
    <button
      type="button"
      class="ghost"
      onClick={() => {
        setCourante(sansOffre(etat));
        setEcoute(true);
      }}
    >
      {t.ecoute_ouvrir}
    </button>
  );

  // La dernière réponse enregistrée : la synchronisation attend qu'elle soit rangée.
  const rangement = useRef<Promise<boolean>>(Promise.resolve(true));
  /** Range la réponse, et rend l'offre de l'annuler, qui ne vaut que pour une carte (U4-D5). */
  const ranger = (
    id: string,
    juste: boolean,
    mode: ModeDeReponse,
    niveau?: NiveauHaut,
    vitesse?: number,
  ): OffreDeHeute => {
    const rangee =
      vitesse !== undefined
        ? enregistrer(id, juste, mode, undefined, vitesse)
        : niveau === undefined
          ? enregistrer(id, juste, mode)
          : enregistrer(id, juste, mode, niveau);
    rangement.current = rangee;
    const reussi = reussis.current.has(id);
    // Le journal ne la montre qu'une fois rangée : l'écran de fin ne compte plus cet élément dû.
    // Réussi dans la file, il peut être manqué ensuite en descendant : il est dû de nouveau (N2-D7).
    // Manqué à un niveau haut, il attend demain (N3-D6) ; une série manquée aussi (MU2-D7).
    if (juste || niveau !== undefined || vitesse !== undefined) reussis.current.add(id);
    else reussis.current.delete(id);
    return { rangee, avant: sansOffre(etat), id, reussi, repondus, retournees };
  };
  const { bouton: annuler } = useAnnulation(etat.annulable, (offre) => {
    if (offre.reussi) reussis.current.add(offre.id);
    else reussis.current.delete(offre.id);
    setRepondus(offre.repondus);
    setRetournees(offre.retournees);
    setCourante({ ...offre.avant, revenue: true });
  });
  const finir = (suivante: SeanceDuJour) => {
    if (suivante.file.length > 0) return;
    void rangement.current.then(() => finDeSeance());
    // L'écran de fin arrive sous le doigt : un second toucher n'y annule rien, et n'y relance rien.
    assourdirLeCours();
  };

  /**
   * L'état après la question de tête, juste ou non : la file avance, la question d'après se tire.
   * `sansRetour` : la tête était rebelle, ou posée à un niveau haut ; manquée, elle sort sans revenir
   * (T2-D3, N3-D6). Une carte manquée peut ouvrir la descente : la séance ne finit alors qu'à sa
   * sortie (N2-D9).
   */
  const avancer = (juste: boolean, sansRetour: boolean): EtatDeHeute => {
    const suivante = apresReponseDuJour(seance, juste, sansRetour);
    const suivi =
      !juste && tete?.genre === 'carte'
        ? apresUneFaute(descente, tete.unite, { unites: cours.unites, etats, ecartes }, haute)
        : descente;
    if (suivi.ouverte === null) finir(suivante);
    const { rebelle: _verdict, ...base } = apresLaReponse(etat);
    return {
      ...base,
      seance: suivante,
      question: questionDe(suivante.file[0], cours, hasard, etats, etat.crans),
      repondue: null,
      ...(juste || tete === undefined || !faitesLaBas.includes(tete.id)
        ? {}
        : { ailleurs: avecLaManquee(etat.ailleurs ?? RIEN_AILLEURS, faitesLaBas, tete.id) }),
      ...(juste || haute === undefined || tete === undefined
        ? {}
        : { hautes: { ...etat.hautes, [tete.id]: haute } }),
      ...(suivi === SANS_DESCENTE ? {} : { descente: suivi }),
    };
  };
  /** La réponse à une notion de la descente : une réponse ordinaire, à part de la file (N2-D6). */
  const repondreALaNotion = (notion: UniteDeCarte, juste: boolean) => {
    const { id } = notion;
    const annulable = ranger(id, juste, 'retournee');
    if (rebelles.has(id)) setRepondus(avecRepondu(repondus, id, aujourdhui));
    const suite = juste ? sansLaNotionSue(seance, id) : seance;
    const decouverte = etatDe(etats, id).boite === 0 && !(etat.neuves ?? []).includes(id);
    setCourante({
      ...apresLaReponse(etat),
      annulable,
      seance: suite,
      // Sue, la notion pouvait être la question d'après, déjà tirée.
      question:
        suite.file[0] === tete
          ? question
          : questionDe(suite.file[0], cours, hasard, etats, etat.crans),
      // Hors de la file, elle peut monter aussi : son cran d'avant la réponse se retient (N3-D13).
      crans: { ...cransDesNotions([notion], etats), ...etat.crans },
      ...(decouverte ? { neuves: [...(etat.neuves ?? []), id] } : {}),
      descente: apresUneNotion(descente, id, juste, { unites: cours.unites, etats, ecartes }),
    });
  };
  /**
   * La réponse à une notion proposée : une réponse ordinaire, à part de la file, déjà vide (N4-D6).
   * Manquée, elle peut ouvrir la descente, qui synchronisera à sa sortie.
   */
  const repondreALHorizon = (notion: UniteDeCarte, juste: boolean) => {
    const annulable = ranger(notion.id, juste, 'retournee');
    const suivi = juste
      ? descente
      : apresUneFaute(descente, notion, { unites: cours.unites, etats, ecartes });
    if (suivi.ouverte === null) finir(seance);
    setCourante({
      ...apresLaReponse(etat),
      annulable,
      neuves: [...(etat.neuves ?? []), notion.id],
      horizon: { ...horizon, posee: null, reponses: horizon.reponses + 1 },
      ...(suivi === SANS_DESCENTE ? {} : { descente: suivi }),
    });
  };
  // Un geste de plus sur la question de tête, sans la juger.
  const poser = (suivante: QuestionDeTete) => setCourante({ ...etat, question: suivante });
  // Le geste qui juge la question de tête : elle, son verdict et l'enregistrement d'un bloc.
  const juger = (suivante: QuestionDeTete, juste: boolean, mode: ModeDeReponse) => {
    if (tete === undefined || repondue !== null) return;
    // Rebelle ou non se lit ici, avant d'écrire : la réponse du moment ne change pas ce verdict.
    const estRebelle = rebelles.has(tete.id);
    setCourante({
      ...apresLaReponse(etat),
      question: suivante,
      repondue: juste,
      rebelle: estRebelle,
    });
    ranger(tete.id, juste, mode);
    if (estRebelle) setRepondus(avecRepondu(repondus, tete.id, aujourdhui));
  };
  // La suite, une fois la question jugée.
  const suivante = () => {
    if (repondue !== null) setCourante(avancer(repondue, etat.rebelle === true));
  };
  const encore = () => {
    if (!prendreLeContenuNeuf()) setCourante(composer());
  };
  // Au-delà de la petite journée, puis de la portion : les dues changent au rendu suivant, et la
  // séance, sans geste, se recompose avec elles.
  const continuer = () => {
    if (courte) choisirCourte(false);
    else setLibre(aujourdhui);
    setCourante(composer());
  };

  /**
   * L'arrêt de la séance (M12-D3), d'un seul geste : une carte à saisir dont le verdict est affiché
   * est d'abord rangée, comme « Weiter » l'aurait fait ; une tête jugée compte sa réponse ; les
   * éléments restants sortent de la file sans rien écrire, et la synchronisation part une fois.
   */
  const arreter = () => {
    if (tete === undefined) return;
    // Le verdict « rebelle » de la tête, lu comme au geste qui juge (T2-D3).
    // Une série rangée ne revient pas le jour même (MU2-D7) : elle sort de la file comme à « Weiter ».
    const rebelle = tiree || (repondue === null ? rebelles.has(tete.id) : etat.rebelle === true);
    let juste = repondue;
    if (juste === null && question?.genre === 'carte' && question.etat.verdict !== null) {
      juste = question.etat.verdict.juste;
      ranger(tete.id, juste, 'saisie');
      if (rebelle) setRepondus(avecRepondu(repondus, tete.id, aujourdhui));
    }
    const apres = juste === null ? seance : apresReponseDuJour(seance, juste, rebelle);
    const arretee = arreterLaSeance(apres);
    finir(arretee);
    // Une carte neuve encore dans la file sans avoir été manquée, ni revue en descendant, n'a pas
    // été vue.
    const vues = new Set([...apres.manques, ...descente.revues]);
    const pasVues = new Set(apres.file.filter(({ id }) => !vues.has(id)).map(({ id }) => id));
    const { rebelle: _verdict, arretee: _laisses, ...base } = apresLaReponse(etat);
    setCourante({
      ...base,
      seance: arretee,
      question: null,
      repondue: null,
      neuves: (etat.neuves ?? []).filter((id) => !pasVues.has(id)),
      ...(apres.file.length === 0 ? {} : { arretee: apres.file.length }),
    });
  };

  // Le jour est libre ou de pause (M24) : l'écran le dit, et laisse réviser.
  const jourLibre = joursLibres(aujourdhui);
  const enPause = absence.pause !== null && absence.pause.du <= aujourdhui ? absence.pause : null;
  const annonce = jourLibre && (
    <p>
      {enPause !== null && enPause.au >= aujourdhui
        ? formater(t.heute_pause, { datum: formatsDuCours(cours.cours.langue).date(enPause.au) })
        : t.heute_libre}
    </p>
  );
  // La journée sert à rattraper, et l'écran le dit en tête avant la première réponse du jour
  // (M25-D3) : pas un jour libre ni un jour qui déborde, où elle ne rattrape rien, ni avant une
  // série suivante, dont l'écran de fin vient de le dire. Le journal ne se relit qu'à une telle
  // étape, et hors d'une série entamée.
  const rattrapageEnTete =
    etapeARattraper &&
    !deborde &&
    !jourLibre &&
    avantLePremierGeste &&
    reponduesLe(evenements, aujourdhui).size === 0;
  const neuves = cartesNeuves(seance.file, etats).length;
  // Les révisions encore dans la file et pas dues : une révision manquée est due (C-D13).
  const duesDuMoment = new Set(dues.map(({ id }) => id));
  const revisionsRetenues = new Set(etat.revisions);
  const aRafraichir = seance.file.filter(
    ({ id }) => revisionsRetenues.has(id) && !duesDuMoment.has(id),
  ).length;
  const compteARebours = ligneDExamen(joursAvantExamen(examen, aujourdhui), t);
  // La ligne du jour : les réponses de la descente y comptent, la file n'en sait rien (N2-D8).
  const faites = deja + dAilleurs + seance.faites + descente.reponses + horizon.reponses;
  // Les jours de suite, comptés comme dans l'aperçu et la progression, jours libres compris : les
  // trois écrans de fin les disent sous leur titre (U2-D28). Le journal ne montre une réponse qu'une
  // fois rangée : celles que la séance vient de juger comptent déjà pour aujourd'hui.
  const joursDeSuite = ligneDeSerie(
    serie(
      faites > 0 && reponduCeJour === 0 ? new Map(parJour).set(aujourdhui, faites) : parJour,
      aujourdhui,
      joursLibres,
    ),
    t,
  );
  // Le lien vers la liste de Fortschritt, quand il y a des rebelles (T2-D11).
  const lienDesRebelles =
    rebelles.size > 0 ? (
      <p class="muted">
        <button type="button" class="linkbtn" onClick={() => aller('progression')}>
          {formater(t.heute_rebelles, { n: rebelles.size })}
        </button>
      </p>
    ) : null;
  // À l'écran de fin : les dues que la séance n'a pas déjà réussies, le journal pouvant être en retard.
  const restantes = dues.filter(({ id }) => !reussis.current.has(id)).length;
  // Et les cartes neuves que la journée donnera encore, une fois ôtées celles de la séance.
  // Arrêtée, la séance les laisse aux jours suivants.
  const deLaSeance = etat.neuves;
  const arretee = etat.arretee !== undefined;
  const { neuvesRestantes, toutesVues, prevues, duJour } = useMemo(() => {
    const vues = new Set(deLaSeance);
    const pasVues = candidates.filter(({ id }) => !vues.has(id));
    const encoreNeuves = pasVues.slice(0, quota);
    return {
      neuvesRestantes: encoreNeuves.length,
      toutesVues: pasVues.length === 0,
      prevues: arretee ? [] : encoreNeuves,
      // Avant le premier geste, la journée donnera aussi celles de la séance.
      duJour: candidates.slice(0, quota),
    };
  }, [candidates, quota, deLaSeance, arretee]);

  // Les étapes de la journée (LG5-D9, LG5-D10) : sur un écran de fin sans carte à faire, hormis celles
  // déjà répondues aujourd'hui, ou pour les annoncer avant la première réponse. Jamais pendant une série,
  // un jour qui déborde, un jour libre ou une petite journée.
  const finie = tete === undefined || question === null;
  const aAnnoncer = !finie && avantLePremierGeste && duJourMeme.length === 0;
  const resteDesCartes = () => {
    if (deborde || jourLibre || courte || arretee) return undefined;
    if (aAnnoncer) return dues.length + duJour.length;
    if (!finie || neuvesRestantes > 0) return undefined;
    const vues = new Set(duJourMeme.map(({ unite }) => unite));
    return dues.some(({ id }) => !reussis.current.has(id) && !vues.has(id)) ? undefined : 0;
  };
  const suiteDuJour = useSuiteDuJour(resteDesCartes(), jours);

  // Les notions voisines ne se proposent que là où une carte neuve peut venir, et où aucun planning ne
  // règle l'ordre (N4-D4) ; une petite journée n'en propose pas. Le journal ne se relit pour elles que
  // sur un écran de fin, une fois par état, la carte de l'une d'elles comprise (N4-D5).
  const proposer =
    (tete === undefined || question === null) &&
    (seance.faites > 0 || arretee) &&
    planning === undefined &&
    !deborde &&
    !jourLibre &&
    !courte;
  const departs = useMemo(
    () => (proposer ? pointsDeDepart(cours.unites, etats, evenements, aujourdhui) : AUCUNE_NOTION),
    [proposer, cours, etats, evenements, aujourdhui],
  );
  // De retour d'une notion proposée, le focus va au titre, jamais à un bouton, et l'écran n'écoute pas
  // un second toucher (N4-D9). Un détour par un autre onglet n'est pas un tel retour.
  const revientDUneNotion = useRef(false);
  if (horizon.posee !== null || (etat.horizon !== undefined && descente.ouverte !== null)) {
    revientDUneNotion.current = true;
  } else if (tete !== undefined) {
    revientDUneNotion.current = false;
  }
  const accueillir = useCallback((titre: HTMLElement | null) => {
    if (titre === null || !revientDUneNotion.current) return;
    revientDUneNotion.current = false;
    accueillirLeRetour(titre);
  }, []);

  if (historiqueAttendu && avantLePremierGeste) {
    return (
      <section>
        <p class="muted" role="status">
          {t.heute_historique}
        </p>
      </section>
    );
  }
  if (ecoute) {
    // Ce que la série pose d'abord, puis le reste de la journée, comme la série suivante le prendrait.
    const duJour = [
      ...seance.file.filter(({ id }) => duesDuMoment.has(id)),
      ...[...dues].sort(parEcheance(etats)),
    ];
    return (
      <EcouteDeHeute
        posables={posables}
        duJour={uniquesPar(duJour, ({ id }) => id)}
        fermer={() => setEcoute(false)}
      />
    );
  }
  if (pretestCourant !== null) {
    return <PretestDeHeute etat={pretestCourant} changer={setPretest} />;
  }

  if (etapeOuverte !== null && !etapePerimee(etapeOuverte, aujourdhui)) {
    return <EtapeDeLaJournee etat={etapeOuverte} changer={setEtapeOuverte} />;
  }

  // Les morceaux de la ligne du jour, après la progression : chacun est insécable. Après la
  // progression, la ligne ne se coupe donc qu'à un « · », sans laisser un mot seul (U2-D12).
  const morceauxDuCompte = [
    ...formater(t.heute_compte, { dues: dues.length, neues: neuves }).split(' · '),
    ...(aRafraichir > 0 ? [formater(t.heute_revisions, { n: aRafraichir })] : []),
  ];
  const ligneDuJour = (
    <span class="progressline">
      <strong>{formater(t.heute_progression, { faites, restantes: seance.file.length })}</strong>
      {morceauxDuCompte.map((morceau) => (
        <Fragment key={morceau}>
          {' · '}
          <span class="morceau">{morceau}</span>
        </Fragment>
      ))}
    </span>
  );
  const avance = (
    <progress class="avance" aria-hidden="true" max={faites + seance.file.length} value={faites} />
  );

  if (descente.ouverte !== null) {
    return (
      <section>
        <div class="controls">
          <LigneDesCompteurs bouton={descente.ouverte.carte.mecanisme !== 'ouvert' && annuler}>
            {ligneDuJour}
          </LigneDesCompteurs>
        </div>
        {avance}
        <EcranDeDescente
          ouverte={descente.ouverte}
          onChemin={(ouverte) => {
            if (ouverte === null) finir(seance);
            setCourante({ ...etat, descente: { ...descente, ouverte } });
          }}
          onReponse={repondreALaNotion}
        />
      </section>
    );
  }

  if (horizon.posee !== null) {
    const { posee } = horizon;
    return (
      <CarteDeLHorizon
        key={posee.notion.id}
        posee={posee}
        onEtat={(carte) =>
          setCourante({ ...etat, horizon: { ...horizon, posee: { ...posee, carte } } })
        }
        onReponse={repondreALHorizon}
        revenir={() => setCourante({ ...etat, horizon: { ...horizon, posee: null } })}
      />
    );
  }

  // L'offre : jamais en pleine séance, avant le premier geste, ou quand la file est vide (B-D14).
  const offre =
    propose !== undefined && (tete === undefined || question === null || avantLePremierGeste) ? (
      <OffreDePretest
        etape={propose.etape.titre}
        commencer={() => {
          setCourante(sansOffre(etat));
          setPretest(demarrerPretest(propose, cours, hasard));
        }}
      />
    ) : null;

  if (tete === undefined || question === null) {
    const { elements, premiers, repris } = bilanDuJour(seance);
    const apprises = etat.neuves?.length ?? 0;
    // Ce qui a été découvert, puis ce qui était su du premier coup et au retour (M16-D4, M16-D5).
    const decouvertes = apprises > 0 && (
      <p class="muted">
        {apprises === 1 ? t.heute_neues_1 : formater(t.heute_neues_n, { n: apprises })}
      </p>
    );
    const resultat = [
      ...(elements > 0 ? [formater(t.heute_resultat, { justes: premiers, faites: elements })] : []),
      ...(repris > 0 ? [formater(t.heute_repris, { n: repris })] : []),
    ].join(' ');
    // La portion est faite, et il reste des révisions : la journée est finie, continuer reste possible.
    const portionFaite =
      (reste > 0 || courte) && restantes + neuvesRestantes === 0 && etat.arretee === undefined;
    // Le bouton de la suite est le bouton plein de l'écran, sauf si l'offre de pré-test en porte un.
    const suitePleine = offre === null;
    const finDePortion = portionFaite && (
      <FinDePortion reste={reste} plein={suitePleine} continuer={continuer} />
    );
    // Avant la première étape, l'écran vide dit quand le programme commence.
    const debut = debutAVenir(planning && { planning, depart, examen }, aujourdhui);
    // Sans planning, les cartes neuves viennent du chapitre choisi : fini, il laisse sa place au suivant.
    const suivant =
      planning === undefined && quota > 0 && reste + restantes === 0 && toutesVues
        ? chapitreSuivant({ cours, etats, preferences })
        : undefined;
    const chapitreFini = suivant !== undefined && (
      <ChapitreFini suivant={suivant} continuer={encore} />
    );
    // Un rebelle manqué, écarté pour aujourd'hui, reste dû : il revient demain. Arrêtée, la séance
    // laisse aussi à demain ce qui restait de la portion.
    const ecartesDus = duesDuJour(tous, etats, aujourdhui).length - toutesLesDues.length;
    const pourDemain = reste + ecartesDus + (etat.arretee === undefined ? 0 : restantes);
    // `tous`, et non `posables` : un rebelle manqué est déjà écarté pour aujourd'hui.
    const manques = seance.manques
      .flatMap((id) => tous.filter((p) => p.id === id))
      .map((posable) => {
        const manquee = etat.hautes?.[posable.id];
        return posable.genre === 'carte' && manquee !== undefined
          ? { ...posable, unite: uniteDeLaQuestion(posable.unite, manquee) }
          : posable;
      });
    const montees = notionsMontees(etat.crans ?? {}, etats);
    const voisines = proposer && (
      <Horizon
        departs={departs}
        neuves={etat.neuves ?? AUCUNE_NEUVE}
        montrees={horizon.montrees}
        onChoix={(posee, montrees) =>
          setCourante({ ...sansOffre(etat), horizon: { ...horizon, posee, montrees } })
        }
      />
    );
    // Un texte à lire peut remplacer des cartes neuves, sauf un jour libre et une petite journée (M32-D2).
    const enEchange = jourLibre || courte ? undefined : { neuves: neuvesRestantes, jours };
    // L'étape suivante d'un cours de langue prend la place de la suite, et son bouton plein.
    const etapeSuivante = suiteDuJour?.etapes[0];
    const proposee = etapeSuivante !== undefined && (
      <EtapeProposee
        etape={etapeSuivante}
        plein={suitePleine}
        commencer={(suivant) => {
          setCourante(sansOffre(etat));
          setEtapeOuverte(suivant);
        }}
      />
    );
    // Après une règle ou un dialogue, l'écran vide est une fin de journée : la fiche y a son tour (LG5-D10).
    const etapesFaites = suiteDuJour !== undefined && duJourMeme.length > 0;
    const versLApercu = (
      <>
        {chapitreFini || <p class="muted">{t.heute_rien_suite}</p>}
        <div class="controls">
          <button
            type="button"
            class={chapitreFini ? 'ghost' : 'primary'}
            onClick={() => aller('apercu')}
          >
            {t.heute_vers_apercu}
          </button>
        </div>
      </>
    );
    const titre = { tabIndex: -1, ref: accueillir };
    // Une suite possible parmi les autres, dans la carte de fin et après son bouton plein.
    const versLEcouteEnFin = versLEcoute && <div class="controls">{versLEcoute}</div>;
    const niveauxMontes = montees > 0 && (
      <p class="muted">
        {montees === 1 ? t.niveau_montee_1 : formater(t.niveau_montee_n, { n: montees })}
      </p>
    );
    return (
      <section>
        {offre}
        {annonce}
        <ExamenDePalierDuJour />
        {etat.arretee !== undefined ? (
          <div class="done">
            <h2 {...titre}>{t.heute_arretee}</h2>
            {joursDeSuite}
            {compteARebours}
            {decouvertes}
            <p class="muted">
              {resultat && `${resultat} `}
              {etat.arretee === 1
                ? t.heute_laisses_1
                : formater(t.heute_laisses_n, { n: etat.arretee })}
            </p>
            {niveauxMontes}
            <BilanDeDescente revues={descente.revues} />
            {annuler}
            <div class="controls">
              <button type="button" class="primary" onClick={encore}>
                {t.heute_encore}
              </button>
            </div>
            {voisines}
            <SuiteDeSeance plein={false} enEchange={enEchange} />
            {versLEcouteEnFin}
            {lienDesRebelles}
          </div>
        ) : seance.faites > 0 ? (
          <div class="done">
            <h2 {...titre}>{t.heute_fin}</h2>
            {joursDeSuite}
            {compteARebours}
            {decouvertes}
            <p class="muted">
              {resultat}
              {restantes > 0 && ` ${formater(t.heute_reste, { n: restantes })}`}
              {neuvesRestantes > 0 && ` ${formater(t.heute_reste_neues, { n: neuvesRestantes })}`}
            </p>
            {niveauxMontes}
            <BilanDeDescente revues={descente.revues} />
            {annuler}
            {proposee ||
              (restantes + neuvesRestantes > 0 ? (
                <>
                  <div class="controls">
                    <button type="button" class="primary" onClick={encore}>
                      {t.heute_encore}
                    </button>
                  </div>
                  {voisines}
                  <SuiteDeSeance plein={false} enEchange={enEchange} />
                </>
              ) : (
                finDePortion || (
                  <>
                    {chapitreFini || <p class="muted">{t.heute_fertig}</p>}
                    <SemaineFinie suite={suiteDuJour} />
                    {voisines}
                    <SuiteDeSeance
                      plein={suitePleine && !chapitreFini}
                      sinon={<p class="muted">{t.heute_rien_suite}</p>}
                      enEchange={enEchange}
                    />
                  </>
                )
              ))}
            {versLEcouteEnFin}
            {lienDesRebelles}
          </div>
        ) : portionFaite ? (
          <div class="done">
            <h2>{t.heute_fin}</h2>
            {joursDeSuite}
            {compteARebours}
            {finDePortion}
            {versLEcouteEnFin}
            {lienDesRebelles}
          </div>
        ) : (
          <div class="done">
            <h2>{t.heute_rien}</h2>
            {compteARebours}
            {debut !== undefined && (
              <p>
                {formater(t.heute_programme_a_venir, {
                  plan: t.onglet_planning,
                  datum: formatsDuCours(cours.cours.langue).date(debut),
                })}
              </p>
            )}
            {proposee || (
              <>
                <SemaineFinie suite={suiteDuJour} />
                {etapesFaites ? (
                  <>
                    <p class="muted">{t.heute_fertig}</p>
                    <SuiteDeSeance plein={suitePleine} sinon={versLApercu} enEchange={enEchange} />
                  </>
                ) : (
                  versLApercu
                )}
              </>
            )}
            {versLEcouteEnFin}
            {lienDesRebelles}
          </div>
        )}
        {manques.length > 0 && (
          <>
            <h3>{t.heute_manques}</h3>
            <ul class="rebelles">
              {manques.map((posable) => (
                <LigneDElement key={posable.id} posable={posable} />
              ))}
            </ul>
          </>
        )}
        {evenements.length > 0 && <CeQuiVient jours={jours} reste={pourDemain} prevues={prevues} />}
        <RythmeReglages
          jours={jours}
          aCote={neuvesRestantes === 0 ? aCote : 0}
          neuves={neuvesRestantes}
          dues={restantes}
        />
        <AbsenceReglages />
        {/* Tout en bas, et seulement après une séance faite dans la page : l'écran de la portion
            faite paraît dès l'ouverture, il n'invite à rien (U2-D29). */}
        {(etat.arretee !== undefined || seance.faites > 0) && (
          <InvitationAInstaller langue={langueDeLaPersonne} />
        )}
      </section>
    );
  }

  // Une petite journée se propose avant la première réponse du jour, si la journée en compte plus.
  const courtePossible =
    !courte &&
    !jourLibre &&
    dues.length + Math.min(quota, candidates.length) > TAILLE_DE_SEANCE &&
    reponduesLe(evenements, aujourdhui).size === 0;

  // Le verdict « rebelle » de la tête : lu au geste qui juge une fois jugée, d'après le journal avant.
  const rebelleDeTete = repondue === null ? rebelles.has(tete.id) : etat.rebelle === true;

  // Le lien de pose, sous une carte qui se tape (une inverse, ou une carte à extrait, MU1-D14) : de la saisie aux cartes retournées tant qu'aucun
  // verdict n'est affiché, et en retour tant que la carte n'est pas retournée. Chaque lien a sa
  // `key` : Preact ne réutilise pas le bouton d'un geste à l'autre, qui garderait le focus, et
  // Espace n'irait plus à la carte.
  const lienDePose =
    tete.genre === 'carte' &&
    question.genre === 'carte' &&
    question.choix === undefined &&
    !tiree &&
    (tete.unite.sens === 'inverse' || tete.unite.musique !== undefined) &&
    preferences.cartes.saisie ? (
      !retournees && question.etat.verdict === null ? (
        <button key="retourner" type="button" class="linkbtn" onClick={() => setRetournees(true)}>
          {t.heute_retourner}
        </button>
      ) : retournees && !question.etat.retournee ? (
        <button key="saisir" type="button" class="linkbtn" onClick={() => setRetournees(false)}>
          {t.heute_saisir}
        </button>
      ) : null
    ) : null;

  // Une explication ouverte est seule sous la ligne du jour (N5-D10) : le reste se tait, sans quitter sa
  // place, et la question n'est pas remontée.
  const lit = question.genre === 'carte' && question.etat.mecanisme === 'ouvert';
  const lienDEcoute = !lit && versLEcoute;

  return (
    <section>
      {/* L'accueil, avant la toute première réponse (M13-D6) : le journal le dit, rien n'est gardé. */}
      {evenements.length === 0 && avantLePremierGeste && (
        <p>
          {t.heute_willkommen}
          {planning !== undefined &&
            ` ${formater(t.heute_willkommen_plan, { plan: t.onglet_planning })}`}
        </p>
      )}
      {!lit && offre}
      {avantLePremierGeste && annonce}
      {avantLePremierGeste && <ExamenDePalierDuJour />}
      {courte && avantLePremierGeste && (
        <p>
          {restePeutAttendre ? t.heute_courte_ja_warten : t.heute_courte_ja}{' '}
          <button type="button" class="linkbtn" onClick={() => choisirCourte(false)}>
            {t.heute_courte_non}
          </button>
        </p>
      )}
      {reste > 0 && !courte && !jourLibre && avantLePremierGeste && (
        <JourneePleine
          jours={jours}
          reste={reste}
          prevues={duJour}
          enRetard={enRetard}
          gardees={gardees}
        />
      )}
      {suiteDuJour !== undefined && <AnnonceDesEtapes suite={suiteDuJour} />}
      {rattrapageEnTete && <EffortDuCours jours={jours} reste={reste} prevues={duJour} />}
      <div class="controls">
        <LigneDesCompteurs bouton={!lit && annuler}>{ligneDuJour}</LigneDesCompteurs>
        {!lit && compteARebours}
        {lienDEcoute}
      </div>
      {avance}
      {!lit && aRafraichir > 0 && etapeDeRevision !== undefined && (
        <p class="muted">{formater(t.heute_revision, { etape: etapeDeRevision })}</p>
      )}
      {tete.genre === 'carte' && question.genre === 'carte' && tiree && (
        <SerieDifferee
          key={tete.id}
          unite={tete.unite}
          bilan={question.serie ?? null}
          onFinie={(bilan) => {
            if (repondue !== null) return;
            // La série finie est rangée aussitôt : quitter l'écran du bilan ne la perd pas.
            const annulable = ranger(tete.id, bilan.juste, MODE_DE_SERIE, undefined, bilan.vitesse);
            setCourante({
              ...apresLaReponse(etat),
              question: { ...question, serie: bilan },
              repondue: bilan.juste,
              annulable,
            });
          }}
          // Manquée, elle ne revient pas le jour même (MU2-D7).
          onSuivante={() => {
            if (repondue !== null) setCourante(avancer(repondue, true));
          }}
        />
      )}
      {tete.genre === 'carte' && question.genre === 'carte' && !tiree && haute !== undefined && (
        <QuestionHaute
          key={haute.id}
          unite={tete.unite}
          question={haute}
          etat={question.etat}
          onEtat={(suite) => poser({ genre: 'carte', etat: suite, haute })}
          rebelle={rebelleDeTete}
          onReponse={(juste, mode) => {
            const annulable = ranger(tete.id, juste, mode, haute.niveau);
            if (rebelleDeTete) setRepondus(avecRepondu(repondus, tete.id, aujourdhui));
            // Manquée, elle ne repasse pas : sa réponse vient d'être lue.
            setCourante({ ...avancer(juste, true), annulable });
          }}
        />
      )}
      {tete.genre === 'carte' &&
        question.genre === 'carte' &&
        !tiree &&
        question.choix !== undefined && (
          <QuestionAChoix
            question={question.choix}
            libelleSuivante={t.suivante}
            onChoix={(i, juste, mode) =>
              juger(
                { ...question, choix: { ...(question.choix as QuestionDeChoix), choisie: i } },
                juste,
                mode,
              )
            }
            onSuivante={suivante}
            rebelle={rebelleDeTete}
            aide={tete.unite.aide}
          />
        )}
      {tete.genre === 'carte' &&
        question.genre === 'carte' &&
        question.choix === undefined &&
        !tiree &&
        haute === undefined && (
          <QuestionCarte
            unite={tete.unite}
            niveau={tete.unite.questions === undefined ? undefined : 'retenir'}
            saisie={preferences.cartes.saisie && !retournees}
            etat={question.etat}
            onEtat={(suite) => poser({ genre: 'carte', etat: suite })}
            rebelle={rebelleDeTete}
            onReponse={(juste, mode) => {
              // Réponse et suite ne font qu'un geste : la file avance dans la même écriture.
              const annulable = ranger(tete.id, juste, mode);
              if (rebelleDeTete) setRepondus(avecRepondu(repondus, tete.id, aujourdhui));
              setCourante({ ...avancer(juste, rebelleDeTete), annulable });
            }}
          />
        )}
      {tete.genre === 'carte' && question.genre === 'carte' && lienDePose !== null && (
        <p class="muted">{lienDePose}</p>
      )}
      {tete.genre === 'mot' && question.genre === 'mot' && cours.morphologie !== undefined && (
        <QuestionMot
          module={cours.morphologie}
          tache={question.tache}
          onTache={(suite, jugement) =>
            jugement === undefined
              ? poser({ genre: 'mot', tache: suite })
              : juger({ genre: 'mot', tache: suite }, jugement.juste, jugement.mode)
          }
          onSuivante={suivante}
          libelleSuivante={t.suivante}
          rebelle={rebelleDeTete}
        />
      )}
      {tete.genre === 'point' && question.genre === 'point' && (
        <QuestionDeSchema
          schema={tete.schema}
          mode="benennen"
          tache={question.tache}
          repondre={(j, mode) =>
            juger(
              { genre: 'point', tache: { ...question.tache, choisi: j } },
              j === question.tache.cible,
              mode,
            )
          }
          suivante={suivante}
          rebelle={rebelleDeTete}
          aide={tete.schema.note}
        />
      )}
      {tete.genre === 'exercice' && question.genre === 'exercice' && (
        <QuestionDExercice
          famille={tete.famille}
          exercice={tete.exercice}
          juger={tete.phrase && saisieJuste.bind(null, tete.phrase)}
          reponse={question.reponse}
          onReponse={(reponse, mode) => juger({ genre: 'exercice', reponse }, reponse.juste, mode)}
          onSuivante={suivante}
          rebelle={rebelleDeTete}
        />
      )}
      {tete.genre === 'fermee' && question.genre === 'fermee' && (
        <QuestionAChoix
          question={question.question}
          libelleSuivante={t.suivante}
          onChoix={(i, juste, mode) =>
            juger({ genre: 'fermee', question: { ...question.question, choisie: i } }, juste, mode)
          }
          onSuivante={suivante}
          rebelle={rebelleDeTete}
          aide={
            tete.element.genre === 'vrai-faux' ? tete.element.affirmation.correction : undefined
          }
          qcm={tete.element.genre === 'qcm' ? tete.element.question : undefined}
        />
      )}
      {(seance.faites > 0 || verdictAffiche(etat)) && !lit && (
        <p class="muted">
          <button type="button" class="linkbtn" onClick={arreter}>
            {t.heute_arreter}
          </button>{' '}
          {t.heute_arreter_suite}
        </p>
      )}
      {avantLePremierGeste && (
        <>
          {courtePossible && (
            <p class="muted">
              <button type="button" class="linkbtn" onClick={() => choisirCourte(true)}>
                {formater(t.heute_courte, { n: TAILLE_DE_SEANCE })}
              </button>
            </p>
          )}
          <RythmeReglages jours={jours} aCote={0} neuves={duJour.length} dues={dues.length} />
          <ReglageDeLaReponse />
          {/* La ligne du rattrapage, en tête, tient lieu de celle-ci. */}
          <AbsenceReglages>
            {!rattrapageEnTete && (
              <EffortDuCours
                jours={jours}
                reste={jourLibre ? toutesLesDues.length : reste}
                prevues={duJour}
              />
            )}
          </AbsenceReglages>
        </>
      )}
    </section>
  );
}
