/*
 * La navigation d'une fiche ouverte, la même avant et après sa correction : la ligne du haut quitte
 * la fiche et dit l'étape, la barre des étapes mène à n'importe laquelle et au dernier écran, et le
 * pied va à la précédente ou à la suivante. Rien n'y juge ni ne range : ce qui est saisi reste où
 * chaque écran le garde.
 */
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { type EtatDEtape, etapesOuvertes } from '../../../domaine/feuilles/avancement.js';
import { defilementPourVoir, placeDansLaBarre } from '../barre-d-onglets.js';
import { assourdirLeCours, focaliser } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';
import { ignorerLaToucheTenue } from './touche-de-validation.js';

interface PropsDEtapes {
  etapes: readonly EtatDEtape[];
  /** Le rang affiché ; `etapes.length` est le dernier écran. */
  rang: number;
  aller(rang: number): void;
}

/**
 * Le haut d'une fiche ouverte, sur une ligne (U3-D2) : le bouton pour la quitter, « ← » sous son
 * nom, puis l'étape sur le nombre d'étapes, ou « Ende » au dernier écran. Le titre de la fiche n'y
 * est pas : la liste l'a montré, et le dernier écran le montre (U3-D6).
 */
export function HautDeFiche(props: { rang: number; total: number; quitter(): void }) {
  const { rang, total, quitter } = props;
  const { t } = useCours();
  return (
    <div class="controls haut-de-fiche">
      <button type="button" class="ghost" aria-label={t.feuilles_verlassen} onClick={quitter}>
        ←
      </button>
      <span class="progressline">
        {rang < total ? formater(t.feuilles_aufgabe, { n: rang + 1, total }) : t.feuilles_ende}
      </span>
    </div>
  );
}

/**
 * La barre des étapes : une ligne qui défile, l'étape affichée toujours en vue. Elle suit la tâche,
 * au-dessus du pied, et le cadre du dernier écran (U3-D6).
 */
export function BarreDesEtapes(props: PropsDEtapes) {
  const { etapes, rang, aller } = props;
  const { t } = useCours();
  const barre = useRef<HTMLElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: l'étape affichée change la place à voir.
  useEffect(() => {
    const choisie = barre.current?.querySelector<HTMLElement>('[aria-current]');
    if (barre.current && choisie) {
      barre.current.scrollLeft = defilementPourVoir(
        barre.current,
        placeDansLaBarre(barre.current, choisie),
      );
    }
  }, [rang]);
  const libelles: Record<EtatDEtape, string> = {
    faite: t.feuilles_etape_faite,
    entamee: t.feuilles_etape_entamee,
    ouverte: t.feuilles_etape_ouverte,
  };
  return (
    <nav class="etapes" aria-label={t.feuilles_etapes} ref={barre}>
      {etapes.map((etat, i) => (
        <button
          key={i}
          type="button"
          class={etat}
          aria-current={i === rang ? 'step' : undefined}
          aria-label={`${formater(t.feuilles_aufgabe, { n: i + 1, total: etapes.length })}, ${libelles[etat]}`}
          onClick={() => aller(i)}
        >
          {i + 1}
        </button>
      ))}
      <button
        type="button"
        aria-current={rang === etapes.length ? 'step' : undefined}
        onClick={() => aller(etapes.length)}
      >
        {t.feuilles_ende}
      </button>
    </nav>
  );
}

/**
 * Le pied d'une étape : « Zurück », sauf à la première, et « Weiter ». `finie` met « Weiter » en
 * avant et lui donne le focus à l'instant où l'étape se termine ; `decritPar` dit alors son verdict.
 */
export function PiedDEtape(props: {
  rang: number;
  aller(rang: number): void;
  finie?: { decritPar: string };
  discret?: boolean;
}) {
  const { rang, aller, finie, discret } = props;
  const { t } = useCours();
  return (
    <div class="controls pied">
      {rang > 0 && (
        <button type="button" class="ghost" onClick={() => aller(rang - 1)}>
          {t.feuilles_vorherige}
        </button>
      )}
      <button
        key={finie === undefined ? 'attend' : 'finie'}
        type="button"
        class={discret === true && finie === undefined ? 'ghost' : 'primary'}
        aria-describedby={finie?.decritPar}
        ref={finie === undefined ? undefined : focaliser}
        onKeyDown={ignorerLaToucheTenue}
        onClick={() => aller(rang + 1)}
      >
        {t.suivante}
      </button>
    </div>
  );
}

/**
 * Les étapes qui restent, nommées par leur numéro ; rien si toutes sont faites. Avec `aller`, chaque
 * numéro est un bouton qui mène à son étape (U1, partie C).
 */
export function EtapesQuiRestent(props: {
  etapes: readonly EtatDEtape[];
  aller?: (rang: number) => void;
}) {
  const { etapes, aller } = props;
  const { t } = useCours();
  const ouvertes = etapesOuvertes(etapes);
  if (ouvertes.length === 0) return null;
  if (aller === undefined) {
    return <p>{formater(t.feuilles_noch_offen, { etapes: ouvertes.join(', ') })}</p>;
  }
  return (
    <>
      <p>{formater(t.feuilles_noch_offen, { etapes: '' }).trim()}</p>
      <nav class="etapes restantes" aria-label={t.feuilles_noch_offen_nom}>
        {ouvertes.map((n) => (
          <button
            key={n}
            type="button"
            aria-label={formater(t.feuilles_aufgabe, { n, total: etapes.length })}
            onClick={() => aller(n - 1)}
          >
            {n}
          </button>
        ))}
      </nav>
    </>
  );
}

/**
 * La consigne d'une étape prend le focus quand on y vient par la navigation : un lecteur d'écran la
 * lit. La page remonte tout en haut, et non au plus juste comme le ferait le focus : le premier
 * champ de l'étape est dans le premier écran (U3-D8). À l'ouverture de la fiche, le focus ne bouge pas. Un
 * second toucher sur « Weiter » ne répond pas à l'étape qui s'ouvre (`assourdirLeCours`).
 */
export function useConsigneALire(aller: (rang: number) => void) {
  const consigne = useRef<HTMLParagraphElement>(null);
  const aLire = useRef(false);
  // Avant l'affichage : l'étape ne se voit pas d'abord au défilement de celle d'avant.
  useLayoutEffect(() => {
    if (!aLire.current) return;
    aLire.current = false;
    consigne.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    assourdirLeCours();
  });
  const allerLire = (rang: number) => {
    aLire.current = true;
    aller(rang);
  };
  return [consigne, allerLire] as const;
}
