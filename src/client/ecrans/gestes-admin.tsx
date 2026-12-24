/*
 * Un geste de l'administration qui réussit le dit (AD2-D6) : une phrase près du bouton, qui reçoit le
 * focus. Le bouton touché s'est désactivé ou a disparu avec sa ligne : sans elle, le focus se
 * perdrait, et un lecteur d'écran n'apprendrait rien.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { useAction } from '../contexte.js';
import { LIBELLES } from './admin-commun.js';

/** Un objet neuf à chaque geste : la même phrase, deux fois de suite, reprend le focus. */
export interface Fait {
  texte: string;
}

/**
 * `useAction`, plus `faire` : le geste, la relecture des données, puis la phrase. `dire` la porte
 * ailleurs qu'ici, quand le geste fait disparaître ce qui l'a lancé.
 */
export function useGeste(recharger: () => Promise<void>) {
  const action = useAction(LIBELLES);
  const [fait, setFait] = useState<Fait | undefined>();
  const faire = (
    geste: () => Promise<unknown>,
    texte: string,
    dire: (fait: Fait) => void = setFait,
  ) => {
    setFait(undefined);
    return action.lancer(async () => {
      await geste();
      await recharger();
      dire({ texte });
    });
  };
  return { ...action, fait, setFait, faire };
}

/** La phrase du dernier geste réussi ; rien s'il n'y en a pas. */
export function MessageFait({ fait }: { fait: Fait | undefined }) {
  const phrase = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (fait !== undefined) {
      phrase.current?.focus();
    }
  }, [fait]);
  if (fait === undefined) {
    return null;
  }
  return (
    <p class="ok" role="status" tabIndex={-1} ref={phrase}>
      {fait.texte}
    </p>
  );
}
