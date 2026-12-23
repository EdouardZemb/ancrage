/*
 * Le verdict d'une réponse pour les lecteurs d'écran (L1), là où l'écran le dit par une couleur, une
 * place ou un mot barré. Deux voies, selon le focus (L1-D4) : un bouton de suite qui prend le focus
 * est décrit par le verdict (`aria-describedby`) ; sinon une `Annonce`, vide avant la réponse, le
 * reçoit. Un texte caché est toujours un élément à part, jamais dans le texte qu'il présente.
 */
import type { ComponentChildren } from 'preact';
import { useCours } from '../contexte-cours.js';
import type { CleTexteCours } from '../textes-cours.js';

/**
 * « Richtig! », ou « Leider falsch. Richtige Antwort: Vier ». Une réponse juste ne se redit pas : au
 * vrai/faux, « Richtig! Falsch » se contredirait.
 */
export function phraseDuVerdict(
  t: Record<CleTexteCours, string>,
  juste: boolean,
  reponse: string,
): string {
  return juste ? t.verdict_juste : `${t.verdict_fausse}. ${t.verdict_richtige_antwort} ${reponse}`;
}

/** Le verdict d'un terme ou d'une partie de mot, avec son sens (« gastr = Magen ») même s'il est juste. */
export function verdictAvecSens(
  t: Record<CleTexteCours, string>,
  juste: boolean,
  sens: string,
): string {
  return juste ? `${t.verdict_juste} ${sens}` : phraseDuVerdict(t, juste, sens);
}

/** Un texte pour les seuls lecteurs d'écran. */
export function HorsEcran(props: { id?: string; children: ComponentChildren }) {
  return (
    <span id={props.id} class="hors-ecran">
      {props.children}
    </span>
  );
}

/** « Deine Antwort: » ou « Richtige Antwort: », devant la réponse que l'écran barre ou met en gras. */
export function Repere(props: { de: 'donnee' | 'bonne' }) {
  const { t } = useCours();
  return (
    <HorsEcran>
      {props.de === 'donnee' ? t.verdict_deine_antwort : t.verdict_richtige_antwort}{' '}
    </HorsEcran>
  );
}

/**
 * Le verdict d'un élément que l'écran ne dit que par la couleur. `avecBonne` : la bonne réponse,
 * affichée, vient juste après.
 */
export function VerdictCache(props: { juste: boolean; avecBonne?: boolean }) {
  const { t } = useCours();
  if (props.juste) return <HorsEcran>{t.verdict_juste} </HorsEcran>;
  const suite = props.avecBonne === true ? ` ${t.verdict_richtige_antwort}` : '';
  return <HorsEcran>{`${t.verdict_fausse}.${suite} `}</HorsEcran>;
}

/** L'`id` de la zone qui dit le verdict d'un élément d'une fiche : son « Weiter » la relit. */
export const idDuVerdict = (element: string): string => `verdict-${element}`;

/**
 * La zone qui annonce : elle est là avant la réponse, vide, car une zone insérée déjà pleine n'est
 * pas toujours lue. `etape` change à chaque réponse : le nœud est alors neuf, et deux verdicts
 * identiques de suite s'annoncent tous deux.
 */
export function Annonce(props: { id?: string; etape?: number; texte: string | undefined }) {
  return (
    <div id={props.id} class="hors-ecran" role="status">
      {props.texte !== undefined && <p key={props.etape}>{props.texte}</p>}
    </div>
  );
}
