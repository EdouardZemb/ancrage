/*
 * Annuler la dernière réponse à une carte (lot U4, ADR-0021) : l'offre que garde l'état d'un onglet,
 * et son bouton. L'onglet dit ce que rend l'offre ; ici, le journal passe d'abord, l'écran ensuite.
 */
import type { ComponentChild } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { assourdirLeCours } from './composants-cours.js';
import { useCours } from './contexte-cours.js';

/** La dernière réponse, par la promesse de son rangement, et l'état de l'onglet d'avant elle. */
export interface OffreDAnnuler<E> {
  rangee: Promise<boolean>;
  avant: E;
}

/** L'état sans son offre : la réponse suivante, ou un autre geste, l'a fait tomber (U4-D7). */
export function sansOffre<E extends { annulable?: unknown }>(etat: E): E {
  if (etat.annulable === undefined) return etat;
  const { annulable: _tombee, ...reste } = etat;
  return reste as E;
}

/**
 * La ligne des compteurs et, au bout, le bouton d'annuler s'il est offert : dans une même boîte, qui ne
 * revient pas à la ligne entre eux. Le bouton n'ajoute donc pas de rangée à lui (U4-D10).
 */
export function LigneDesCompteurs(props: { bouton: ComponentChild; children: ComponentChild }) {
  if (!props.bouton) return <>{props.children}</>;
  return (
    <div class="compteurs">
      {props.children}
      {props.bouton}
    </div>
  );
}

/**
 * Tant que l'annulation se range, l'écran n'obéit ni au doigt ni au clavier (U4-D8) : la carte affichée
 * ne se juge pas. Rend ce qui lève la retenue. Hors de `ecran`, le doigt garde ses gestes.
 */
function retenirLesGestes(ecran: Element | null): () => void {
  const retenir = (e: Event) => {
    if (e.type === 'click' && !(e.target instanceof Node && ecran?.contains(e.target))) return;
    if (e instanceof KeyboardEvent && e.key === 'Tab') return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  // En capture, sur la fenêtre : avant les gestes des boutons et avant ceux de `useTouches`.
  window.addEventListener('click', retenir, true);
  window.addEventListener('keydown', retenir, true);
  return () => {
    window.removeEventListener('click', retenir, true);
    window.removeEventListener('keydown', retenir, true);
  };
}

/**
 * Le bouton qui annule la réponse de `offre`, ou `null` sans offre. `rendre` remet l'écran d'avant,
 * une fois l'annulation rangée, si l'offre tient encore. La carte revenue prend le focus, et non le
 * bouton qui la jugerait ; la page n'écoute pas un second toucher (U4-D9). `enCours` dit si une
 * annulation se range : l'écran verrouillé et le casque, que rien ne retient ici, s'y tiennent.
 * `refusee` est appelé quand l'appareil n'a pas pu la ranger : l'offre reste.
 */
export function useAnnulation<O extends { rangee: Promise<boolean> }>(
  offre: O | undefined,
  rendre: (offre: O) => void,
  refusee?: () => void,
): { bouton: ComponentChild; enCours(): boolean } {
  const { t, annuler } = useCours();
  const courante = useRef(offre);
  courante.current = offre;
  /** Ce qui lève la retenue, tant qu'une annulation se range. */
  const retenue = useRef<(() => void) | null>(null);
  const revient = useRef(false);
  const lever = () => {
    retenue.current?.();
    retenue.current = null;
  };
  useLayoutEffect(
    () => () => {
      // L'onglet quitté en route : l'annulation se range, et l'écran d'avant ne revient pas.
      courante.current = undefined;
      lever();
    },
    [],
  );
  useLayoutEffect(() => {
    if (!revient.current) return;
    revient.current = false;
    assourdirLeCours();
    const carte = document.querySelector<HTMLElement>('section .card');
    if (carte === null) return;
    if (!carte.hasAttribute('tabindex')) carte.tabIndex = -1;
    carte.focus({ preventScroll: true });
  });
  const enCours = () => retenue.current !== null;
  if (offre === undefined) return { bouton: null, enCours };
  const bouton = (
    <button
      type="button"
      class="linkbtn annuler"
      aria-label={t.annuler_nom}
      onClick={(e) => {
        if (enCours()) return;
        retenue.current = retenirLesGestes(e.currentTarget.closest('section'));
        void annuler(offre.rangee).then((faite) => {
          lever();
          if (courante.current !== offre) return;
          if (!faite) {
            refusee?.();
            return;
          }
          revient.current = true;
          rendre(offre);
        });
      }}
    >
      {t.annuler}
    </button>
  );
  return { bouton, enCours };
}
