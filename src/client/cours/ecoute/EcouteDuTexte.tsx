/*
 * Le son d'un texte annoté d'un cours de langue : demandé au geste, gardé en mémoire le temps du texte,
 * puis réécouté à volonté avec les commandes du navigateur.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { lireLangueApprise } from '../../../domaine/cartes/phrases.js';
import { COTE_D_UN_TEXTE } from '../../../domaine/ecoute/cotes.js';
import { useCours } from '../contexte-cours.js';

type Etat = { etape: 'repos' | 'chargement' | 'souci' } | { etape: 'pret'; url: string };

/** À remonter à chaque texte (`key`) : le son d'un texte ne passe pas au suivant. */
export function EcouteDuTexte({ texte }: { texte: string }) {
  const { t, lireSon } = useCours();
  const [etat, setEtat] = useState<Etat>({ etape: 'repos' });
  const monte = useRef(true);
  const url = etat.etape === 'pret' ? etat.url : undefined;
  useEffect(
    () => () => {
      monte.current = false;
    },
    [],
  );
  // Avec le rendu : un son tout juste reçu s'oublie même si l'écran part aussitôt.
  useLayoutEffect(() => () => void (url !== undefined && URL.revokeObjectURL(url)), [url]);

  const charger = async () => {
    setEtat({ etape: 'chargement' });
    const son = await lireSon(texte, COTE_D_UN_TEXTE).catch(() => undefined);
    if (!monte.current) return;
    setEtat(
      son === undefined
        ? { etape: 'souci' }
        : {
            etape: 'pret',
            url: URL.createObjectURL(new Blob([son as BlobPart], { type: 'audio/mpeg' })),
          },
    );
  };

  if (etat.etape === 'pret') {
    return (
      // biome-ignore lint/a11y/useMediaCaption: le texte dit s'affiche dessous, d'un bouton
      <audio class="son-du-texte" controls autoplay src={etat.url} aria-label={t.textes_son} />
    );
  }
  return (
    <>
      <div class="controls">
        <button
          type="button"
          class="primary"
          disabled={etat.etape === 'chargement'}
          onClick={() => void charger()}
        >
          {t.textes_ecouter}
        </button>
      </div>
      {etat.etape === 'souci' && (
        <p class="erreur" role="alert">
          {t.ecoute_fehler}
        </p>
      )}
    </>
  );
}

/**
 * Le crédit de la voix du texte (ADR-0017), sous l'exercice : celle qui ouvre un dialogue allemand, ou la
 * française. L'anglaise, du domaine public, n'en demande pas.
 */
export function CreditDeLaVoix() {
  const { cours, t } = useCours();
  const apprise = lireLangueApprise(cours.cours.langueApprise);
  if (apprise !== 'de' && apprise !== 'fr') return null;
  return (
    <p class="muted">
      {apprise === 'de' ? t.textes_voix : t.ecoute_voix}{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer">
        CC BY 4.0
      </a>
    </p>
  );
}
