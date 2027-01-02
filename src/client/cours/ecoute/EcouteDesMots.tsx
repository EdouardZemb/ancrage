/*
 * Entendre un mot affiché, partout dans un cours de langue (LG3-D8, LG3-D9) : une seule écoute du toucher
 * pour tout l'écran, et, au bas de l'onglet, la liste des mots qu'il montre. La liste sert là où toucher
 * le texte a déjà un sens (une option, un mot à placer), et au clavier comme au lecteur d'écran : elle ne
 * prend qu'un arrêt de tabulation, puis les flèches.
 */
import type { RefObject } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useCours } from '../contexte-cours.js';
import { reveiller, taire } from './lecteur.js';
import { motAuPoint, motsAffiches, surligner } from './mot-sous-le-doigt.js';
import { type Oreille, useOreille } from './oreille-du-cours.js';

/** L'écoute du toucher sur l'écran du cours. Chaque geste réveille aussi le son, pour la réponse à venir. */
export function useToucherDesMots(
  ecran: RefObject<HTMLElement | null>,
  oreille: Oreille | undefined,
): void {
  useEffect(() => {
    const noeud = ecran.current;
    if (noeud === null || oreille === undefined) return;
    let oter = () => {};
    const dire = (e: MouseEvent) => {
      // Un clic du clavier n'a pas de place ; un texte qu'on sélectionne n'est pas un mot touché.
      if (e.detail === 0 || getSelection()?.isCollapsed === false) return;
      const touche = motAuPoint(e.target as Element, e.clientX, e.clientY, oreille.table);
      if (touche === undefined) return;
      oter();
      const celui = surligner(touche.plage);
      oter = celui;
      void oreille.direLeMot(touche.mot).then(celui);
    };
    noeud.addEventListener('click', reveiller, true);
    noeud.addEventListener('click', dire);
    return () => {
      noeud.removeEventListener('click', reveiller, true);
      noeud.removeEventListener('click', dire);
      oter();
      taire();
    };
  }, [ecran, oreille]);
}

/** Le bouton qui ouvre la liste des mots que montre `panneau`. */
export function ListeDesMots({ panneau }: { panneau: RefObject<HTMLElement | null> }) {
  const { t } = useCours();
  const oreille = useOreille();
  const [mots, setMots] = useState<readonly string[]>();
  if (oreille === undefined) return null;
  const ouvrir = () =>
    setMots(panneau.current === null ? [] : motsAffiches(panneau.current, oreille.table));
  return (
    <p class="ecouter-les-mots" data-sans-mots>
      <button type="button" class="linkbtn" onClick={ouvrir}>
        {t.mots_ouvrir}
      </button>
      {mots !== undefined && (
        <FenetreDesMots mots={mots} oreille={oreille} onFermer={() => setMots(undefined)} />
      )}
    </p>
  );
}

const PAS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

function FenetreDesMots(props: { mots: readonly string[]; oreille: Oreille; onFermer(): void }) {
  const { mots, oreille, onFermer } = props;
  const { t } = useCours();
  const fenetre = useRef<HTMLDialogElement>(null);
  const idTitre = useId();
  const [courant, setCourant] = useState(0);
  const [dit, setDit] = useState<string>();
  useLayoutEffect(() => {
    const noeud = fenetre.current;
    noeud?.showModal();
    // Le navigateur rend alors le focus au bouton qui l'a ouverte.
    return () => noeud?.close();
  }, []);
  const dire = async (mot: string, rang: number) => {
    setCourant(rang);
    setDit(mot);
    await oreille.direLeMot(mot);
    setDit((autre) => (autre === mot ? undefined : autre));
  };
  const auClavier = (e: KeyboardEvent) => {
    const pas = PAS[e.key];
    if (pas === undefined) return;
    e.preventDefault();
    const suivant = (courant + pas + mots.length) % mots.length;
    setCourant(suivant);
    fenetre.current?.querySelectorAll<HTMLElement>('.mots-a-dire button')[suivant]?.focus();
  };
  return (
    <dialog class="mots" ref={fenetre} aria-labelledby={idTitre} onClose={onFermer}>
      <header>
        <h2 id={idTitre}>{t.mots_titre}</h2>
        <button type="button" class="ghost" onClick={onFermer}>
          {t.mots_fermer}
        </button>
      </header>
      <p class="muted">{mots.length === 0 ? t.mots_aucun : t.mots_indice}</p>
      <div class="mots-a-dire" role="toolbar" aria-labelledby={idTitre} onKeyDown={auClavier}>
        {mots.map((mot, rang) => (
          <button
            key={mot}
            type="button"
            class={dit === mot ? 'dit' : undefined}
            tabIndex={rang === courant ? 0 : -1}
            onClick={() => void dire(mot, rang)}
          >
            {mot}
          </button>
        ))}
      </div>
    </dialog>
  );
}
