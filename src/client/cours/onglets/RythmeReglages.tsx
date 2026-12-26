/*
 * Le but et le temps par jour (M22-D8), dans « Heute » hors d'une séance entamée : être à jour à
 * chaque cours ou rattraper aussi, si le cours a un planning, et 15, 30 ou 45 minutes au plus, ou, au
 * départ, autant que d'habitude (M22-D9). Le
 * choix se garde avec les autres préférences du cours, sur l'appareil. Rien ici ne retire une
 * révision : le temps ne borne que les cartes neuves.
 */

import type { JourActif } from '../../../domaine/seances/portion.js';
import { SECONDES_SUPPOSEES } from '../../../domaine/seances/portion.js';
import { useCours } from '../contexte-cours.js';
import { usePlanningDuCours } from '../planning-du-cours.js';
import { useTempsChoisi } from '../portion-du-cours.js';
import { MINUTES_PAR_JOUR, type Preferences } from '../preferences.js';
import { formater } from '../textes-cours.js';

export function RythmeReglages({
  jours,
  aCote,
}: {
  jours: readonly JourActif[];
  /** Les cartes neuves que le but laisse de côté ; 0 pour ne rien en dire. */
  aCote: number;
}) {
  const { t, preferences, changerPreferences } = useCours();
  const { planning } = usePlanningDuCours();
  const { but, temps } = preferences.rythme;
  const { capacite, estimee } = useTempsChoisi(jours);
  const changer = (suite: Partial<Preferences['rythme']>) =>
    changerPreferences({ ...preferences, rythme: { ...preferences.rythme, ...suite } });
  const buts = [
    { valeur: 'cours', libelle: t.rythme_but_cours },
    { valeur: 'rattrapage', libelle: t.rythme_but_rattrapage },
  ] as const;
  const libelleDuTemps = (n: number | null) =>
    n === null ? t.rythme_habitude : formater(t.rythme_minutes, { n });
  return (
    <>
      {aCote > 0 && (
        <p class="muted">{formater(t.rythme_a_cote, { n: aCote, but: t.rythme_but_rattrapage })}</p>
      )}
      <details class="rythme">
        <summary>
          {planning === undefined ? t.rythme_titre_temps : t.rythme_titre} ({libelleDuTemps(temps)})
        </summary>
        {planning !== undefined && (
          <fieldset>
            <legend>{t.rythme_but}</legend>
            {buts.map(({ valeur, libelle }) => (
              <label key={valeur} class="choix">
                <input
                  type="radio"
                  name="rythme-but"
                  checked={but === valeur}
                  onChange={() => changer({ but: valeur })}
                />
                {libelle}
              </label>
            ))}
          </fieldset>
        )}
        <fieldset>
          <legend>{t.rythme_temps}</legend>
          {[null, ...MINUTES_PAR_JOUR].map((n) => (
            <label key={n ?? 0} class="choix">
              <input
                type="radio"
                name="rythme-temps"
                checked={temps === n}
                onChange={() => changer({ temps: n })}
              />
              {libelleDuTemps(n)}
            </label>
          ))}
        </fieldset>
        <p class="muted">
          {estimee
            ? formater(t.rythme_estimation, { n: capacite, s: SECONDES_SUPPOSEES })
            : formater(t.rythme_capacite, { n: capacite })}{' '}
          {t.rythme_revisions}
        </p>
      </details>
    </>
  );
}
