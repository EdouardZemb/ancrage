/*
 * Le jour libre et la pause (M24-D8), dans « Heute » hors d'une séance entamée, sous le but et le temps
 * par jour. Un jour de la semaine ou aucun ; une pause d'aujourd'hui ou de plus tard, de 14 jours au
 * plus, qui finit toute seule ou s'arrête d'un geste. Le réglage va au journal (ADR-0018) : il suit la
 * personne d'un appareil à l'autre, et ne vaut que pour aujourd'hui et la suite. Le panneau ouvert le
 * reste d'un écran de « Heute » à l'autre, dans la mémoire de l'onglet (U1-D4).
 */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { JOURS_DE_PAUSE_MAX, type ReglageDAbsence } from '../../../domaine/journal/evenement.js';
import { ajouterJours, estDateIso } from '../../../domaine/journal/temps.js';
import { useCours } from '../contexte-cours.js';
import { formater, formatsDuCours } from '../textes-cours.js';

const JOURS_DE_LA_SEMAINE = [1, 2, 3, 4, 5, 6, 7] as const;
/** La durée proposée d'avance : une semaine. */
const JOURS_PROPOSES = 7;

export function AbsenceReglages({
  children,
}: {
  /** L'effort que demandent les autres jours, affiché dès qu'une absence est annoncée. */
  children?: ComponentChildren;
}) {
  const { cours, t, aujourdhui, absence, changerAbsence, useEtatDOnglet } = useCours();
  // Un réglage peut changer l'écran qui porte ce panneau : ouvert, il le reste (U1-D4).
  const [ouvert, setOuvert] = useEtatDOnglet<boolean>('heute/absence-ouverte', () => false);
  const f = formatsDuCours(cours.cours.langue);
  const { libre } = absence;
  // Une pause passée n'est plus un réglage : rien ne la montre, et le prochain choix ne la reprend pas.
  const pause = absence.pause !== null && absence.pause.au >= aujourdhui ? absence.pause : null;
  const changer = (suite: Partial<ReglageDAbsence>) =>
    void changerAbsence({ libre, pause, ...suite });
  const resume = [
    ...(libre === null ? [] : [f.jourDeSemaine(libre)]),
    ...(pause === null ? [] : [t.absence_pause]),
  ].join(', ');
  return (
    <details class="rythme" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary>
        {t.absence_titre}
        {resume !== '' && ` (${resume})`}
      </summary>
      <label>
        {t.absence_jour}
        <select
          value={libre === null ? '' : String(libre)}
          onChange={(e) => {
            const choisi = JOURS_DE_LA_SEMAINE.find((n) => String(n) === e.currentTarget.value);
            changer({ libre: choisi ?? null });
          }}
        >
          <option value="">{t.absence_jour_aucun}</option>
          {JOURS_DE_LA_SEMAINE.map((n) => (
            <option key={n} value={n}>
              {f.jourDeSemaine(n)}
            </option>
          ))}
        </select>
      </label>
      {pause === null ? (
        <PoserUnePause aujourdhui={aujourdhui} poser={(choisie) => changer({ pause: choisie })} />
      ) : (
        <>
          <p>{formater(t.absence_pause_dite, { du: f.date(pause.du), au: f.date(pause.au) })}</p>
          <div class="controls">
            <button type="button" class="small-btn" onClick={() => changer({ pause: null })}>
              {pause.du <= aujourdhui ? t.absence_pause_arreter : t.absence_pause_annuler}
            </button>
          </div>
        </>
      )}
      <p class="muted">{t.absence_effet}</p>
      {(libre !== null || pause !== null) && children}
    </details>
  );
}

/** Les deux dates d'une pause : la seconde suit la première, sans jamais dépasser 14 jours. */
function PoserUnePause({
  aujourdhui,
  poser,
}: {
  aujourdhui: string;
  poser(pause: { du: string; au: string }): void;
}) {
  const { t } = useCours();
  const [du, setDu] = useState(aujourdhui);
  const [au, setAu] = useState(() => ajouterJours(aujourdhui, JOURS_PROPOSES - 1));
  const debutValide = estDateIso(du) && du >= aujourdhui;
  const dernier = debutValide ? ajouterJours(du, JOURS_DE_PAUSE_MAX - 1) : undefined;
  const valide = dernier !== undefined && estDateIso(au) && au >= du && au <= dernier;
  return (
    <fieldset>
      <legend>{t.absence_pause}</legend>
      <div class="dates">
        <label>
          {t.absence_pause_du}
          <input
            type="date"
            value={du}
            min={aujourdhui}
            onChange={(e) => {
              const choisi = e.currentTarget.value;
              setDu(choisi);
              // Une fin que ce début ne permet plus : une semaine, comme au départ.
              if (
                estDateIso(choisi) &&
                (au < choisi || au > ajouterJours(choisi, JOURS_DE_PAUSE_MAX - 1))
              ) {
                setAu(ajouterJours(choisi, JOURS_PROPOSES - 1));
              }
            }}
          />
        </label>
        <label>
          {t.absence_pause_au}
          <input
            type="date"
            value={au}
            min={debutValide ? du : aujourdhui}
            max={dernier}
            onChange={(e) => setAu(e.currentTarget.value)}
          />
        </label>
      </div>
      <div class="controls">
        <button
          type="button"
          class="small-btn"
          disabled={!valide}
          onClick={() => poser({ du, au })}
        >
          {t.absence_pause_poser}
        </button>
      </div>
      <p class="muted">{formater(t.absence_pause_max, { n: JOURS_DE_PAUSE_MAX })}</p>
    </fieldset>
  );
}
