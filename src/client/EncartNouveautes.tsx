import { useState } from 'preact/hooks';
import { nouveautesAMontrer } from '../domaine/nouveautes.js';
import { LienInterne } from './composants.js';
import { useApp } from './contexte.js';
import { formater } from './cours/textes-cours.js';
import { marquerLesNouveautesVues, NOUVEAUTES, nouveauteVue } from './nouveautes.js';
import { type Langue, textes } from './textes.js';

/** Ce que l'encart montre sans rien déplier (A1-D9) : « Verstanden » reste sous le pouce. */
const LIGNES_EN_TETE = 3;

function Lignes(props: { lignes: readonly string[] }) {
  return (
    <ul>
      {props.lignes.map((ligne) => (
        <li key={ligne}>{ligne}</li>
      ))}
    </ul>
  );
}

/** La phrase qui dit que la notice a changé, et le lien vers elle. */
function NoticeChangee(props: { langue: Langue }) {
  const t = textes[props.langue];
  return (
    <p>
      {t.nouveautes_notice}{' '}
      <LienInterne vers="/confidentialite">{t.nouveautes_lire_la_notice}</LienInterne>
    </p>
  );
}

/**
 * L'encart des nouveautés après une mise à jour (A1-D6), dans `langue`, celle de l'écran qui le
 * porte. Il se décide une seule fois, au montage : il ne surgit jamais au milieu d'une séance.
 * « Verstanden » le ferme et pose la marque de l'appareil ; suivre le lien de la notice ne la pose
 * pas, et l'encart est encore là au retour.
 */
export function EncartNouveautes(props: { langue: Langue }) {
  const { moi } = useApp();
  const [aMontrer, setAMontrer] = useState(() =>
    moi === undefined
      ? undefined
      : nouveautesAMontrer(NOUVEAUTES, moi.creeLe, nouveauteVue(moi.id)),
  );
  if (moi === undefined || aMontrer === undefined) return null;
  const t = textes[props.langue];
  const lignes = aMontrer.derniere.lignes[props.langue];
  const suite = lignes.slice(LIGNES_EN_TETE);
  const fermer = () => {
    marquerLesNouveautesVues(moi.id);
    setAMontrer(undefined);
  };
  return (
    <section class="nouveautes" aria-labelledby="titre-nouveautes" lang={props.langue}>
      <h2 id="titre-nouveautes">{t.nouveautes_titre}</h2>
      <Lignes lignes={lignes.slice(0, LIGNES_EN_TETE)} />
      {suite.length > 0 && (
        <details>
          <summary>{formater(t.nouveautes_suite, { n: suite.length })}</summary>
          <Lignes lignes={suite} />
        </details>
      )}
      {aMontrer.notice && <NoticeChangee langue={props.langue} />}
      <button type="button" class="principal" onClick={fermer}>
        {t.nouveautes_compris}
      </button>
    </section>
  );
}

/** Toutes les nouveautés, la plus récente d'abord, dans un bloc replié de « Compte » (A1-D7). */
export function ToutesLesNouveautes() {
  const { t, langue } = useApp();
  return (
    <details class="toutes-les-nouveautes">
      <summary>{t.nouveautes_titre}</summary>
      {[...NOUVEAUTES].reverse().map((nouveaute) => (
        <div key={nouveaute.numero}>
          <Lignes lignes={nouveaute.lignes[langue]} />
          {nouveaute.notice !== undefined && <NoticeChangee langue={langue} />}
        </div>
      ))}
    </details>
  );
}
