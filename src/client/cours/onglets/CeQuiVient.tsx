/*
 * Ce qui vient (M20-D6 à M20-D8) : demain en cartes et en minutes, les sept jours en barres, et
 * l'effort pour avoir vu l'étape en cours avant la suivante. « Heute » l'affiche une fois la séance
 * finie ou arrêtée, « Fortschritt » en tête. C'est une prévision : elle suppose faite la journée,
 * cartes neuves comprises, dit ce qui manquera à la prochaine étape (M22-D5), et bouge avec chaque réponse.
 * Un jour libre ou de pause (M24) y est vide : ce qui est dû ce jour-là passe au suivant.
 *
 * À une étape sans carte qui sert à rattraper (M25-D1), la ligne de l'effort dit le rattrapage : les
 * cartes de tous les modules ouverts, et ce qu'il en restera à l'ouverture suivante. « Heute » la
 * montre alors aussi avant la première réponse du jour (M25-D3, `useEtapeARattraper`).
 */
import { useMemo } from 'preact/hooks';
import { unitesDuChoix } from '../../../domaine/seances/cartes.js';
import { type Posable, posablesDuCours } from '../../../domaine/seances/heute.js';
import { unitesDeLEtape } from '../../../domaine/seances/neuves.js';
import {
  effortDuJour,
  type JourActif,
  prevision,
  secondesParElement,
  tailleDuJour,
} from '../../../domaine/seances/portion.js';
import { useCours } from '../contexte-cours.js';
import { debutAVenir, usePlanningLu } from '../planning-du-cours.js';
import { useTempsChoisi } from '../portion-du-cours.js';
import { premierRetourDuCours } from '../premier-retour.js';
import { formater, formatsDuCours } from '../textes-cours.js';

/** Ce que la prévision lit de l'écran qui la montre. */
export interface Journee {
  /** Les derniers jours actifs, dont l'habitude et le rythme se tirent. */
  jours: readonly JourActif[];
  /** Ce qui est dû aujourd'hui et ne sera pas fait aujourd'hui. */
  reste: number;
  /** Les cartes neuves que la journée donnera encore. */
  prevues: readonly Posable[];
}

/** Les sept jours à venir, la durée du rattrapage, et l'effort pour l'étape en cours. */
export function usePrevision({ jours, reste, prevues }: Journee) {
  const { cours, etats, evenements, aujourdhui, preferences, joursLibres: libre } = useCours();
  const lu = usePlanningLu();
  const { chapitre, sens } = preferences.cartes;
  const { capacite } = useTempsChoisi(jours);
  const { but, temps } = preferences.rythme;
  const taille = useMemo(() => tailleDuJour(jours, temps, lu), [jours, temps, lu]);
  // Le premier retour des cartes neuves prévues, compté par la prévision (U1-D6).
  const premierRetour = useMemo(() => premierRetourDuCours(cours, aujourdhui), [cours, aujourdhui]);
  const vient = useMemo(
    () =>
      prevision(
        {
          posables: posablesDuCours(cours),
          etats,
          aujourdhui,
          jours,
          reste,
          taille,
          libre,
          premierRetour,
        },
        cours,
        { chapitre, sens },
        { but, capacite, prevues: new Set(prevues.map(({ id }) => id)) },
        lu,
      ),
    [
      cours,
      etats,
      aujourdhui,
      jours,
      reste,
      taille,
      libre,
      premierRetour,
      chapitre,
      sens,
      but,
      capacite,
      prevues,
      lu,
    ],
  );
  const effort = useMemo(
    () =>
      lu === undefined
        ? undefined
        : effortDuJour(cours, { etats, evenements, aujourdhui, libre }, sens, lu),
    [cours, etats, evenements, aujourdhui, libre, sens, lu],
  );
  return { ...vient, effort };
}

/**
 * L'étape en cours n'a pas de carte au sens choisi, et sert à rattraper (M25-D1). Le compte ne lit
 * pas le journal : il ne se refait que si le cours, le sens, le planning ou le jour changent.
 */
export function useEtapeARattraper(): boolean {
  const { cours, aujourdhui, preferences } = useCours();
  const lu = usePlanningLu();
  const { sens } = preferences.cartes;
  return useMemo(
    () =>
      lu !== undefined &&
      unitesDeLEtape(unitesDuChoix(cours, 'tous', sens), lu, aujourdhui).aRattraper,
    [cours, sens, lu, aujourdhui],
  );
}

/**
 * Ce qu'il faut de cartes neuves par jour avant l'étape suivante, et ce qui y manquera (M22-D5) ; à
 * une étape qui sert à rattraper, les cartes de tous les modules ouverts (M25-D3).
 */
function Effort({
  effort,
  manquent,
}: Pick<ReturnType<typeof usePrevision>, 'effort' | 'manquent'>) {
  const { cours, t, preferences } = useCours();
  const { temps } = preferences.rythme;
  if (effort === undefined) return null;
  const [un, plusieurs] = effort.rattrapage
    ? [t.vient_rattrapage_1, t.vient_rattrapage_n]
    : [t.vient_effort_1, t.vient_effort_n];
  return (
    <p>
      {effort.restantes === 0
        ? formater(t.vient_effort_fait, { etape: effort.etape })
        : formater(effort.parJour === 1 ? un : plusieurs, {
            n: effort.parJour,
            etape: effort.etape,
            datum: formatsDuCours(cours.cours.langue).date(effort.avant),
            reste: effort.restantes,
          })}
      {manquent > 0 &&
        ` ${
          temps === null
            ? formater(t.vient_manquent_habitude, { n: manquent })
            : formater(t.vient_manquent, { min: temps, n: manquent })
        }`}
    </p>
  );
}

/**
 * L'effort seul, là où les sept jours ne sont pas affichés : sous une absence annoncée (M24-D8), et
 * dans « Heute » avant la première réponse, quand la journée sert à rattraper (M25-D3).
 */
export function EffortDuCours(journee: Journee) {
  const { effort, manquent } = usePrevision(journee);
  return <Effort effort={effort} manquent={manquent} />;
}

export function CeQuiVient({ titre: Titre = 'h3', ...journee }: Journee & { titre?: 'h2' | 'h3' }) {
  const { cours, t, aujourdhui } = useCours();
  const lu = usePlanningLu();
  const { jours } = journee;
  const f = formatsDuCours(cours.cours.langue);
  const { jours: vient, effort, manquent } = usePrevision(journee);
  const secondes = useMemo(() => secondesParElement(jours), [jours]);

  const [demain] = vient;
  const total = demain.dues + demain.neuves;
  const maximum = Math.max(1, ...vient.map(({ dues, neuves }) => dues + neuves));
  // Avant la première étape, sept jours vides ne disent rien : le jour où le programme commence, si.
  const debut = debutAVenir(lu, aujourdhui);
  if (debut !== undefined && vient.every(({ dues, neuves }) => dues + neuves === 0)) {
    return (
      <div class="vient">
        <Titre>{t.vient_titre}</Titre>
        <p>
          {formater(t.heute_programme_a_venir, { plan: t.onglet_planning, datum: f.date(debut) })}
        </p>
      </div>
    );
  }
  return (
    <div class="vient">
      <Titre>{t.vient_titre}</Titre>
      <p>
        {demain.libre
          ? t.vient_demain_libre
          : total === 0
            ? t.vient_demain_rien
            : formater(t.vient_demain, { dues: demain.dues, neues: demain.neuves })}
        {total > 0 &&
          secondes !== undefined &&
          ` ${formater(t.vient_minutes, { n: Math.max(1, Math.round((total * secondes) / 60)) })}`}
      </p>
      <ul class="semaine">
        {vient.map(({ jour, dues, neuves, libre }) => (
          <li key={jour}>
            <span class="hors-ecran">
              {formater(libre ? t.vient_jour_libre : t.vient_jour, {
                jour: f.date(jour),
                dues,
                neues: neuves,
              })}
            </span>
            <span class="nombres" aria-hidden="true">
              {libre ? '–' : <b>{dues}</b>}
              {neuves > 0 && ` +${neuves}`}
            </span>
            <span class="barre" aria-hidden="true">
              <i class="neuves" style={{ height: `${(neuves / maximum) * 100}%` }} />
              <i class="dues" style={{ height: `${(dues / maximum) * 100}%` }} />
            </span>
            <span aria-hidden="true">{Number(jour.slice(8))}</span>
          </li>
        ))}
      </ul>
      <p class="legende" aria-hidden="true">
        <i class="dues" /> {t.vient_dues}
        <i class="neuves" /> {t.vient_neuves}
      </p>
      <p class="muted">{t.vient_bouge}</p>
      <Effort effort={effort} manquent={manquent} />
    </div>
  );
}
