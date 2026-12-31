/*
 * L'examen d'un palier du programme (M26-D16, M26-D17) : ce que « Heute » en annonce et en offre, et
 * ses réglages dans l'onglet de l'examen, figés par le manifeste. Le passage lui-même, sa reprise et
 * son résultat sont ceux de l'examen libre (`Examen.tsx`).
 */
import { useMemo } from 'preact/hooks';
import { joursEntre } from '../../../domaine/journal/temps.js';
import {
  composerExamenDePalier,
  type ExamensDuJour,
  examensDuJour,
  type PalierAExamen,
} from '../../../domaine/seances/examen-de-palier.js';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import { paliersValides } from '../../../domaine/seances/paliers.js';
import { useCours } from '../contexte-cours.js';
import { usePlanningDuCours } from '../planning-du-cours.js';
import { formater } from '../textes-cours.js';
import { passageNeuf, useSansFichesFermees } from './ExamenReglages.js';
import { nomDuModule } from './examen-libelles.js';

/**
 * Le palier que l'onglet de l'examen vise, d'un geste de « Heute », du programme ou d'un résultat. Une
 * sous-clé de l'examen, dans la mémoire des onglets : un rechargement ramène à l'examen libre.
 */
export const CLE_PALIER_VISE = 'examen/palier';

export function usePalierVise() {
  const { useEtatDOnglet } = useCours();
  return useEtatDOnglet<string | null>(CLE_PALIER_VISE, () => null);
}

/** Ouvre l'onglet de l'examen sur celui de ce palier. */
export function useOuvrirLExamen(): (palier: PalierAExamen) => void {
  const { aller } = useCours();
  const [, viser] = usePalierVise();
  return ({ id }) => {
    viser(id);
    aller('examen');
  };
}

/** Les modules manqués d'un examen de palier, à revoir. */
export function ARevoir(props: { modules: readonly string[] }) {
  const { cours, t } = useCours();
  const noms = props.modules.map((module) => nomDuModule(module, cours));
  if (noms.length === 0) return null;
  return <p>{formater(t.palier_a_revoir, { chapitres: noms.join(', ') })}</p>;
}

/** L'examen de palier que « Heute » annonce, et celui qu'il offre. */
export function useExamensDuJour(): ExamensDuJour {
  const { evenements, aujourdhui } = useCours();
  const { planning, depart } = usePlanningDuCours();
  return useMemo(
    () =>
      planning?.paliers === undefined
        ? {}
        : examensDuJour(planning, depart, paliersValides(planning, evenements), aujourdhui),
    [planning, depart, evenements, aujourdhui],
  );
}

/** Dans « Heute » : l'examen qui vient, et celui qui est ouvert, par un bouton jamais plein. */
export function ExamenDePalierDuJour() {
  const { t, aujourdhui } = useCours();
  const ouvrir = useOuvrirLExamen();
  const { annonce, offre } = useExamensDuJour();
  const jours = annonce === undefined ? 0 : joursEntre(aujourdhui, annonce.ouverture);
  return (
    <>
      {annonce !== undefined && (
        <p class="examenline">
          {jours === 1
            ? formater(t.palier_annonce_1, { palier: annonce.palier.titre })
            : formater(t.palier_annonce_n, { palier: annonce.palier.titre, n: jours })}
        </p>
      )}
      {offre !== undefined && (
        <div class="controls">
          <button type="button" class="ghost" onClick={() => ouvrir(offre)}>
            {formater(t.palier_zur_pruefung, { palier: offre.titre })}
          </button>
        </div>
      )}
    </>
  );
}

/** La barre en pour cent, arrondie au-dessus : l'annoncer plus basse serait faux. */
function enPourcent(barre: number): number {
  return Math.ceil(Number((barre * 100).toFixed(6)));
}

/** Les réglages figés de l'examen d'un palier : composé dès leur ouverture, il dit son vrai nombre. */
export function ReglagesDePalier(props: {
  palier: PalierAExamen;
  commencer(passage: Passage): void;
  /** Vers l'examen libre. */
  libre(): void;
}) {
  const { palier } = props;
  const { cours, t, etats, hasard } = useCours();
  const { planning } = usePlanningDuCours();
  const rendues = useSansFichesFermees(cours);
  // Une réponse venue d'un autre appareil change les poids du tirage, pas l'examen déjà annoncé.
  // biome-ignore lint/correctness/useExhaustiveDependencies: composé une fois par palier et par cours
  const examen = useMemo(
    () => planning && composerExamenDePalier(rendues, etats, planning, palier, hasard),
    [cours, planning, palier],
  );
  if (examen === undefined) return null;
  const n = examen.questions.length;
  return (
    <section>
      <h2>{palier.titre}</h2>
      <p>{palier.but}</p>
      {n > 0 && (
        <p class="muted">
          {formater(t.palier_reglages, {
            n,
            minutes: examen.minutes,
            pourcent: enPourcent(palier.examen.barre),
          })}
        </p>
      )}
      {n > 0 ? (
        <div>
          <button
            type="button"
            class="primary"
            onClick={() => props.commencer(passageNeuf(examen))}
          >
            {t.examen_starten}
          </button>
        </div>
      ) : (
        <p class="muted">{t.onglet_vide}</p>
      )}
      <p class="muted">
        <button type="button" class="linkbtn" onClick={props.libre}>
          {t.palier_freie}
        </button>
      </p>
    </section>
  );
}
