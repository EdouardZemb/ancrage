import { useState } from 'preact/hooks';
import { type NouveautesAMontrer, nouveautesAMontrer } from '../domaine/nouveautes.js';
import { LienInterne } from './composants.js';
import { useApp } from './contexte.js';
import { formater } from './cours/textes-cours.js';
import { type LanguesDeLEcran, rendreLesNoms } from './noms-cites.js';
import { ECRITE_LE, marquerLesNouveautesVues, NOUVEAUTES, nouveauteVue } from './nouveautes.js';
import { type Langue, textes } from './textes.js';

/**
 * Ce que l'encart montre sans rien déplier (A1-D9) : « Verstanden » reste sous le pouce. Dans un
 * cours, une seule ligne (U2-D2) : le début de l'onglet se voit sous lui.
 */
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

/**
 * La phrase qui dit que la notice a changé, et le lien vers elle. Avec `ecran`, elle nomme la page
 * comme le lien du pied de page, dans la langue de la personne (U2-D26).
 */
function NoticeChangee(props: { langue: Langue; ecran?: LanguesDeLEcran }) {
  const t = textes[props.langue];
  const phrase =
    props.ecran === undefined
      ? t.nouveautes_notice
      : rendreLesNoms(t.nouveautes_notice, props.langue, props.ecran);
  return (
    <p>
      {phrase} <LienInterne vers="/confidentialite">{t.nouveautes_lire_la_notice}</LienInterne>
    </p>
  );
}

/** Ce qu'un encart montre, ou `undefined` s'il est fermé, et le geste qui le ferme. */
export interface EtatDeLEncart {
  aMontrer: NouveautesAMontrer | undefined;
  /** « Verstanden » : ferme l'encart, et pose la marque de l'appareil. */
  fermer(): void;
}

/**
 * L'état de l'encart des nouveautés, pour l'écran qui le porte. Il se décide une seule fois, au
 * montage : il ne surgit jamais au milieu d'une séance.
 */
export function useEncartNouveautes(): EtatDeLEncart {
  const { moi } = useApp();
  const [aMontrer, setAMontrer] = useState(() =>
    moi === undefined
      ? undefined
      : nouveautesAMontrer(NOUVEAUTES, moi.creeLe, nouveauteVue(moi.id)),
  );
  const fermer = () => {
    if (moi !== undefined) marquerLesNouveautesVues(moi.id);
    setAMontrer(undefined);
  };
  return { aMontrer: moi === undefined ? undefined : aMontrer, fermer };
}

/**
 * L'encart des nouveautés après une mise à jour (A1-D6), dans `langue`, celle de l'écran qui le
 * porte, d'après un état que cet écran tient (`useEncartNouveautes`) : l'écran d'un cours sait ainsi
 * s'il est ouvert (U2-D3). « Verstanden » le ferme et pose la marque de l'appareil ; suivre le lien
 * de la notice ne la pose pas, et l'encart est encore là au retour.
 *
 * Un nom qu'une ligne cite est celui que l'écran affiche (U2-D26) : un nom d'un cours dans la langue
 * des cours de l'écran, `languesDesCours`, un nom de l'application dans celle de la personne.
 */
export function EncartNouveautesTenu(props: {
  langue: Langue;
  /** La langue de chaque cours que l'écran porte : celle du cours, ou celles de l'accueil. */
  languesDesCours: readonly Langue[];
  etat: EtatDeLEncart;
  /** Le nombre de lignes montrées sans déplier : trois, sauf dans un cours. */
  lignesEnTete?: number;
}) {
  const { aMontrer, fermer } = props.etat;
  const { langue: deLaPersonne } = useApp();
  if (aMontrer === undefined) return null;
  const t = textes[props.langue];
  const enTete = props.lignesEnTete ?? LIGNES_EN_TETE;
  const ecran = { cours: props.languesDesCours, application: deLaPersonne };
  const lignes = aMontrer.derniere.lignes[props.langue].map((ligne) =>
    rendreLesNoms(ligne, props.langue, ecran),
  );
  const suite = lignes.slice(enTete);
  return (
    <section class="nouveautes" aria-labelledby="titre-nouveautes" lang={props.langue}>
      <h2 id="titre-nouveautes">{t.nouveautes_titre}</h2>
      <Lignes lignes={lignes.slice(0, enTete)} />
      {suite.length > 0 && (
        <details>
          <summary>{formater(t.nouveautes_suite, { n: suite.length })}</summary>
          <Lignes lignes={suite} />
        </details>
      )}
      {aMontrer.notice && <NoticeChangee langue={props.langue} ecran={ecran} />}
      <button type="button" class="principal" onClick={fermer}>
        {t.nouveautes_compris}
      </button>
    </section>
  );
}

/** L'encart qui tient son propre état : celui de l'accueil, avec trois lignes en tête. */
export function EncartNouveautes(props: { langue: Langue; languesDesCours: readonly Langue[] }) {
  return (
    <EncartNouveautesTenu
      langue={props.langue}
      languesDesCours={props.languesDesCours}
      etat={useEncartNouveautes()}
    />
  );
}

/** Le jour d'une nouveauté, écrit à la façon de la langue : « 27 décembre 2026 ». */
function jourEcrit(ecriteLe: string | undefined, langue: Langue): string {
  if (ecriteLe === undefined) return '';
  const jour = new Date(`${ecriteLe}T00:00:00Z`);
  return new Intl.DateTimeFormat(langue, { dateStyle: 'long', timeZone: 'UTC' }).format(jour);
}

/**
 * Toutes les nouveautés, la plus récente d'abord, dans un bloc replié de « Compte » (A1-D7). Chacune
 * est sous le jour où elle a été écrite, la première ouverte, les autres repliées (U5-D8). Cette
 * liste n'est pas l'encart : elle garde la langue de la personne, noms cités compris (U2-D26).
 */
export function ToutesLesNouveautes() {
  const { t, langue } = useApp();
  return (
    <details class="toutes-les-nouveautes">
      <summary>{t.nouveautes_titre}</summary>
      {[...NOUVEAUTES].reverse().map((nouveaute, rang) => (
        <details key={nouveaute.numero} open={rang === 0 ? true : undefined}>
          <summary>{jourEcrit(ECRITE_LE[nouveaute.numero], langue)}</summary>
          <Lignes lignes={nouveaute.lignes[langue]} />
          {nouveaute.notice !== undefined && <NoticeChangee langue={langue} />}
        </details>
      ))}
    </details>
  );
}
