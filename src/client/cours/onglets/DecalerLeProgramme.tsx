/*
 * Décaler le programme (M26-D20), au bas du « Lernplan » d'un cours qui le permet : tout ce qui n'est pas
 * encore ouvert recule d'une à quatre semaines, et le dernier décalage se reprend. Chaque geste dit
 * d'abord ce qu'il change ; l'examen final, lui, reste à son jour.
 */
import { useState } from 'preact/hooks';
import type { Planning } from '../../../domaine/contenu/modele.js';
import {
  DECALAGES_MAX,
  type Decalage,
  SEMAINES_DE_DECALAGE_MAX,
} from '../../../domaine/journal/evenement.js';
import {
  type EffetDuDecalage,
  effetDuDecalage,
  planningDecale,
} from '../../../domaine/seances/decalage.js';
import { planningDuCours } from '../../../domaine/seances/planning.js';
import { useCours } from '../contexte-cours.js';
import { usePlanningDuCours } from '../planning-du-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';

const CHOIX = Array.from({ length: SEMAINES_DE_DECALAGE_MAX }, (_, i) => i + 1);

export function DecalerLeProgramme() {
  const { cours } = useCours();
  const duCours = planningDuCours(cours.cours);
  return duCours?.decalage === true ? <Decaler duCours={duCours} /> : null;
}

function Decaler({ duCours }: { duCours: Planning }) {
  const { cours, t, aujourdhui, decalages, decalerLeProgramme } = useCours();
  const { planning = duCours, depart, examen } = usePlanningDuCours();
  const [semaines, choisir] = useState(1);
  const f = formatsDuCours(cours.cours.langue);
  const nombre = (n: number) =>
    n === 1 ? t.decalage_semaine_1 : formater(t.decalage_semaines_n, { n });
  const effetDe = (liste: readonly Decalage[]) =>
    effetDuDecalage(planning, planningDecale(duCours, depart, liste), depart, aujourdhui, examen);

  const suivants = [...decalages, { depuis: aujourdhui, semaines }];
  const pousse = suivants.length <= DECALAGES_MAX ? effetDe(suivants) : undefined;
  const dernier = decalages.at(-1);
  if (pousse === undefined && dernier === undefined) return null;
  return (
    <details class="rythme">
      <summary>{t.decalage_titre}</summary>
      <p class="muted">{t.decalage_effet}</p>
      {pousse !== undefined && (
        <>
          <label>
            {t.decalage_combien}
            <select
              value={String(semaines)}
              onChange={(e) => choisir(Number(e.currentTarget.value))}
            >
              {CHOIX.map((n) => (
                <option key={n} value={n}>
                  {nombre(n)}
                </option>
              ))}
            </select>
          </label>
          <Effet effet={pousse} examen={examen} />
          <div class="controls">
            <button
              type="button"
              class="small-btn"
              onClick={() => void decalerLeProgramme(suivants)}
            >
              {t.decalage_decaler}
            </button>
          </div>
        </>
      )}
      {dernier !== undefined && (
        <fieldset>
          <legend>
            {formater(t.decalage_dernier, {
              datum: f.date(dernier.depuis),
              wochen: nombre(dernier.semaines),
            })}
          </legend>
          <Effet effet={effetDe(decalages.slice(0, -1))} examen={examen} />
          <div class="controls">
            <button
              type="button"
              class="small-btn"
              onClick={() => void decalerLeProgramme(decalages.slice(0, -1))}
            >
              {t.decalage_revenir}
            </button>
          </div>
        </fieldset>
      )}
    </details>
  );
}

/** Ce que le geste change, avant qu'il soit fait ; rien quand aucune date ne bouge. */
function Effet(props: { effet: EffetDuDecalage | undefined; examen: string | undefined }) {
  const { cours, t } = useCours();
  const { effet, examen } = props;
  if (effet === undefined) return null;
  const { date } = formatsDuCours(cours.cours.langue);
  const { fin, ouvertes } = effet;
  return (
    <>
      <p>
        {formater(fin.quoi === 'etape' ? t.decalage_etape : t.decalage_examen, {
          alt: date(fin.avant),
          neu: date(fin.apres),
        })}
      </p>
      {effet.apresLExamen && examen !== undefined && (
        <p>{formater(t.decalage_apres_examen, { datum: date(examen) })}</p>
      )}
      {ouvertes > 0 && (
        <p>
          {ouvertes === 1 ? t.decalage_ouverte_1 : formater(t.decalage_ouvertes_n, { n: ouvertes })}
        </p>
      )}
    </>
  );
}
