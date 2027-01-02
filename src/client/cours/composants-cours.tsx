/*
 * Ce que les onglets se partagent : les deux listes de choix des cartes (chapitre et sens,
 * H:1703-1705), l'énoncé d'une carte (son type, son sens, sa question, H:1705-1706), le focus d'un
 * bouton qui apparaît, un libellé dont les valeurs sont en gras, le libellé et les boutons des
 * options d'une question à choix, le champ où l'on tape une réponse, la barre de réponse d'une
 * question et la place que la page lui garde, la barre d'avancement d'une ligne de liste et son
 * bouton d'ouverture, la barre des boîtes d'un chapitre et le compte à rebours avant l'examen.
 */
import { type ComponentChildren, Fragment, type RefObject } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { UniteDeCarte } from '../../domaine/cartes/unites.js';
import {
  type Division,
  divisionsDuCours,
  nomDuChapitre,
  numeroDeLUnite,
} from '../../domaine/cours/manuels.js';
import { FAUX, VRAI } from '../../domaine/feuilles/correction.js';
import type { Cran } from '../../domaine/progression/niveaux.js';
import { reussis } from '../../domaine/progression/statistiques.js';
import type { SensChoisi } from '../../domaine/seances/cartes.js';
import { useCours } from './contexte-cours.js';
import { HautParleur } from './ecoute/EntendreLaCarte.js';
import { useOreille, useSonsDesOptions } from './ecoute/oreille-du-cours.js';
import { PorteeDeLaQuestion, PorteeOuTexte, useNomDeLOption } from './musique/Portee.js';
import { useParEtape } from './planning-du-cours.js';
import { SANS_CORRECTION } from './sans-correction.js';
import { type CleTexteCours, formater } from './textes-cours.js';

/** La question en plus petit au-delà de cette longueur (H:1706). */
const LONGUEUR_D_UNE_QUESTION_COURTE = 34;

/** Les classes du texte d'une question : `front`, ou `front long` quand elle est longue. */
export function classeDeLaQuestion(question: string): string {
  return question.length > LONGUEUR_D_UNE_QUESTION_COURTE ? 'front long' : 'front';
}

/** Le titre d'une division : celui de son manuel, ou « Übungen » pour la dernière (A2-D5). */
export function titreDeDivision(division: Division, t: Record<CleTexteCours, string>): string {
  return division.manuel?.titre ?? t.division_uebungen;
}

/**
 * Les options d'une liste du cours (ses chapitres, ses schémas), rangées par étape du planning en
 * `optgroup` (U1, partie D). Un élément su porte une marque. Sans étape qui cite la liste, elle rend
 * `sinon`, le rangement d'avant, ou la liste à plat.
 */
export function OptionsParEtape<T extends { id: string }>(props: {
  elements: readonly T[];
  nom(element: T): string;
  su(element: T): boolean;
  sinon?(options: (elements: readonly T[]) => ComponentChildren): ComponentChildren;
}) {
  const { t } = useCours();
  const groupes = useParEtape(props.elements);
  const options = (elements: readonly T[]) =>
    elements.map((element) => (
      <option key={element.id} value={element.id}>
        {props.su(element) ? `${props.nom(element)} ✓` : props.nom(element)}
      </option>
    ));
  if (groupes === undefined) return props.sinon?.(options) ?? options(props.elements);
  return groupes.map((groupe) => (
    <optgroup key={groupe.etape?.titre ?? ''} label={groupe.etape?.titre ?? t.liste_autres}>
      {options(groupe.elements)}
    </optgroup>
  ));
}

/** Les chapitres dont toutes les cartes ont déjà été réussies, dans chaque sens. */
function useChapitresSus(): ReadonlySet<string> {
  const { cours, etats } = useCours();
  return useMemo(() => {
    const parChapitre = new Map<string, string[]>();
    for (const unite of cours.unites) {
      parChapitre.set(unite.module, [...(parChapitre.get(unite.module) ?? []), unite.id]);
    }
    return new Set(
      [...parChapitre].filter(([, ids]) => reussis(ids, etats) === ids.length).map(([id]) => id),
    );
  }, [cours, etats]);
}

const SENS: readonly SensChoisi[] = ['mix', 'direct', 'inverse'];

/**
 * Les deux listes en tête d'un onglet de cartes : un chapitre (ou tous) et un sens (ou les deux).
 * Elles rendent les deux `select` à la suite, pour la ligne `controls` de l'onglet.
 *
 * Un cours qui range ses chapitres par manuel (A2-D10) les groupe en `optgroup`, dans l'ordre de
 * chaque division ; sinon la liste est plate, dans l'ordre du cours. La valeur d'une option est
 * toujours l'identifiant du module : les préférences gardées n'en savent rien.
 */
export function ChoixDeCartes(props: {
  chapitre: string | 'tous';
  sens: SensChoisi;
  /** Ajoute le choix « Arbeitsblätter » (les questions fermées des feuilles, dans le Quiz). */
  avecFeuilles?: boolean;
  /** Le sens ne joue pas dans le choix courant : sa liste est désactivée. */
  sansSens?: boolean;
  /** Reçoit le seul choix qui change : le chapitre, ou le sens. */
  choisir(suite: { chapitre?: string; sens?: SensChoisi }): void;
}) {
  const { cours, t } = useCours();
  const libelles: Record<SensChoisi, string> = {
    mix: t.choix_sens_mixte,
    direct: t.sens_direct,
    inverse: t.sens_inverse,
  };
  const divisions = divisionsDuCours(cours);
  const sus = useChapitresSus();
  return (
    <>
      <select
        aria-label={t.choix_chapitre}
        value={props.chapitre}
        onChange={(e) => props.choisir({ chapitre: e.currentTarget.value })}
      >
        <OptionsParEtape
          elements={cours.chapitres}
          nom={(chapitre) => nomDuChapitre(chapitre)}
          su={(chapitre) => sus.has(chapitre.id)}
          sinon={(options) =>
            divisions
              ?.filter((division) => division.chapitres.length > 0)
              .map((division) => (
                <optgroup
                  key={division.manuel?.id ?? 'uebungen'}
                  label={titreDeDivision(division, t)}
                >
                  {options(division.chapitres)}
                </optgroup>
              ))
          }
        />
        <option value="tous">{t.choix_tous_chapitres}</option>
        {props.avecFeuilles === true && <option value="feuilles">{t.onglet_feuilles}</option>}
      </select>
      <select
        aria-label={t.choix_sens}
        value={props.sens}
        disabled={props.sansSens === true}
        onChange={(e) => props.choisir({ sens: e.currentTarget.value as SensChoisi })}
      >
        {SENS.map((sens) => (
          <option key={sens} value={sens}>
            {libelles[sens]}
          </option>
        ))}
      </select>
    </>
  );
}

/**
 * La liste en tête d'un onglet d'exercices ou de mots : le mélange, puis chaque famille ou chaque
 * mode. Elle rend le `select` pour la ligne `controls` de l'onglet.
 */
export function ChoixDeMode(props: {
  valeur: string;
  modes: readonly { valeur: string; libelle: string }[];
  onChoix(valeur: string): void;
}) {
  const { t } = useCours();
  return (
    <select
      aria-label={t.choix_exercice}
      value={props.valeur}
      onChange={(e) => props.onChoix(e.currentTarget.value)}
    >
      <option value="mix">{t.choix_melange}</option>
      {props.modes.map((mode) => (
        <option key={mode.valeur} value={mode.valeur}>
          {mode.libelle}
        </option>
      ))}
    </select>
  );
}

/**
 * Le haut d'une carte : son étiquette (le type du cours, le sens ou le niveau de la question et, si
 * demandé, le chapitre) puis la question. Le libellé du type vient du contenu du cours, pas du code.
 */
/** `devoilee` : la réponse est montrée, et avec elle la portée d'une carte à l'oreille (MU1). */
export function Enonce(props: {
  unite: UniteDeCarte;
  avecChapitre: boolean;
  niveau?: Cran;
  devoilee?: boolean;
}) {
  const { cours, t } = useCours();
  const { unite, niveau } = props;
  const sens = unite.sens === 'direct' ? t.sens_direct : t.sens_inverse;
  const etiquette = [
    cours.cours.typesDeCarte[unite.type],
    niveau === undefined ? sens : t[`niveau_${niveau}`],
    ...(props.avecChapitre
      ? [formater(t.carte_chapitre, { n: numeroDeLUnite(cours, unite) })]
      : []),
  ].join(' · ');
  return (
    <>
      <span class="kind">{etiquette}</span>
      <span class={classeDeLaQuestion(unite.question)}>{unite.question}</span>
      <PorteeDeLaQuestion unite={unite} devoilee={props.devoilee === true} />
    </>
  );
}

/** La barre d'une ligne de liste (`.chap`) : la part réussie, `faits` sur `total`. */
/**
 * Une ligne faite de morceaux que sépare un « · » : chacun est insécable, la ligne ne se coupe
 * donc qu'entre deux, sans laisser un mot seul (U2-D12). Les morceaux d'une ligne diffèrent.
 */
export function Morceaux({ morceaux }: { morceaux: readonly string[] }) {
  return (
    <>
      {morceaux.map((morceau, rang) => (
        <Fragment key={morceau}>
          {rang > 0 && ' · '}
          <span class="morceau">{morceau}</span>
        </Fragment>
      ))}
    </>
  );
}

export function Avancement(props: { faits: number; total: number }) {
  const { faits, total } = props;
  return (
    <div class="bar" aria-hidden="true">
      <i
        style={{ width: `${total > 0 ? (faits / total) * 100 : 0}%`, background: 'var(--box4)' }}
      />
    </div>
  );
}

/**
 * Le bouton d'ouverture d'une ligne de liste (U2-D4) : un signe « › », au nom que portait le bouton
 * plein, et dont la zone à toucher couvre toute la ligne (`.ouvre::after`, dans `styles.css`). Avec
 * `plein`, c'est le bouton de la suite de l'écran, écrit avec son mot (U2-D5) : la ligne n'en porte
 * pas un second. Ce mot est son nom, ou `mot` quand le nom en dit plus (« Lernen », pour « Lernen: »
 * suivi du titre de l'étape). Éteint, il n'ouvre rien, et sa ligne non plus.
 */
export function Ouvrir(props: {
  nom: string;
  ouvrir(): void;
  plein?: boolean;
  mot?: string;
  eteint?: boolean;
  /** Le `ref` du bouton, pour lui rendre le focus au retour de ce qu'il a ouvert. */
  repere?: typeof focaliser;
}) {
  const { nom, ouvrir, plein = false, mot, eteint = false, repere } = props;
  return (
    <button
      type="button"
      class={plein ? 'small-btn ouvre' : 'ouvre'}
      aria-label={plein && mot === undefined ? undefined : nom}
      disabled={eteint}
      ref={repere}
      onClick={ouvrir}
    >
      {plein ? (mot ?? nom) : <span aria-hidden="true">›</span>}
    </button>
  );
}

/** Donne le focus à l'élément qui apparaît (H:1773, H:1780, H:1853) : `ref` d'un bouton « Weiter ». */
export function focaliser(element: HTMLElement | null): void {
  element?.focus();
}

/** La propriété de la racine de la page qui porte la place gardée à la barre de réponse (U2-D14). */
export const PLACE_DE_LA_BARRE = '--place-barre';

/**
 * Le temps pendant lequel une barre dont le contenu vient de changer, ou la place d'une barre qui
 * vient de partir, n'écoute pas le doigt (U2-D15).
 */
const SURDITE_DE_LA_BARRE_MS = 400;

/**
 * La référence d'un écran qui s'ouvre sous le doigt (les notions que propose la fin d'une séance,
 * N4-D9) : monté, il n'écoute pas le doigt pendant le temps d'une barre de réponse, par la marque
 * `data-sourde`. Un second toucher au même endroit n'y choisit rien. Les touches du clavier ne
 * sont pas retenues.
 */
export function useSurditeAuMontage(): RefObject<HTMLDivElement | null> {
  const ecran = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = ecran.current;
    if (element === null) return;
    const minuterie = assourdir(element);
    return () => clearTimeout(minuterie);
  }, []);
  return ecran;
}

/** L'élément n'écoute pas le doigt, le temps d'une barre de réponse ; rend sa minuterie. */
function assourdir(element: HTMLElement): ReturnType<typeof setTimeout> {
  element.dataset.sourde = '';
  return setTimeout(() => delete element.dataset.sourde, SURDITE_DE_LA_BARRE_MS);
}

/**
 * Le titre d'un écran où l'on revient d'une carte (N4-D9) : il prend le focus, et la `section` qui le
 * porte n'écoute pas le doigt, le temps d'un second toucher.
 */
export function accueillirLeRetour(titre: HTMLElement): void {
  titre.focus();
  const ecran = titre.closest('section');
  if (ecran !== null) assourdir(ecran);
}

/** La minuterie du cours sourd : une seule pour la page, qui n'a qu'un cours ouvert. */
let minuterieDuCoursSourd: ReturnType<typeof setTimeout> | undefined;

/**
 * L'écran du cours change sous le doigt : un écran sans rien autour s'ouvre ou se quitte (U3-D12),
 * une fiche passe à une autre étape ou à un autre déroulé, un examen passe à une autre question ou
 * à la liste des siennes, « Abgeben » demande confirmation. Pendant le temps d'une barre de réponse,
 * la page n'écoute pas le doigt, pied de page et retour aux cours compris, par la marque
 * `data-cours-sourd` de `body` : le second de deux touchers ne donne pas une réponse, ne rend rien, n'ouvre pas
 * une autre ligne de la liste, et ne mène pas hors du cours. Les touches du clavier ne sont pas
 * retenues.
 */
export function assourdirLeCours(): void {
  // Lu ici et non à la fin du délai : un test se ferme avant elle, et sa page avec lui.
  const { body } = document;
  clearTimeout(minuterieDuCoursSourd);
  body.dataset.coursSourd = '';
  minuterieDuCoursSourd = setTimeout(() => {
    minuterieDuCoursSourd = undefined;
    delete body.dataset.coursSourd;
  }, SURDITE_DE_LA_BARRE_MS);
}

/** La minuterie de la place sourde d'une barre partie : une seule pour la page, qui n'a qu'une barre. */
let minuterieDeLaBarrePartie: ReturnType<typeof setTimeout> | undefined;

/** La place de la barre écoute de nouveau le doigt. */
function rendreLaPlaceAuDoigt(): void {
  clearTimeout(minuterieDeLaBarrePartie);
  minuterieDeLaBarrePartie = undefined;
  delete document.documentElement.dataset.barrePartie;
}

/**
 * Une barre s'en va. Si la page lui garde sa place, la question est encore posée, et ce qui la suit
 * peut être dans la page, sous le doigt qui vient de toucher la barre : pendant 400 ms, la feuille
 * de style pose sur cette place un socle qui garde le toucher (U2-D15).
 */
function assourdirLaPlaceDeLaBarre(): void {
  const racine = document.documentElement;
  if (racine.style.getPropertyValue(PLACE_DE_LA_BARRE) === '') return;
  clearTimeout(minuterieDeLaBarrePartie);
  racine.dataset.barrePartie = '';
  minuterieDeLaBarrePartie = setTimeout(rendreLaPlaceAuDoigt, SURDITE_DE_LA_BARRE_MS);
}

/** Garde à la barre de réponse `element` la place de sa hauteur, au pixel du dessus. */
function garderLaPlaceDe(element: HTMLElement): void {
  const hauteur = Math.ceil(element.getBoundingClientRect().height);
  document.documentElement.style.setProperty(PLACE_DE_LA_BARRE, `${hauteur}px`);
}

/**
 * La barre de réponse (U2-D13) : elle entoure, là où ils sont dans le document, les boutons qui font
 * avancer une question. Sur un écran tactile sans souris, la feuille de style la fixe au bas de
 * l'écran ; ailleurs elle n'a pas de boîte, et rien ne change. Tant que l'encart des nouveautés est
 * ouvert, elle ne porte pas la marque `au-bas` et reste à sa place dans la page : le début de
 * l'onglet se voit sous l'encart (U2-D2), sur une page retenue en haut (U2-D3).
 *
 * La page lui garde sa place (U2-D14) : sa hauteur, lue dès son rendu puis à chaque changement, va
 * sur la racine de la page, d'où la feuille de style la reporte sur la marge du bas. La barre qui
 * s'en va ne retire rien : la place reste tant que la question est posée (`useQuestionPosee`).
 *
 * `contenu` nomme ce que la barre porte. Quand il change, comme quand la barre paraît, elle n'écoute
 * pas le doigt pendant 400 ms (U2-D15) : un second toucher au même endroit ne répond pas à la
 * question d'après. Quand elle s'en va et que la question reste, sa place n'écoute pas le doigt
 * pendant ce même temps : le second toucher ne choisit pas une réponse de la page. Les touches du
 * clavier ne passent pas par elle, et ne sont pas retenues.
 */
export function BarreDeReponse(props: { contenu: string; children: ComponentChildren }) {
  const { encartOuvert } = useCours();
  const barre = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = barre.current;
    if (element === null) return;
    // Sa boîte entière : sa marge intérieure du bas suit le bord sûr de l'écran.
    const observateur = new ResizeObserver(() => garderLaPlaceDe(element));
    observateur.observe(element, { box: 'border-box' });
    return () => {
      observateur.disconnect();
      assourdirLaPlaceDeLaBarre();
    };
  }, []);
  // Dès qu'elle paraît, et dès que l'encart des nouveautés se referme et la laisse venir au bas de
  // l'écran : sans attendre l'observateur, qui passe après le défilement de la question (U2-D17).
  useLayoutEffect(() => {
    if (barre.current !== null) garderLaPlaceDe(barre.current);
  }, [encartOuvert]);
  // À chaque contenu neuf, sans le lire : c'est son changement qui rend la barre sourde.
  useLayoutEffect(() => {
    const element = barre.current;
    if (element === null) return;
    element.dataset.sourde = '';
    const minuterie = setTimeout(() => delete element.dataset.sourde, SURDITE_DE_LA_BARRE_MS);
    return () => clearTimeout(minuterie);
  }, [props.contenu]);
  return (
    <div class={encartOuvert ? 'barre-reponse' : 'barre-reponse au-bas'} ref={barre}>
      {props.children}
    </div>
  );
}

/**
 * À appeler par ce qui pose une question dont des boutons vont dans la barre de réponse : tant que
 * la question est posée, la page garde la place de sa dernière barre, même entre deux barres ; la
 * question partie, la page retrouve sa marge (U2-D14).
 */
export function useQuestionPosee(): void {
  useLayoutEffect(
    () => () => {
      document.documentElement.style.removeProperty(PLACE_DE_LA_BARRE);
      rendreLaPlaceAuDoigt();
    },
    [],
  );
}

/**
 * Le `ref` d'un champ qui prend le focus à son montage, sauf sous l'encart des nouveautés (U2-D3) :
 * le focus ferait défiler la page jusqu'au champ, et l'encart ne serait pas vu. Il vaut pour chaque
 * champ qui apparaît tant que l'encart est ouvert, celui de la question suivante compris. L'encart
 * refermé, le `ref` passe d'absent à `focaliser`, et Preact l'appelle : le champ prend alors le focus.
 */
export function useFocusAuMontage(): typeof focaliser | undefined {
  return useCours().encartOuvert ? undefined : focaliser;
}

/**
 * Le modèle avec ses repères `{nom}` remplacés par les valeurs en gras, comme le prototype les
 * montre. Un repère sans valeur reste tel quel, et une valeur n'est jamais relue comme un modèle.
 * `classe` va sur chaque `<b>`.
 */
export function enGras(
  modele: string,
  valeurs: Record<string, string>,
  classe?: string,
): ComponentChildren {
  return modele.split(/(\{[a-z_]+\})/).map((morceau) => {
    const nom = /^\{([a-z_]+)\}$/.exec(morceau)?.[1];
    return nom !== undefined && Object.hasOwn(valeurs, nom) ? (
      <b key={nom} class={classe}>
        {valeurs[nom]}
      </b>
    ) : (
      morceau
    );
  });
}

/**
 * Ce que montre une option d'un vrai/faux : ses codes (`VRAI`, `FAUX`, F1-D7) deviennent « Richtig »
 * et « Falsch ». À n'appeler que pour un vrai/faux : l'option d'un QCM peut s'écrire comme un code.
 */
export function libelleDOption(option: string, t: Record<CleTexteCours, string>): string {
  return option === VRAI ? t.feuille_richtig : option === FAUX ? t.feuille_falsch : option;
}

/**
 * Les choix d'une question à choix multiple (H:1899, H:2090, H:2135, H:2184) : un bouton par
 * option, numéroté comme la touche qui le choisit (`useTouches`). L'index de l'option est donné à
 * `choisir`.
 *
 * Avec `repondu`, la question est répondue et ses boutons ne répondent plus : la bonne réponse est
 * en vert (`right`) et un mauvais choix en rouge (`wrong`), comme dans le Quiz (H:1836-1859). Avec
 * `sansFaute` (le pré-test, B-D14), un mauvais choix prend le style neutre d'un choix (`sel`) : une
 * erreur de pré-test n'est pas une faute.
 */
export function Options(props: {
  options: readonly string[];
  choisir(i: number): void;
  repondu?: { choisie: number; reponse: string };
  sansFaute?: boolean;
  /** L'`id` donné à la bonne option, une fois répondu : le pré-test décrit sa suite par elle. */
  idDeLaBonne?: string;
  /** L'inverse à portées dont ce sont les options : chacune se dessine (MU1-D15). */
  portees?: UniteDeCarte;
}) {
  const { repondu } = props;
  const { t } = useCours();
  const nomDeLOption = useNomDeLOption(props.portees);
  // Ce qu'un lecteur d'écran lit d'une option : son rang pour une portée, son texte sinon.
  const oreille = useOreille();
  const sons = useSonsDesOptions(props.options);
  const dite = (option: string, i: number) => nomDeLOption(option, i) ?? `${i + 1} ${option}`;
  const classe = (option: string, i: number): string | undefined => {
    if (repondu === undefined) return undefined;
    if (option === repondu.reponse) return 'right';
    if (i !== repondu.choisie) return undefined;
    return props.sansFaute === true ? 'sel' : 'wrong';
  };
  return (
    <div
      class={`options${props.sansFaute === true ? ' sansfaute' : ''}${props.portees === undefined ? '' : ' en-portees'}`}
    >
      {props.options.map((option, i) => {
        const cle = `${i}|${option}`;
        const choix = (
          <button
            key={cle}
            type="button"
            id={classe(option, i) === 'right' ? props.idDeLaBonne : undefined}
            class={classe(option, i)}
            disabled={repondu !== undefined}
            // Sans faute, la bonne option n'est dite que par sa couleur : le lecteur d'écran la nomme.
            aria-label={
              props.sansFaute === true && classe(option, i) === 'right'
                ? `${dite(option, i)} (${t.heute_pretest_richtig})`
                : nomDeLOption(option, i)
            }
            onClick={() => props.choisir(i)}
          >
            <Touche rang={i + 1} />
            <PorteeOuTexte unite={props.portees} texte={option} />
          </button>
        );
        // Dans un cours de langue, le haut-parleur est à côté : le bouton garde son geste (LG3-D9).
        return oreille === undefined || props.portees !== undefined ? (
          choix
        ) : (
          <div key={cle} class="option-dite">
            {choix}
            <HautParleur son={sons?.[i]} texte={option} />
          </div>
        );
      })}
    </div>
  );
}

/**
 * Le chiffre du clavier qui choisit une option, devant son libellé. Sous un doigt, sans souris, il
 * ne s'affiche pas (U1, partie C).
 */
export function Touche({ rang }: { rang: number }) {
  return (
    <span class="touche">
      <span class="mono muted">{rang}</span>&nbsp;{' '}
    </span>
  );
}

/**
 * Le champ où l'on tape la réponse, et son bouton (H:2176). Ni majuscule automatique ni correcteur :
 * la graphie tapée est celle qui est jugée. `etiquette` remplace le nom accessible du champ
 * (`t.exercices_antwort` par défaut). Le champ prend le focus en apparaissant, sauf avec
 * `sansFocus` (plusieurs champs sur un même écran) et sous l'encart des nouveautés
 * (`useFocusAuMontage`). Avec `dansLaBarre`, pour une question seule à l'écran, « Prüfen » est dans
 * la barre de réponse, sans quitter son formulaire (U2-D13) ; une fiche, qui en porte plusieurs, ne
 * le demande pas.
 */
export function SaisieDeLaReponse(props: {
  onVerifier(saisie: string): void;
  etiquette?: string;
  sansFocus?: boolean;
  dansLaBarre?: boolean;
  /** Le texte pas encore vérifié, gardé par l'appelant : le champ le retrouve en revenant. */
  brouillon?: { texte: string; garder(texte: string): void };
}) {
  const { t } = useCours();
  const focus = useFocusAuMontage();
  const verifier = (
    <button type="submit" class="small-btn">
      {t.pruefen}
    </button>
  );
  return (
    <form
      class="typed"
      autocomplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        const champ = e.currentTarget.elements.namedItem('saisie') as HTMLInputElement;
        props.onVerifier(champ.value);
      }}
    >
      <input
        name="saisie"
        ref={props.sansFocus ? undefined : focus}
        aria-label={props.etiquette ?? t.exercices_antwort}
        placeholder={t.exercices_antwort_modele}
        {...SANS_CORRECTION}
        autocapitalize="off"
        // La touche de validation du clavier d'un téléphone, qui envoie le formulaire (U2-D16).
        enterkeyhint="done"
        defaultValue={props.brouillon?.texte}
        onInput={(e) => props.brouillon?.garder(e.currentTarget.value)}
      />
      {props.dansLaBarre ? (
        <BarreDeReponse contenu="verifier">{verifier}</BarreDeReponse>
      ) : (
        verifier
      )}
    </form>
  );
}

/** La couleur de chaque boîte, de 0 (neuve) à 5 (H:1700). */
export const COULEUR_DES_BOITES: readonly string[] = [
  '--box1',
  '--box1',
  '--box2',
  '--box3',
  '--box4',
  '--box5',
];
export const BOITES_REMPLIES: readonly number[] = [1, 2, 3, 4, 5];
/** La barre d'un chapitre : la part de chaque boîte de 1 à 5 ; les neuves restent au fond. */
export function Barre(props: { boites: number[]; total: number }) {
  const { boites, total } = props;
  return (
    <div class="bar" aria-hidden="true">
      {total > 0 &&
        BOITES_REMPLIES.map(
          (boite) =>
            boites[boite] > 0 && (
              <i
                key={boite}
                style={{
                  width: `${(boites[boite] / total) * 100}%`,
                  background: `var(${COULEUR_DES_BOITES[boite]})`,
                }}
              />
            ),
        )}
    </div>
  );
}

/**
 * Les jours de suite, sous le titre d'un écran de fin de la séance du jour (U2-D28), avec les mots
 * de la progression ; rien à zéro.
 */
export function ligneDeSerie(jours: number, t: Record<CleTexteCours, string>) {
  if (jours === 0) return null;
  const texte = jours === 1 ? t.progression_serie_1 : formater(t.progression_serie, { n: jours });
  return <p class="serie">{texte}</p>;
}

/** Le compte à rebours avant l'examen (A1-D8) ; rien sans examen ou après lui. */
export function ligneDExamen(jours: number | undefined, t: Record<CleTexteCours, string>) {
  if (jours === undefined) return null;
  const texte =
    jours === 0
      ? t.heute_examen_0
      : jours === 1
        ? t.heute_examen_1
        : formater(t.heute_examen_n, { n: jours });
  return <span class="examenline">{texte}</span>;
}
