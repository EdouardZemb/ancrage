/*
 * Le bouton « Fehler melden » d'une question répondue (ADR-0016) : il s'ouvre sur les cinq motifs,
 * et un motif suffit. Jamais avant la réponse : il ne détourne pas de la recherche. Toujours hors
 * d'une carte à retourner, dont le bloc entier est un bouton.
 *
 * « Bearbeiten » le suit, pour qui corrige les cartes de ce cours (ADR-0024) : sur une carte seulement.
 */
import { useRef, useState } from 'preact/hooks';
import { MOTIFS, type Motif } from '../../../domaine/signalements.js';
import { focaliser } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';

interface Props {
  /** L'élément du cours : une carte, jamais son unité inverse. */
  element: string;
  /** Ce que le bouton signale, là où un écran en montre plusieurs : son nom accessible le dit. */
  quoi?: string;
}

/** La clé remet le bouton à neuf à chaque élément : un menu ouvert ne passe pas au suivant. */
export function Signaler(props: Props) {
  return (
    <>
      <BoutonDeSignalement key={props.element} {...props} />
      <BoutonDeCorrection {...props} />
    </>
  );
}

function BoutonDeCorrection({ element, quoi }: Props) {
  const { t, corriger } = useCours();
  if (corriger?.cartes.has(element) !== true) return null;
  return (
    <p class="signaler">
      <button
        type="button"
        class="linkbtn"
        aria-label={quoi === undefined ? undefined : formater(t.corriger_quoi, { quoi })}
        onClick={() => corriger.ouvrir(element)}
      >
        {t.corriger}
      </button>
    </p>
  );
}

function BoutonDeSignalement({ element, quoi }: Props) {
  const { t, signalements } = useCours();
  const [etat, setEtat] = useState<'ferme' | 'ouvert' | 'echec' | 'annule'>('ferme');

  // Un second appui avant la fin du rangement ne signale pas deux fois.
  const range = useRef(false);

  const choisir = async (motif: Motif) => {
    if (range.current) return;
    range.current = true;
    if (!(await signalements.signaler(element, motif))) setEtat('echec');
    range.current = false;
  };

  if (signalements.faits.has(element)) {
    return (
      // Signalé à l'instant : le bouton touché a disparu, le focus passe à ce qui le remplace.
      <p class="signaler" role="status" tabIndex={-1} ref={etat === 'ferme' ? null : focaliser}>
        {t.signaler_merci}
      </p>
    );
  }
  if (etat === 'ferme' || etat === 'annule') {
    return (
      <p class="signaler">
        <button
          type="button"
          class="linkbtn"
          aria-label={quoi === undefined ? undefined : formater(t.signaler_quoi, { quoi })}
          ref={etat === 'annule' ? focaliser : null}
          onClick={() => setEtat('ouvert')}
        >
          {t.signaler}
        </button>
      </p>
    );
  }
  return (
    <fieldset class="signaler">
      <legend>{t.signaler_question}</legend>
      {MOTIFS.map((motif, i) => (
        <button
          key={motif}
          type="button"
          class="small-btn"
          ref={i === 0 ? focaliser : null}
          onClick={() => void choisir(motif)}
        >
          {t[`signaler_${motif}`]}
        </button>
      ))}
      <button type="button" class="linkbtn" onClick={() => setEtat('annule')}>
        {t.signaler_annuler}
      </button>
      {etat === 'echec' && (
        <p class="erreur" role="alert">
          {t.signaler_echec}
        </p>
      )}
    </fieldset>
  );
}
