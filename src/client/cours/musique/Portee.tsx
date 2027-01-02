/*
 * Un extrait de musique sur une carte (lot MU1) : la portée, et le bouton qui la fait entendre. La
 * gravure est un morceau à part, chargé à la première portée (MU1-D6) ; le précache la garde pour le
 * hors-ligne (MU1-D17). Le libellé de la portée ne nomme aucune note (MU1-D12).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { extraitDeLOption, type UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { type Extrait, empreinte, lireExtrait, sonsDe } from '../../../domaine/musique/extrait.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';
import { fichierDuSon, jouer, taire } from './son.js';

type Etat = 'attente' | 'dessinee' | 'echec';

export function Portee({
  extrait,
  nom,
  onEtat,
}: {
  extrait: Extrait;
  nom?: string;
  /** Prévenu quand la portée est dessinée, ou ne peut pas l'être (MU2 : la série attend sa note). */
  onEtat?: (etat: 'dessinee' | 'echec') => void;
}) {
  const { t } = useCours();
  const dessin = useRef<HTMLDivElement>(null);
  const [etat, setEtat] = useState<Etat>('attente');
  const cle = empreinte(extrait);
  // L'empreinte dit si l'extrait a changé, pas l'identité de l'objet.
  useEffect(() => {
    let parti = false;
    const lu = lireExtrait(extrait);
    if (!lu.ok) {
      dessin.current?.replaceChildren();
      setEtat('echec');
      onEtat?.('echec');
      return;
    }
    setEtat('attente');
    import('./gravure.js')
      .then(({ graver }) => {
        if (parti || dessin.current === null) return;
        graver(dessin.current, lu.extrait);
        setEtat('dessinee');
        onEtat?.('dessinee');
      })
      .catch(() => {
        if (parti) return;
        dessin.current?.replaceChildren();
        setEtat('echec');
        onEtat?.('echec');
      });
    return () => {
      parti = true;
    };
  }, [cle]);
  return (
    <span class="portee" role="img" aria-label={nom ?? t.musique_portee} data-etat={etat}>
      <span class="portee-dessin" ref={dessin} />
      {etat === 'echec' && <span class="muted">{t.musique_echec}</span>}
    </span>
  );
}

/**
 * Une option ou une réponse d'une inverse à portées (MU1-D15) : sa portée, là où une autre unité écrit
 * son texte. La notation ne se montre jamais.
 */
export function PorteeOuTexte({
  unite,
  texte,
}: {
  unite: UniteDeCarte | undefined;
  texte: string;
}) {
  const { t } = useCours();
  const extrait = unite === undefined ? undefined : extraitDeLOption(unite, texte);
  if (extrait !== undefined) return <Portee extrait={extrait} />;
  // Le texte d'une inverse à portées est une notation : un extrait qui n'est plus le sien ne s'écrit pas.
  if (unite?.portees === undefined) return <>{texte}</>;
  return (
    <span class="portee" data-etat="echec">
      <span class="muted">{t.musique_echec}</span>
    </span>
  );
}

/**
 * Les portées à choisir de l'écran sont toutes dessinées : avant, ou si le dessin échoue, un choix se
 * ferait à l'aveugle, et ne compte pas.
 */
export function porteesAChoisirPretes(): boolean {
  return document.querySelector('.options.en-portees .portee:not([data-etat="dessinee"])') === null;
}

/** Le nom d'une option à portée pour un lecteur d'écran : son rang, jamais ses notes (MU1-D12). */
export function useNomDeLOption(unite: UniteDeCarte | undefined) {
  const { t } = useCours();
  return (option: string, rang: number): string | undefined =>
    unite !== undefined && extraitDeLOption(unite, option) !== undefined
      ? formater(t.musique_option, { n: rang + 1 })
      : undefined;
}

/** L'extrait de la question se montre, sauf à l'oreille, où il attend la réponse. */
export function PorteeDeLaQuestion({
  unite,
  devoilee,
}: {
  unite: UniteDeCarte;
  devoilee: boolean;
}) {
  const question = unite.musique?.question;
  if (question === undefined || (question.mode === 'oreille' && !devoilee)) return null;
  return <Portee extrait={question} />;
}

/** L'extrait de la réponse, montré avec elle. */
export function PorteeDeLaReponse({ unite }: { unite: UniteDeCarte }) {
  const reponse = unite.musique?.reponse;
  return reponse === undefined ? null : <Portee extrait={reponse} />;
}

/** Ce que le bouton joue : l'extrait de la question s'il s'entend, celui de la réponse une fois montrée. */
export function extraitAEntendre(unite: UniteDeCarte, devoilee: boolean): Extrait | undefined {
  const { question, reponse } = unite.musique ?? {};
  if (question !== undefined && (devoilee || (question.mode ?? 'vue') !== 'vue')) return question;
  return devoilee && question === undefined ? reponse : undefined;
}

/**
 * Le bouton d'écoute d'une carte à extrait, hors de la carte à retourner : un bouton n'en contient pas
 * un autre. Une carte à l'oreille se joue d'elle-même à son arrivée quand le navigateur le permet ;
 * sinon le bouton suffit. La carte qui part se tait.
 */
export function EcouteDeLExtrait({
  unite,
  devoilee,
  dejaEntendue,
}: {
  unite: UniteDeCarte;
  devoilee: boolean;
  /** La carte s'est déjà jouée à son arrivée, sous un autre bouton : celui-ci ne la rejoue pas seul. */
  dejaEntendue?: boolean;
}) {
  const { t } = useCours();
  const extrait = extraitAEntendre(unite, devoilee);
  const ecouter = () => {
    if (extrait === undefined) return;
    const lu = lireExtrait(extrait);
    if (lu.ok) void jouer(fichierDuSon(sonsDe(lu.extrait)));
  };
  const seule = unite.musique?.question?.mode === 'oreille';
  // Une fois par carte posée, pas à chaque rendu.
  useEffect(() => {
    if (seule && dejaEntendue !== true) ecouter();
    return taire;
  }, [unite.id]);
  if (extrait === undefined) return null;
  return (
    <button type="button" class="small-btn ecoute-extrait" onClick={ecouter}>
      {t.musique_ecouter}
    </button>
  );
}
