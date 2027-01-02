/*
 * Les étapes de la journée dans « Heute » (lot LG5), dans un cours de langue seulement : une fois les
 * cartes faites, et tant qu'il reste du temps, l'écran de fin propose la règle de la semaine, le dialogue,
 * puis une chose à dire. La règle et la chose à dire se font ici, à la place de la séance du jour ; le
 * dialogue s'ouvre dans son onglet, et son bilan ramène ici.
 *
 * Tout se dérive du journal (LG5-D4) : quitter une étape ne perd que la question posée, et elle se propose
 * de nouveau avec ce qui lui reste. Seuls « Passer » et « Arrêter » se gardent, avec leur jour, dans les
 * préférences de l'appareil.
 */
import { type ComponentChild, Fragment } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { lireLangueApprise } from '../../../domaine/cartes/phrases.js';
import type { QuestionOuverte } from '../../../domaine/contenu/modele.js';
import type { Hasard } from '../../../domaine/hasard.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import {
  type EtapeDuJour,
  etapesDuJour,
  etapesQuiTiennent,
  type QuestionDeRegle,
  secondesDuJour,
} from '../../../domaine/seances/etapes-du-jour.js';
import { saisieJuste } from '../../../domaine/seances/feuilles.js';
import {
  type JourActif,
  SECONDES_SUPPOSEES,
  secondesParElement,
} from '../../../domaine/seances/portion.js';
import { etapeEnCours } from '../../../domaine/seances/semestre.js';
import { assourdirLeCours } from '../composants-cours.js';
import { CLE_DIALOGUE_DU_JOUR, CLE_TEXTES, useCours } from '../contexte-cours.js';
import { Dire } from '../ecoute/EntendreLaCarte.js';
import { usePlanningLu } from '../planning-du-cours.js';
import type { Preferences } from '../preferences.js';
import {
  QuestionAChoix,
  type QuestionDeChoix,
  questionDeLElement,
} from '../questions/QuestionAChoix.js';
import { QuestionDExercice, type ReponseDExercice } from '../questions/QuestionDExercice.js';
import { Signaler } from '../questions/Signaler.js';
import { formater } from '../textes-cours.js';

/** En dessous, l'écran ne dit pas que la semaine n'a plus rien à proposer. */
const RESTE_A_DIRE_S = 300;
/** Le temps de parole d'une question ouverte, qui n'a pas de modèle sonore pour le mesurer. */
const PAROLE_S = 60;

const enMinutes = (secondes: number): number => Math.max(1, Math.round(secondes / 60));

/** Ce que la journée propose après les cartes. */
export interface SuiteDuJour {
  /** Les étapes qui tiennent, dans leur ordre. */
  etapes: readonly EtapeDuJour[];
  /** Les minutes des cartes qui restent et de ces étapes ; absent sans temps choisi (LG5-D9). */
  minutes?: number;
  /** Les minutes qui restent quand la semaine n'a plus rien à proposer ; absent sinon. */
  vides?: number;
}

/**
 * Les étapes à proposer après `cartes` cartes encore à faire. Rien n'est calculé sans `cartes`, pendant une
 * série, ni hors d'un cours de langue à planning.
 */
export function useSuiteDuJour(
  cartes: number | undefined,
  jours: readonly JourActif[],
): SuiteDuJour | undefined {
  const { cours, evenements, aujourdhui, preferences } = useCours();
  const lu = usePlanningLu();
  const { temps } = preferences.rythme;
  const { journee } = preferences;
  return useMemo(() => {
    if (cartes === undefined || lu === undefined) return undefined;
    if (lireLangueApprise(cours.cours.langueApprise) === undefined) return undefined;
    if (etapeEnCours(lu, aujourdhui) === undefined) return undefined;
    const refus = journee.jour === aujourdhui ? journee : undefined;
    if (refus?.arretee) return undefined;
    const rythme = secondesParElement(jours) ?? SECONDES_SUPPOSEES;
    const toutes = etapesDuJour(cours, lu, { evenements, aujourdhui }, rythme);
    const voulues = toutes.filter(({ genre }) => !refus?.passees.includes(genre));
    if (temps === null) return { etapes: voulues };
    const desCartes = cartes * rythme;
    const reste = temps * 60 - desCartes - secondesDuJour(cours, evenements, aujourdhui, rythme);
    const etapes = etapesQuiTiennent(voulues, reste);
    const total = etapes.reduce((somme, { secondes }) => somme + secondes, desCartes);
    return {
      etapes,
      minutes: enMinutes(total),
      ...(toutes.length === 0 && reste >= RESTE_A_DIRE_S ? { vides: Math.floor(reste / 60) } : {}),
    };
  }, [cartes, cours, evenements, aujourdhui, lu, temps, jours, journee]);
}

/** Avant la première réponse du jour : ce qui vient après les cartes, et la durée du tout (LG5-D9). */
export function AnnonceDesEtapes({ suite }: { suite: SuiteDuJour }) {
  const { t } = useCours();
  const { etapes, minutes } = suite;
  if (etapes.length === 0) return null;
  const noms = etapes.map(({ genre }) => t[`etape_${genre}`]).join(', ');
  return (
    <p class="muted">
      {formater(t.etapes_annonce, { etapes: noms })}
      {minutes !== undefined && ` ${formater(t.etapes_annonce_min, { min: minutes })}`}
    </p>
  );
}

/** La semaine n'a plus rien à proposer, et il reste du temps : l'écran le dit tel quel. */
export function SemaineFinie({ suite }: { suite: SuiteDuJour | undefined }) {
  const { t } = useCours();
  if (suite?.vides === undefined) return null;
  return <p class="muted">{formater(t.etapes_finies, { min: suite.vides })}</p>;
}

/** L'étape proposée : sa durée, son bouton plein, « Passer » et « Arrêter pour aujourd'hui ». */
export function EtapeProposee(props: {
  etape: EtapeDuJour;
  plein: boolean;
  /** Ouvre la règle ou la chose à dire, ici ; le dialogue s'ouvre dans son onglet. */
  commencer(etat: EtatDeLEtape): void;
}) {
  const { etape, plein, commencer } = props;
  const contexte = useCours();
  const { t, aujourdhui, preferences, changerPreferences, hasard, aller } = contexte;
  const [, setDuJour] = contexte.useEtatDOnglet<number | null>(CLE_DIALOGUE_DU_JOUR, () => null);
  const min = enMinutes(etape.secondes);
  const refuser = (arretee: boolean) => {
    const { jour, passees } = preferences.journee;
    const journee: Preferences['journee'] = {
      jour: aujourdhui,
      passees: [...(jour === aujourdhui ? passees : []), etape.genre],
      arretee,
    };
    changerPreferences({ ...preferences, journee });
  };
  /** Un texte commencé se reprend : en ouvrir un autre l'effacerait, et fini, il est celui de la semaine. */
  const ecouter = (rang: number) => {
    const { textes } = preferences;
    if (contexte.seanceSousCle(CLE_TEXTES)) {
      setDuJour(textes.indice);
    } else {
      // Le bilan d'une lecture d'avant laisse la place au texte, depuis son début.
      contexte.oublierEtatDOnglet(CLE_TEXTES);
      setDuJour(rang);
      changerPreferences({ ...preferences, textes: { ...textes, indice: rang } });
    }
    aller('textes');
  };
  const { phrase, mot, ouvrir } = (() => {
    switch (etape.genre) {
      case 'regle':
        return {
          phrase: formater(t.etape_regle_proposee, { n: etape.questions.length, min }),
          mot: t.etape_regle_ouvrir,
          ouvrir: () => commencer({ jour: aujourdhui, ...regleCommencee(etape.questions, hasard) }),
        };
      case 'dialogue':
        return {
          phrase: formater(t.etape_dialogue_propose, { titre: etape.texte.titre, min }),
          mot: t.etape_dialogue_ouvrir,
          ouvrir: () => ecouter(etape.rang),
        };
      case 'parler':
        return {
          phrase: formater(t.etape_parler_proposee, { min }),
          mot: t.etape_parler_ouvrir,
          ouvrir: () =>
            commencer({
              jour: aujourdhui,
              genre: 'parler',
              question: etape.question,
              montree: false,
            }),
        };
    }
  })();
  return (
    <>
      <p>{phrase}</p>
      <div class="controls">
        <button type="button" class={plein ? 'primary' : 'ghost'} onClick={ouvrir}>
          {mot}
        </button>
        <button type="button" class="linkbtn" onClick={() => refuser(false)}>
          {t.etape_passer}
        </button>
        <button type="button" class="linkbtn" onClick={() => refuser(true)}>
          {t.heute_arreter}
        </button>
      </div>
    </>
  );
}

/** Une question de la file : `reprise`, manquée une fois, revient à la fin et sort ensuite. */
type QuestionEnFile = QuestionDeRegle & { reprise?: true };

type QuestionPosee =
  | { genre: 'exercice'; reponse: ReponseDExercice | null }
  | { genre: 'fermee'; question: QuestionDeChoix };

/** La règle commencée : sa file, la question posée et son verdict. */
interface RegleEnCours {
  genre: 'regle';
  file: readonly QuestionEnFile[];
  /** La dernière explication lue. */
  lue?: string;
  question: QuestionPosee | null;
  repondue: boolean | null;
  faites: number;
}

/**
 * L'étape ouverte à la place de la séance du jour : un détour par un autre onglet la retrouve. `jour` : celui
 * où elle s'est ouverte.
 */
export type EtatDeLEtape = { jour: string } & (
  | RegleEnCours
  | { genre: 'parler'; question: QuestionOuverte; montree: boolean }
);

/** Vrai si l'étape est d'un jour passé : elle se ferme, une fois lu ce qu'elle montre déjà. */
export function etapePerimee(etat: EtatDeLEtape, aujourdhui: string): boolean {
  const lue = etat.genre === 'regle' ? etat.repondue === null : !etat.montree;
  return etat.jour !== aujourdhui && lue;
}

/** La question de tête, ses options tirées ; `null` au bout de la file. */
function poserLaTete(file: readonly QuestionEnFile[], hasard: Hasard): QuestionPosee | null {
  const posable = file[0]?.posable;
  if (posable === undefined) return null;
  return posable.genre === 'fermee'
    ? { genre: 'fermee', question: questionDeLElement(posable.element, hasard) }
    : { genre: 'exercice', reponse: null };
}

function regleCommencee(file: readonly QuestionDeRegle[], hasard: Hasard): RegleEnCours {
  return { genre: 'regle', file, question: poserLaTete(file, hasard), repondue: null, faites: 0 };
}

/** L'étape ouverte, à la place de la séance du jour ; `changer(null)` y revient. */
export function EtapeDeLaJournee(props: {
  etat: EtatDeLEtape;
  changer(suivant: EtatDeLEtape | null): void;
}) {
  const { etat, changer } = props;
  return etat.genre === 'regle' ? (
    <RegleDeLaSemaine etat={etat} changer={changer} />
  ) : (
    <ChoseADire etat={etat} changer={changer} />
  );
}

/** Range une réponse, et rend la fin de l'étape : la synchronisation attend la dernière rangée. */
function useRangement(changer: (suivant: null) => void) {
  const { enregistrer, finDeSeance } = useCours();
  const rangement = useRef<Promise<boolean>>(Promise.resolve(true));
  return {
    ranger: (id: string, juste: boolean, mode: ModeDeReponse) => {
      rangement.current = enregistrer(id, juste, mode);
    },
    finir: () => {
      void rangement.current.then(() => finDeSeance());
      // L'écran de la journée arrive sous le doigt : un second toucher n'y ouvre rien.
      assourdirLeCours();
      changer(null);
    },
  };
}

function CadreDEtape(props: { titre: string; quitter(): void; children: ComponentChild }) {
  const { t } = useCours();
  return (
    <section>
      <div class="controls">
        <span class="progressline">{props.titre}</span>
        <button type="button" class="ghost" onClick={props.quitter}>
          {t.heute_pretest_zurueck}
        </button>
      </div>
      {props.children}
    </section>
  );
}

function RegleDeLaSemaine(props: {
  etat: Extract<EtatDeLEtape, { genre: 'regle' }>;
  changer(suivant: EtatDeLEtape | null): void;
}) {
  const { etat, changer } = props;
  const { t, hasard } = useCours();
  const { ranger, finir } = useRangement(changer);
  const { file, question, repondue, faites } = etat;
  const tete = file[0];
  if (tete === undefined || question === null) return null;
  const { posable, explication } = tete;

  const juger = (posee: QuestionPosee, juste: boolean, mode: ModeDeReponse) => {
    if (repondue !== null) return;
    ranger(posable.id, juste, mode);
    changer({ ...etat, question: posee, repondue: juste, faites: faites + 1 });
  };
  const suivante = () => {
    if (repondue === null) return;
    // Une faute revient une fois, à la fin (LG5-D5).
    const encore = !repondue && !tete.reprise ? [{ ...tete, reprise: true as const }] : [];
    const reste = [...file.slice(1), ...encore];
    if (reste.length === 0) finir();
    else changer({ ...etat, file: reste, question: poserLaTete(reste, hasard), repondue: null });
  };

  const titre = formater(t.etape_regle_reste, { faites, restantes: file.length });
  // L'explication se lit d'abord, et de nouveau quand elle change ; pas pour une faute qui revient.
  if (explication !== undefined && explication !== etat.lue && !tete.reprise) {
    return (
      <CadreDEtape titre={titre} quitter={finir}>
        <div class="pretest">
          <p>{explication}</p>
          <div class="controls">
            <button
              type="button"
              class="primary"
              onClick={() => changer({ ...etat, lue: explication })}
            >
              {t.etape_regle_lue}
            </button>
          </div>
        </div>
      </CadreDEtape>
    );
  }
  return (
    <CadreDEtape titre={titre} quitter={finir}>
      {/* Une question par clé : la saisie et le focus d'une question ne passent pas à la suivante. */}
      <Fragment key={`${posable.id}${tete.reprise ? '/reprise' : ''}`}>
        {question.genre === 'fermee' && (
          <QuestionAChoix
            question={question.question}
            libelleSuivante={t.suivante}
            onChoix={(i, juste, mode) =>
              juger(
                { genre: 'fermee', question: { ...question.question, choisie: i } },
                juste,
                mode,
              )
            }
            onSuivante={suivante}
          />
        )}
        {question.genre === 'exercice' && posable.genre === 'exercice' && (
          <QuestionDExercice
            famille={posable.famille}
            exercice={posable.exercice}
            juger={posable.phrase && saisieJuste.bind(null, posable.phrase)}
            reponse={question.reponse}
            onReponse={(reponse, mode) =>
              juger({ genre: 'exercice', reponse }, reponse.juste, mode)
            }
            onSuivante={suivante}
          />
        )}
      </Fragment>
    </CadreDEtape>
  );
}

/** Une chose à dire (LG5-D7) : la dire, voir le modèle, puis se juger, comme dans la fiche. */
function ChoseADire(props: {
  etat: Extract<EtatDeLEtape, { genre: 'parler' }>;
  changer(suivant: EtatDeLEtape | null): void;
}) {
  const { etat, changer } = props;
  const { question, montree } = etat;
  const { t } = useCours();
  const { ranger, finir } = useRangement(changer);
  const juger = (juste: boolean) => {
    ranger(question.id, juste, 'montree');
    finir();
  };
  return (
    <CadreDEtape titre={t.etape_parler_titre} quitter={finir}>
      <p class="enonce">{question.question}</p>
      <p class="muted">{t.etape_parler_consigne}</p>
      <div class="entendre" data-sans-mots>
        <Dire modele={undefined} parole={PAROLE_S} mot={t.etape_parler_dire} />
      </div>
      {!montree && (
        <div class="controls">
          <button type="button" class="primary" onClick={() => changer({ ...etat, montree: true })}>
            {t.feuilles_zeigen}
          </button>
        </div>
      )}
      {/* Présente avant le geste : la réponse modèle s'annonce en paraissant (L1-D8). */}
      <div role="status">{montree && <p class="correction">{question.reponse}</p>}</div>
      {montree && (
        <>
          <div class="boutons-jugement">
            <button type="button" class="ghost" onClick={() => juger(false)}>
              {t.cartes_pas_su}
            </button>
            <button type="button" class="small-btn" onClick={() => juger(true)}>
              {t.cartes_su}
            </button>
          </div>
          <Signaler element={question.id} quoi={question.question} />
        </>
      )}
    </CadreDEtape>
  );
}
