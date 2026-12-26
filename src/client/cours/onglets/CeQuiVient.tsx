/*
 * Ce qui vient (M20-D6 à M20-D8) : demain en cartes et en minutes, les sept jours en barres, et
 * l'effort pour avoir vu l'étape en cours avant la suivante. « Heute » l'affiche une fois la séance
 * finie ou arrêtée, « Fortschritt » en tête. C'est une prévision : elle suppose faite la journée,
 * cartes neuves comprises, dit ce qui manquera à la prochaine étape (M22-D5), et bouge avec chaque réponse.
 */
import { useMemo } from 'preact/hooks';
import { type Posable, posablesDuCours } from '../../../domaine/seances/heute.js';
import {
  effortDuJour,
  type JourActif,
  prevision,
  secondesParElement,
} from '../../../domaine/seances/portion.js';
import { useCours } from '../contexte-cours.js';
import { usePlanningDuCours } from '../planning-du-cours.js';
import { useTempsChoisi } from '../portion-du-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';

export function CeQuiVient({
  jours,
  reste,
  prevues,
  titre: Titre = 'h3',
}: {
  /** Les derniers jours actifs, dont l'habitude et le rythme se tirent. */
  jours: readonly JourActif[];
  /** Ce qui est dû aujourd'hui et ne sera pas fait aujourd'hui. */
  reste: number;
  /** Les cartes neuves que la journée donnera encore. */
  prevues: readonly Posable[];
  /** Le niveau du titre dans l'écran qui l'affiche. */
  titre?: 'h2' | 'h3';
}) {
  const { cours, t, etats, evenements, aujourdhui, preferences } = useCours();
  const { planning, depart, examen } = usePlanningDuCours();
  const { chapitre, sens } = preferences.cartes;
  const f = formatsDuCours(cours.cours.langue);
  const lu = useMemo(
    () => (planning === undefined ? undefined : { planning, depart, examen }),
    [planning, depart, examen],
  );
  const { capacite } = useTempsChoisi(jours);
  const { but, temps } = preferences.rythme;
  const { jours: vient, manquent } = useMemo(
    () =>
      prevision(
        { posables: posablesDuCours(cours), etats, aujourdhui, jours, reste },
        cours,
        { chapitre, sens },
        { but, capacite, prevues: new Set(prevues.map(({ id }) => id)) },
        lu,
      ),
    [cours, etats, aujourdhui, jours, reste, chapitre, sens, but, capacite, prevues, lu],
  );
  const effort = useMemo(
    () =>
      lu === undefined
        ? undefined
        : effortDuJour(cours, { etats, evenements, aujourdhui }, sens, lu),
    [cours, etats, evenements, aujourdhui, sens, lu],
  );
  const secondes = useMemo(() => secondesParElement(jours), [jours]);

  const [demain] = vient;
  const total = demain.dues + demain.neuves;
  const maximum = Math.max(1, ...vient.map(({ dues, neuves }) => dues + neuves));
  return (
    <div class="vient">
      <Titre>{t.vient_titre}</Titre>
      <p>
        {total === 0
          ? t.vient_demain_rien
          : formater(t.vient_demain, { dues: demain.dues, neues: demain.neuves })}
        {total > 0 &&
          secondes !== undefined &&
          ` ${formater(t.vient_minutes, { n: Math.max(1, Math.round((total * secondes) / 60)) })}`}
      </p>
      <ul class="semaine">
        {vient.map(({ jour, dues, neuves }) => (
          <li key={jour}>
            <span class="hors-ecran">
              {formater(t.vient_jour, { jour: f.date(jour), dues, neues: neuves })}
            </span>
            <span class="nombres" aria-hidden="true">
              <b>{dues}</b>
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
      {effort !== undefined && (
        <p>
          {effort.restantes === 0
            ? formater(t.vient_effort_fait, { etape: effort.etape })
            : formater(effort.parJour === 1 ? t.vient_effort_1 : t.vient_effort_n, {
                n: effort.parJour,
                etape: effort.etape,
                datum: f.date(effort.avant),
                reste: effort.restantes,
              })}
          {manquent > 0 &&
            ` ${
              temps === null
                ? formater(t.vient_manquent_habitude, { n: manquent })
                : formater(t.vient_manquent, { min: temps, n: manquent })
            }`}
        </p>
      )}
    </div>
  );
}
