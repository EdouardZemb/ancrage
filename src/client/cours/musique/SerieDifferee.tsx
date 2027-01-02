/*
 * La série de notes, chargée à la première carte tirée posée (lot MU2) : un cours sans carte tirée ne
 * télécharge ni n'évalue cet écran. Le précache garde le morceau pour le hors-ligne, comme la gravure.
 */
import type { ComponentProps, FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useCours } from '../contexte-cours.js';
import type { SerieDeNotes } from './SerieDeNotes.js';

type Proprietes = ComponentProps<typeof SerieDeNotes>;

export function SerieDifferee(props: Proprietes) {
  const { t } = useCours();
  const [etat, setEtat] = useState<{ Serie?: FunctionComponent<Proprietes>; echec?: true }>({});
  useEffect(() => {
    let parti = false;
    import('./SerieDeNotes.js')
      .then(({ SerieDeNotes: Serie }) => {
        if (!parti) setEtat({ Serie });
      })
      .catch(() => {
        if (!parti) setEtat({ echec: true });
      });
    return () => {
      parti = true;
    };
  }, []);
  if (etat.echec === true) return <p class="muted">{t.musique_echec}</p>;
  return etat.Serie === undefined ? null : <etat.Serie {...props} />;
}
