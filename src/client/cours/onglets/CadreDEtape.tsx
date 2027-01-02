/*
 * Le cadre d'une étape de la journée (lot LG5) : son titre, le bouton qui la quitte, et le rangement de ses
 * réponses.
 */
import type { ComponentChild } from 'preact';
import { useRef } from 'preact/hooks';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import { assourdirLeCours } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';

/** Range une réponse, et rend la fin de l'étape : la synchronisation attend la dernière rangée. */
export function useRangement(changer: (suivant: null) => void) {
  const { enregistrer, finDeSeance } = useCours();
  const rangement = useRef<Promise<boolean>>(Promise.resolve(true));
  return {
    ranger: (id: string, juste: boolean, mode: ModeDeReponse, faute?: string) => {
      rangement.current =
        faute === undefined
          ? enregistrer(id, juste, mode)
          : enregistrer(id, juste, mode, undefined, undefined, faute);
    },
    finir: () => {
      void rangement.current.then(() => finDeSeance());
      // L'écran de la journée arrive sous le doigt : un second toucher n'y ouvre rien.
      assourdirLeCours();
      changer(null);
    },
  };
}

export function CadreDEtape(props: { titre: string; quitter(): void; children: ComponentChild }) {
  const { t } = useCours();
  return (
    <section>
      <div class="controls">
        <span class="progressline">{props.titre}</span>
        <button type="button" class="ghost" onClick={props.quitter}>
          {t.heute_pretest_zurueck}
        </button>
      </div>
      {props.children}
    </section>
  );
}
