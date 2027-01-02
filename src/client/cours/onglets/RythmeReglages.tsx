/*
 * Le but et le temps par jour (M22-D8), dans « Heute » hors d'une séance entamée : être à jour à
 * chaque cours ou rattraper aussi, si le cours a un planning, et de 15 à 120 minutes au plus
 * (`MINUTES_PAR_JOUR`), ou, au départ, autant que d'habitude (M22-D9). Le choix se garde avec les autres préférences du cours, sur l'appareil. Rien ici ne retire une
 * révision : le temps ne borne que les cartes neuves ; dans un cours qui a un planning et une date
 * d'examen, il borne toute la journée, et une révision qui n'y tient pas reste due (M25-D5, M25-D8).
 *
 * Sous les choix, ce que la journée donne avec eux (U1-D3) : les cartes neuves, les révisions et leur
 * durée. Le plafond en cartes du temps choisi ne se dit que s'il est atteint : ailleurs, c'est
 * l'effort de l'étape qui fixe les cartes neuves, et le nombre ferait attendre une autre journée.
 */

import { lireLangueApprise } from '../../../domaine/cartes/phrases.js';
import { gardeUnePart } from '../../../domaine/seances/journee.js';
import type { JourActif } from '../../../domaine/seances/portion.js';
import { SECONDES_SUPPOSEES, secondesParElement } from '../../../domaine/seances/portion.js';
import { useCours } from '../contexte-cours.js';
import { usePlanningLu } from '../planning-du-cours.js';
import { useTempsChoisi } from '../portion-du-cours.js';
import { MINUTES_PAR_JOUR, type Preferences } from '../preferences.js';
import { formater } from '../textes-cours.js';

export function RythmeReglages({
  jours,
  aCote,
  neuves,
  dues,
}: {
  jours: readonly JourActif[];
  /** Les cartes neuves que le but laisse de côté ; 0 pour ne rien en dire. */
  aCote: number;
  /** Les cartes neuves que la journée donne encore, avec le choix du moment. */
  neuves: number;
  /** Ce qui reste à revoir aujourd'hui. */
  dues: number;
}) {
  const { cours, t, preferences, changerPreferences, useEtatDOnglet } = useCours();
  // Ouvert, le panneau le reste quand un choix change l'écran qui le porte (U1-D4).
  const [ouvert, setOuvert] = useEtatDOnglet<boolean>('heute/rythme-ouvert', () => false);
  const lu = usePlanningLu();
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
  const secondes = secondesParElement(jours) ?? SECONDES_SUPPOSEES;
  const min = Math.ceil(((neuves + dues) * secondes) / 60);
  return (
    <>
      {aCote > 0 && (
        <p class="muted">{formater(t.rythme_a_cote, { n: aCote, but: t.rythme_but_rattrapage })}</p>
      )}
      <details class="rythme" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
        <summary>
          {lu === undefined ? t.rythme_titre_temps : t.rythme_titre} ({libelleDuTemps(temps)})
        </summary>
        {lu !== undefined && (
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
        <fieldset class="durees">
          {/* Dans un cours de langue, des étapes remplissent ce temps : il n'est plus un maximum (LG5). */}
          <legend>
            {lu !== undefined && lireLangueApprise(cours.cours.langueApprise) !== undefined
              ? t.rythme_temps_a_remplir
              : t.rythme_temps}
          </legend>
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
        <p>
          {neuves + dues === 0
            ? t.rythme_jour_rien
            : formater(t.rythme_jour, { neues: neuves, dues, min })}
        </p>
        <p class="muted">
          {temps !== null &&
            neuves + dues >= capacite &&
            `${formater(t.rythme_plafond, { min: temps, n: capacite })} `}
          {estimee && `${formater(t.rythme_estimation, { s: SECONDES_SUPPOSEES })} `}
          {gardeUnePart(lu) ? t.rythme_revisions_tout : t.rythme_revisions}
        </p>
      </details>
    </>
  );
}
