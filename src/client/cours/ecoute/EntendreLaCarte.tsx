/*
 * Entendre et redire une carte d'un cours de langue (LG3-D9 à LG3-D12), sous la carte : un haut-parleur
 * pour le côté dans la langue apprise dès qu'il est affiché, la réponse dite toute seule quand elle
 * paraît, puis « Dire » : la personne parle, et s'entend avant le modèle. Sa voix vit dans ce composant et
 * part avec la carte. Rien n'est jugé, rangé ni envoyé.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { type Micro, ouvrirLeMicro, type Prise } from '../../voix/micro.js';
import { useCours } from '../contexte-cours.js';
import { jouer, jouerLaVoix, reveiller, taire } from './lecteur.js';
import { coteAppris, useOreille, useSonDe } from './oreille-du-cours.js';

/** Un son du cours fait 96 octets par trame de 24 ms (ADR-0017). */
const OCTETS_PAR_S = 4000;
/** Le temps de parole : le double du modèle et deux secondes, entre quatre et vingt secondes. */
const tempsDeParole = (modele: Uint8Array | undefined): number =>
  Math.min(20, Math.max(4, 2 + (2 * (modele?.length ?? 0)) / OCTETS_PAR_S));

/** Un haut-parleur ; rien sans son. */
export function HautParleur({
  son,
  texte,
}: {
  son: Uint8Array | undefined;
  /** Ce qu'il dit, pour un lecteur d'écran, quand plusieurs se suivent. */
  texte?: string;
}) {
  const { t } = useCours();
  if (son === undefined) return null;
  return (
    <button
      type="button"
      class="ghost haut-parleur"
      aria-label={texte === undefined ? undefined : `${t.entendre} : ${texte}`}
      onClick={() => void jouer(son)}
    >
      <Onde />
      {texte === undefined && t.entendre}
    </button>
  );
}

function Onde() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      <path
        d="M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a7.8 7.8 0 0 1 0 11"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
      />
    </svg>
  );
}

/** Sous une carte : rien hors d'un cours de langue, ni pendant un examen. */
export function EntendreLaCarte({ unite, devoilee }: { unite: UniteDeCarte; devoilee: boolean }) {
  const { preferences } = useCours();
  const oreille = useOreille();
  const son = useSonDe(unite);
  // La réponse ne se dit qu'à l'instant où elle paraît : une carte retrouvée déjà retournée se tait.
  const avant = useRef({ unite, devoilee });
  const aDire = useRef(false);
  const parle = preferences.voix.reponse;
  useEffect(() => {
    const parait = devoilee && !avant.current.devoilee && avant.current.unite === unite;
    avant.current = { unite, devoilee };
    if (parait) aDire.current = true;
    if (!devoilee) aDire.current = false;
    if (!aDire.current || son === undefined) return;
    aDire.current = false;
    if (parle) void jouer(son);
  }, [unite, devoilee, son, parle]);
  useEffect(() => taire, [unite]);
  if (oreille === undefined) return null;
  const affiche = devoilee || coteAppris(unite) === 'question';
  return (
    <div class="entendre" data-sans-mots>
      {affiche && <HautParleur son={son} />}
      {devoilee && <Dire key={unite.id} modele={son} />}
    </div>
  );
}

/** La réponse dite toute seule (LG3-D11) : le choix se garde sur l'appareil. Rien hors d'un cours de langue. */
export function ReglageDeLaReponse() {
  const { cours, t, preferences, changerPreferences } = useCours();
  if (cours.cours.langueApprise === undefined) return null;
  return (
    <label class="inline">
      <input
        type="checkbox"
        checked={preferences.voix.reponse}
        onChange={(e) =>
          changerPreferences({ ...preferences, voix: { reponse: e.currentTarget.checked } })
        }
      />{' '}
      {t.entendre_reglage}
    </label>
  );
}

type Phase = 'repos' | 'ouverture' | 'parole' | 'retour';

export function Dire({
  modele,
  parole = tempsDeParole(modele),
  mot,
}: {
  modele: Uint8Array | undefined;
  /** Les secondes de parole au plus ; d'après le modèle sinon. */
  parole?: number;
  /** Le mot du bouton, quand il n'y a rien à redire ; « Dire » sinon. */
  mot?: string;
}) {
  const { t } = useCours();
  const [phase, setPhase] = useState<Phase>('repos');
  const [voix, setVoix] = useState<Float32Array>();
  const [souci, setSouci] = useState<string>();
  const enCours = useRef<
    { micro: Micro; prise: Prise; fin: ReturnType<typeof setTimeout> } | undefined
  >(undefined);
  const monte = useRef(true);

  const lacher = () => {
    const prise = enCours.current;
    enCours.current = undefined;
    if (prise === undefined) return;
    clearTimeout(prise.fin);
    prise.prise.abandonner();
    prise.micro.fermer();
  };
  useEffect(() => {
    monte.current = true;
    // Un appel, une autre application : on n'enregistre pas ce que la personne ne voit plus.
    const cachee = () => {
      if (document.visibilityState !== 'hidden' || enCours.current === undefined) return;
      lacher();
      setPhase('repos');
    };
    document.addEventListener('visibilitychange', cachee);
    return () => {
      monte.current = false;
      document.removeEventListener('visibilitychange', cachee);
      lacher();
    };
  }, []);

  const rejouer = async (dite: Float32Array) => {
    setPhase('retour');
    if ((await jouerLaVoix(dite)) && modele !== undefined && monte.current) await jouer(modele);
    if (monte.current) setPhase((courante) => (courante === 'retour' ? 'repos' : courante));
  };
  const finir = async () => {
    const prise = enCours.current;
    if (prise === undefined) return;
    enCours.current = undefined;
    clearTimeout(prise.fin);
    try {
      const dite = await prise.prise.finir();
      prise.micro.fermer();
      if (!monte.current) return;
      setVoix(dite);
      await rejouer(dite);
    } catch {
      prise.micro.fermer();
      if (!monte.current) return;
      setSouci(t.dire_rien);
      setPhase('repos');
    }
  };
  const commencer = async () => {
    taire();
    reveiller();
    setSouci(undefined);
    setVoix(undefined);
    setPhase('ouverture');
    let micro: Micro | undefined;
    try {
      micro = await ouvrirLeMicro();
      if (!monte.current || document.visibilityState === 'hidden') {
        micro.fermer();
        if (monte.current) setPhase('repos');
        return;
      }
      const prise = micro.enregistrer();
      const fin = setTimeout(() => void finir(), parole * 1000);
      enCours.current = { micro, prise, fin };
      setPhase('parole');
    } catch {
      micro?.fermer();
      if (!monte.current) return;
      setSouci(t.dire_micro);
      setPhase('repos');
    }
  };

  const parle = phase === 'parole';
  return (
    <>
      <button
        type="button"
        class={parle ? 'ghost dire parle' : 'ghost dire'}
        disabled={phase === 'ouverture'}
        onClick={() => void (parle ? finir() : commencer())}
      >
        {parle ? t.dire_fini : (mot ?? t.dire)}
      </button>
      {voix !== undefined && !parle && (
        <button
          type="button"
          class="ghost"
          onClick={() => {
            reveiller();
            void rejouer(voix);
          }}
        >
          {t.dire_reecouter}
        </button>
      )}
      <span class="muted etat-de-dire" role="status">
        {parle ? t.dire_parle : souci}
      </span>
    </>
  );
}
