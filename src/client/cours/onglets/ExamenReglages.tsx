/*
 * Les réglages de « Prüfung », avant de commencer l'examen : chapitres, taille, chrono et modules
 * (ils quittent `Examen.tsx`, 2b-D6).
 */
import { useMemo, useState } from 'preact/hooks';
import { divisionsDuCours, nomDuChapitre } from '../../../domaine/cours/manuels.js';
import type { Chapitre, CoursPrepare, ModuleServiDe } from '../../../domaine/cours/prepare.js';
import { dernieresReponses } from '../../../domaine/feuilles/deroulement.js';
import { correctionFermee } from '../../../domaine/feuilles/premier-passage.js';
import {
  chapitresDeDepart,
  composerExamen,
  coursDeLExamen,
  type Examen,
  examenAvecMotsPossible,
  modulesDeLExamen,
} from '../../../domaine/seances/examen.js';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import { modulesFermes } from '../../../domaine/seances/planning.js';
import { titreDeDivision } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { useParEtape, usePlanningDuCours } from '../planning-du-cours.js';
import { formater } from '../textes-cours.js';
import { libelleDuGroupe } from './examen-libelles.js';

export const MS_PAR_MINUTE = 60_000;

/** Un examen qui commence maintenant, sans aucune réponse. */
export function passageNeuf(examen: Examen): Passage {
  const debut = Date.now();
  return {
    examen,
    reponses: [],
    indice: 0,
    debut,
    echeance: examen.chrono ? debut + examen.minutes * MS_PAR_MINUTE : null,
    confirmer: false,
    resultat: null,
  };
}

/** Le cours sans les fiches pas encore rendues, qui gardent leurs questions (ancrage#241). */
export function useSansFichesFermees(cours: CoursPrepare): CoursPrepare {
  const { evenements } = useCours();
  const repondus = useMemo(() => dernieresReponses(evenements), [evenements]);
  return {
    ...cours,
    feuilles: cours.feuilles.filter((feuille) => !correctionFermee(feuille, repondus)),
  };
}

/** Une case par chapitre, « {n} · {titre} », que les deux modes des cases partagent (A2-D11). */
function CasesDeChapitres(props: {
  chapitres: readonly Chapitre[];
  choisis: readonly string[];
  /** Reçoit le chapitre et son nouvel état. */
  basculer(id: string, coche: boolean): void;
}) {
  return props.chapitres.map((chapitre) => (
    <label key={chapitre.id} class="inline">
      <input
        type="checkbox"
        checked={props.choisis.includes(chapitre.id)}
        onChange={(e) => props.basculer(chapitre.id, e.currentTarget.checked)}
      />{' '}
      {nomDuChapitre(chapitre)}
    </label>
  ));
}

/** Les réglages d'un examen, avant de le commencer (H:2005-2028). */
export function Reglages(props: {
  module: ModuleServiDe<'examen'>;
  commencer(passage: Passage): void;
}) {
  const { module } = props;
  const { cours, t, etats, aujourdhui, preferences, changerPreferences, hasard } = useCours();
  const { chapitresChoisis, taille, chrono, avecModules } = preferences.examen;
  // Au départ, les chapitres des étapes ouvertes, qui suivent le planning de jour en jour ; un choix
  // de la personne, lui, reste (M13-D4).
  const { planning, depart } = usePlanningDuCours();
  const fermes = useMemo(
    () =>
      planning === undefined ? new Set<string>() : modulesFermes(planning, depart, aujourdhui),
    [planning, depart, aujourdhui],
  );
  const auDepart = chapitresDeDepart(cours, fermes);
  const chapitres = chapitresChoisis ? preferences.examen.chapitres : auDepart;
  // Le cours sans les modules des étapes à venir, sauf si un chapitre à venir est choisi (M13-D5).
  // Une fiche pas encore rendue n'y est pas, même en prenant de l'avance.
  const coursTire = useSansFichesFermees(coursDeLExamen(cours, chapitres, fermes));
  // Sans schéma, texte annoté, exercices ni élément de feuille à poser, la case ne mêle rien à
  // l'examen : les mots de la morphologie viennent avec leurs chapitres.
  const modules = modulesDeLExamen(coursTire);
  const aDesModules = modules.length > 0;
  const anleitung = examenAvecMotsPossible(cours)
    ? t.examen_anleitung
    : t.examen_anleitung_ohne_woerter;
  const [sansQuestion, setSansQuestion] = useState(false);

  const choisir = (suite: Partial<typeof preferences.examen>) => {
    setSansQuestion(false);
    changerPreferences({ ...preferences, examen: { ...preferences.examen, ...suite } });
  };
  const tousLesChapitres = cours.chapitres.map(({ id }) => id);
  const choisirLesChapitres = (choisis: string[]) =>
    choisir({ chapitres: choisis, chapitresChoisis: true });
  // Les cases se rangent par étape du planning (U1, partie D) ; sans planning, par manuel (A2-D10).
  const parEtapes = useParEtape(cours.chapitres);
  const rangees =
    parEtapes?.map((groupe) => ({
      titre: groupe.etape?.titre ?? t.liste_autres,
      chapitres: groupe.elements,
    })) ??
    divisionsDuCours(cours)
      ?.filter((division) => division.chapitres.length > 0)
      .map((division) => ({
        titre: titreDeDivision(division, t),
        chapitres: division.chapitres,
      }));
  // Les chapitres gardés restent dans l'ordre du cours, quel que soit le rangement à l'écran.
  const basculer = (id: string, coche: boolean) =>
    choisirLesChapitres(
      tousLesChapitres.filter((autre) => (autre === id ? coche : chapitres.includes(autre))),
    );

  const demarrer = () => {
    if (chapitres.length === 0) return;
    const examen = composerExamen(
      coursTire,
      etats,
      { chapitres, taille, avecModules: avecModules && aDesModules, chrono },
      hasard,
    );
    // Le prototype plantait sur un choix sans question (`qs[0]`) : on ne commence pas.
    if (examen.questions.length === 0) {
      setSansQuestion(true);
      return;
    }
    props.commencer(passageNeuf(examen));
  };

  return (
    <section>
      <h2>{t.examen_titre}</h2>
      <p class="muted">{formater(anleitung, { note: module.noteSuffisante })}</p>
      <div class="controls">
        <label class="inline">
          {t.examen_fragen}{' '}
          <select
            value={String(taille)}
            onChange={(e) => choisir({ taille: Number(e.currentTarget.value) })}
          >
            {module.tailles.map((n) => (
              <option key={n} value={String(n)}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label class="inline">
          <input
            type="checkbox"
            checked={chrono}
            onChange={(e) => choisir({ chrono: e.currentTarget.checked })}
          />{' '}
          {formater(t.examen_chrono, { secondes: module.secondesParQuestion })}
        </label>
        {aDesModules && (
          <label class="inline">
            <input
              type="checkbox"
              checked={avecModules}
              onChange={(e) => choisir({ avecModules: e.currentTarget.checked })}
            />{' '}
            {formater(t.examen_avec_modules, {
              modules: modules.map((groupe) => libelleDuGroupe(groupe, cours, t)).join(', '),
            })}
          </label>
        )}
      </div>
      <div>
        <button type="button" class="primary" disabled={chapitres.length === 0} onClick={demarrer}>
          {t.examen_starten}
        </button>
      </div>
      {sansQuestion && <p class="muted">{t.onglet_vide}</p>}
      <details class="rythme chapitres">
        <summary>
          {formater(t.examen_kapitel_waehlen, {
            n: chapitres.length,
            total: tousLesChapitres.length,
          })}
        </summary>
        <div class="controls">
          <button type="button" class="ghost" onClick={() => choisirLesChapitres(tousLesChapitres)}>
            {t.examen_alle}
          </button>
          <button type="button" class="ghost" onClick={() => choisirLesChapitres([])}>
            {t.examen_keine}
          </button>
          {auDepart.length < tousLesChapitres.length && (
            <button
              type="button"
              class="ghost"
              onClick={() => choisir({ chapitres: tousLesChapitres, chapitresChoisis: false })}
            >
              {t.examen_bisher}
            </button>
          )}
        </div>
        {rangees === undefined ? (
          <div class="checks">
            <CasesDeChapitres chapitres={cours.chapitres} choisis={chapitres} basculer={basculer} />
          </div>
        ) : (
          rangees.map((rangee) => (
            <fieldset key={rangee.titre}>
              <legend>{rangee.titre}</legend>
              <div class="checks">
                <CasesDeChapitres
                  chapitres={rangee.chapitres}
                  choisis={chapitres}
                  basculer={basculer}
                />
              </div>
            </fieldset>
          ))
        )}
      </details>
    </section>
  );
}
