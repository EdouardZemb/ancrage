/*
 * Voir venir l'examen, dans « Fortschritt » (lot M27) : ce que la personne saura ce jour-là si elle
 * continue ainsi, puis ce que chaque semaine demande jusque-là. Seulement dans un cours tout en FSRS
 * dont l'examen est à venir. C'est une estimation, et l'écran le dit : ni note, ni promesse.
 *
 * Le calcul se fait par morceaux après l'affichage (M27-D8) : une phrase en tient lieu. Le but et le
 * temps par jour se règlent ici aussi (M27-D7), et l'estimation suit.
 */
import { useMemo, useRef } from 'preact/hooks';
import { memoireDuCours } from '../../../domaine/cours/servi.js';
import { memoiresDe } from '../../../domaine/progression/ordonnanceur.js';
import {
  ELEMENTS_POUR_UN_RYTHME,
  type JourActif,
  secondesParElement,
  tailleDuJour,
} from '../../../domaine/seances/portion.js';
import {
  deborde,
  type Parts,
  type Projection,
  periodesPleines,
  pourCentAnnonce,
  projeter,
  type Semaine,
} from '../../../domaine/seances/projection.js';
import { useCalculParMorceaux } from '../calcul-garde.js';
import { useCours } from '../contexte-cours.js';
import { usePlanningLu } from '../planning-du-cours.js';
import { useTempsChoisi } from '../portion-du-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';
import { RythmeReglages } from './RythmeReglages.js';

/** Au-delà, les périodes chargées ne se nomment plus : leur nombre de semaines se dit. */
const PERIODES_NOMMEES = 4;
/** Le nombre de mois écrits au plus sous les barres : ils tiennent à 320 px. */
const MOIS_AU_PLUS = 7;

/** L'écart entre deux barres : plus il y a de semaines, plus elles se serrent, pour tenir à 320 px. */
function ecart(semaines: number): string {
  if (semaines > 80) return '0';
  return semaines > 30 ? '1px' : '3px';
}

interface Reglages {
  jours: readonly JourActif[];
  /** Les cartes neuves et les révisions que la journée donne encore, pour le panneau du temps. */
  neuves: number;
  dues: number;
}

/** Le jour de l'examen, s'il est à venir dans un cours tout en FSRS. */
function useExamenAVenir(): string | undefined {
  const { cours, aujourdhui } = useCours();
  const memoire = useMemo(() => memoireDuCours(cours.cours), [cours]);
  const { examen } = memoire ?? {};
  const aVenir = memoire?.algorithme === 'fsrs' && examen !== undefined && examen > aujourdhui;
  return aVenir ? examen : undefined;
}

export function VoirVenir(props: Reglages) {
  const { cours, t, etats } = useCours();
  const examen = useExamenAVenir();
  if (examen === undefined) return null;
  // Un pré-test laisse sa question neuve : elle n'est pas répondue.
  const repondus = [...etats.values()].filter(({ echeance }) => echeance !== null).length;
  const manquent = ELEMENTS_POUR_UN_RYTHME - repondus;
  const datum = formatsDuCours(cours.cours.langue).date(examen);
  return (
    <div class="projection">
      <h2>{formater(t.projection_titre, { datum })}</h2>
      {manquent > 0 ? (
        <p class="muted">
          {formater(t.projection_trop_tot, { n: ELEMENTS_POUR_UN_RYTHME, reste: manquent })}
        </p>
      ) : (
        <Estimation {...props} examen={examen} />
      )}
    </div>
  );
}

function Estimation({ jours, neuves, dues, examen }: Reglages & { examen: string }) {
  const { cours, t, etats, evenements, aujourdhui, preferences, joursLibres: libre } = useCours();
  const lu = usePlanningLu();
  const { chapitre, sens } = preferences.cartes;
  const { but, temps } = preferences.rythme;
  const { capacite } = useTempsChoisi(jours);
  const projection = useCalculParMorceaux('projection', () => {
    const memoire = memoireDuCours(cours.cours);
    return projeter({
      cours,
      etats,
      memoires: memoiresDe({ memoire }) ?? (() => new Map()),
      evenements,
      aujourdhui,
      libre,
      reglages: { retention: 0.9, ...memoire, examen },
      choix: { chapitre, sens },
      rythme: { but, capacite },
      taille: tailleDuJour(jours, temps, lu),
      lu,
    });
  }, [
    cours,
    etats,
    evenements,
    aujourdhui,
    libre,
    examen,
    chapitre,
    sens,
    but,
    temps,
    capacite,
    jours,
    lu,
  ]);
  // Un réglage changé garde l'estimation d'avant à l'écran, le temps d'en refaire une : rien ne saute.
  const derniere = useRef<Projection | undefined>(undefined);
  derniere.current = projection ?? derniere.current;
  const vue = derniere.current;
  return (
    <>
      {vue === undefined ? (
        <p class="muted" role="status">
          {t.projection_calcul}
        </p>
      ) : (
        <LesParts projection={vue} />
      )}
      <RythmeReglages jours={jours} aCote={0} neuves={neuves} dues={dues} />
      {vue !== undefined && (
        <>
          <p class="muted">{t.projection_reserve}</p>
          <ChargeParSemaine semaines={vue.semaines} jours={jours} />
        </>
      )}
    </>
  );
}

/** La phrase du jour de l'examen, les parties du programme, et ce qui n'aura pas été vu. */
function LesParts({ projection }: { projection: Projection }) {
  const { t } = useCours();
  const { paliers, pasVues } = projection;
  return (
    <>
      <p>
        {formater(t.projection_phrase, {
          n: pourCentAnnonce(projection.examen),
          heute: pourCentAnnonce(projection.aujourdhui),
        })}
      </p>
      <PartsSues
        parts={paliers.length > 0 ? paliers : [{ ...projection, titre: t.projection_toutes }]}
      />
      {pasVues > 0 && (
        <p>
          {pasVues === 1
            ? t.projection_pas_vues_1
            : formater(t.projection_pas_vues_n, { n: pasVues })}
        </p>
      )}
    </>
  );
}

/** Une ligne par partie du programme : sue aujourd'hui, et le jour de l'examen. */
function PartsSues(props: { parts: readonly (Parts & { titre: string })[] }) {
  const { t } = useCours();
  return (
    <>
      <ul class="parts">
        {props.parts.map(({ titre, aujourdhui, examen }) => {
          const avant = pourCentAnnonce(aujourdhui);
          const apres = pourCentAnnonce(examen);
          return (
            <li key={titre}>
              <span class="hors-ecran">
                {formater(t.projection_part, { titre, heute: avant, n: apres })}
              </span>
              <span aria-hidden="true">{titre}</span>
              <span class="valeurs" aria-hidden="true">
                {avant} % → <b>{apres} %</b>
              </span>
              <span class="piste" aria-hidden="true">
                <i class="a-l-examen" style={{ width: `${apres}%` }} />
                <i class="sues" style={{ width: `${avant}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
      <p class="legende" aria-hidden="true">
        <i class="sues" /> <span>{t.projection_heute}</span>
        <i class="a-l-examen" /> <span>{t.projection_examen}</span>
      </p>
    </>
  );
}

/** Le mois écrit sous chaque semaine, ou rien : le premier jour d'un mois neuf, s'il a sa place. */
function moisSousLesBarres(semaines: readonly Semaine[], nom: (jour: string) => string): string[] {
  const place = Math.ceil(semaines.length / MOIS_AU_PLUS);
  const moisDe = (rang: number) => semaines[rang]?.debut.slice(0, 7);
  const debuts = semaines.flatMap((_, rang) => (moisDe(rang) === moisDe(rang - 1) ? [] : [rang]));
  const ecrits = new Set<number>();
  let libreDes = 0;
  for (const [i, rang] of debuts.entries()) {
    // Un premier mois trop court laisse sa place au suivant.
    if (i === 0 && debuts[1] !== undefined && debuts[1] < place) continue;
    if (rang < libreDes) continue;
    ecrits.add(rang);
    libreDes = rang + place;
  }
  return semaines.map(({ debut }, rang) => (ecrits.has(rang) ? nom(debut) : ''));
}

function ChargeParSemaine(props: { semaines: readonly Semaine[]; jours: readonly JourActif[] }) {
  const { jours } = props;
  const { cours, t, preferences } = useCours();
  const f = formatsDuCours(cours.cours.langue);
  const { temps } = preferences.rythme;
  const { capacite } = useTempsChoisi(jours);
  const secondes = useMemo(() => secondesParElement(jours), [jours]);
  // Sans rythme connu, l'écran compte des éléments (M20-D7).
  const enUnite = (elements: number) =>
    Math.round(secondes === undefined ? elements : (elements * secondes) / 60);
  // Tout se compare dans l'unité affichée : une semaine dite à 45 min ne dépasse pas 45 min.
  const limite = temps !== null && secondes !== undefined ? temps : enUnite(capacite);
  const semaines = props.semaines.map((semaine) => ({
    ...semaine,
    parJour: enUnite(semaine.parJour),
  }));
  const [phraseDuTemps, phraseDUneSemaine] =
    secondes === undefined
      ? [t.charge_elements, t.charge_semaine_elements]
      : [temps === null ? t.charge_habitude : t.charge_temps, t.charge_semaine];
  const maximum = Math.max(1, limite, ...semaines.map(({ parJour }) => parJour));
  const hauteur = (valeur: number) => `${(valeur / maximum) * 100}%`;
  const colonnes = {
    gridTemplateColumns: `repeat(${semaines.length}, minmax(0, 1fr))`,
    columnGap: ecart(semaines.length),
  };

  const pleines = semaines.filter((semaine) => deborde(semaine, limite)).length;
  const periodes = periodesPleines(semaines, limite);
  const fin = semaines.at(-1)?.fin;
  const phrase = () => {
    if (pleines === 0) return t.charge_place;
    if (pleines === semaines.length) return t.charge_toutes;
    if (periodes.length > PERIODES_NOMMEES) {
      return formater(t.charge_nombre, { n: pleines, total: semaines.length });
    }
    const nommees = periodes.map((periode) =>
      periode.fin === fin
        ? formater(t.charge_des, { du: f.jourEtMois(periode.debut) })
        : formater(t.charge_du_au, {
            du: f.jourEtMois(periode.debut),
            au: f.jourEtMois(periode.fin),
          }),
    );
    return formater(t.charge_eng, { zeiten: f.liste(nommees) });
  };

  return (
    <>
      <h3>{t.charge_titre}</h3>
      <p>
        {formater(phraseDuTemps, { n: limite })} {phrase()}
      </p>
      <div class="charge" aria-hidden="true">
        <div class="barres" style={colonnes}>
          {semaines.map((semaine) => (
            <span key={semaine.debut}>
              {deborde(semaine, limite) && (
                <i class="en-plus" style={{ height: hauteur(semaine.parJour - limite) }} />
              )}
              <i class="tient" style={{ height: hauteur(Math.min(semaine.parJour, limite)) }} />
            </span>
          ))}
          <span class="limite" style={{ bottom: hauteur(limite) }} />
        </div>
        <div class="mois" style={colonnes}>
          {moisSousLesBarres(semaines, f.mois).map((mois, rang) => (
            <span key={semaines[rang].debut}>{mois}</span>
          ))}
        </div>
      </div>
      <ul class="hors-ecran">
        {semaines.map((semaine) => (
          <li key={semaine.debut}>
            {formater(phraseDUneSemaine, {
              datum: f.date(semaine.debut),
              n: semaine.parJour,
            })}
            {deborde(semaine, limite) && ` ${t.charge_en_plus}`}
          </li>
        ))}
      </ul>
      <p class="legende" aria-hidden="true">
        <i class="tient" /> <span>{t.charge_tient}</span>
        <i class="en-plus" /> <span>{t.charge_en_plus}</span>
      </p>
    </>
  );
}
