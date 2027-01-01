/*
 * Le formulaire d'une carte (ADR-0024) : ses valeurs en textes à taper, une ligne par élément d'une liste, et
 * l'inverse. Ce que la personne n'a pas changé ne part pas : une correction ne dit que ce qu'elle corrige.
 */
import {
  AIDE_MAXIMALE,
  CHAMPS,
  type Champ,
  LISTE_MAXIMALE,
  LONGUEUR_MAXIMALE,
  memeValeur,
  type Valeur,
  type ValeursDeCarte,
} from './champs.js';
import type { CorrectionProposee } from './proposition.js';

/** Ce qu'il ne faut pas dire, et pourquoi. */
export interface FauxPoint {
  texte: string;
  pourquoi: string;
}

/** Ce que tient chaque case du formulaire. Une liste se tape une ligne par élément. */
export interface SaisieDeCarte {
  recto: string;
  verso: string;
  aide: string;
  reponses: string;
  indispensables: string;
  enPlus: string;
  aNePasDire: FauxPoint[];
  faussesReponses: string;
  faussesQuestions: string;
}

/** Autant de lignes que le contrôle en admet : toutes se montrent, vides ou non. */
export const FAUX_POINTS = 3;

const enLignes = (liste: readonly string[] | undefined) => (liste ?? []).join('\n');

/** Un texte de carte tient en une ligne : un retour tapé y vaut une espace. */
const enUneLigne = (texte: string) => texte.replace(/\s+/g, ' ').trim();

const lignes = (texte: string) =>
  texte
    .split('\n')
    .map(enUneLigne)
    .filter((ligne) => ligne !== '');

/** La liste tapée ; `null` sans aucune ligne. */
const liste = (texte: string) => {
  const ecrites = lignes(texte);
  return ecrites.length === 0 ? null : ecrites;
};

export function versSaisie(valeurs: ValeursDeCarte): SaisieDeCarte {
  const { definition, distracteurs } = valeurs;
  return {
    recto: valeurs.recto,
    verso: valeurs.verso,
    aide: valeurs.aide ?? '',
    reponses: enLignes(valeurs.reponses ?? []),
    indispensables: enLignes(definition?.indispensables),
    enPlus: enLignes(definition?.enPlus),
    aNePasDire: Array.from({ length: FAUX_POINTS }, (_, rang) => ({
      texte: definition?.aNePasDire?.[rang]?.texte ?? '',
      pourquoi: definition?.aNePasDire?.[rang]?.pourquoi ?? '',
    })),
    faussesReponses: enLignes(distracteurs?.verso),
    faussesQuestions: enLignes(distracteurs?.recto),
  };
}

/** Les valeurs que la saisie décrit, dans la forme de `valeursDe`. */
export function depuisSaisie(saisie: SaisieDeCarte): ValeursDeCarte {
  const enPlus = liste(saisie.enPlus);
  const aNePasDire = saisie.aNePasDire
    .map(({ texte, pourquoi }) => ({ texte: enUneLigne(texte), pourquoi: enUneLigne(pourquoi) }))
    .filter(({ texte, pourquoi }) => texte !== '' || pourquoi !== '')
    .map(({ texte, pourquoi }) => (pourquoi === '' ? { texte } : { texte, pourquoi }));
  const indispensables = lignes(saisie.indispensables);
  const sansPoints = indispensables.length === 0 && enPlus === null && aNePasDire.length === 0;
  const verso = liste(saisie.faussesReponses);
  const recto = liste(saisie.faussesQuestions);
  return {
    recto: enUneLigne(saisie.recto),
    verso: enUneLigne(saisie.verso),
    aide: enUneLigne(saisie.aide) || null,
    reponses: liste(saisie.reponses),
    definition: sansPoints
      ? null
      : {
          indispensables,
          ...(enPlus === null ? {} : { enPlus }),
          ...(aNePasDire.length === 0 ? {} : { aNePasDire }),
        },
    distracteurs:
      recto === null && verso === null
        ? null
        : { ...(recto === null ? {} : { recto }), ...(verso === null ? {} : { verso }) },
  };
}

/** Ce qui part au serveur : chaque champ changé, avec le texte que l'écran montrait. */
export function changements(lues: ValeursDeCarte, saisie: SaisieDeCarte): CorrectionProposee {
  const tapees = depuisSaisie(saisie);
  return Object.fromEntries(
    CHAMPS.filter((champ) => !memeValeur(lues[champ], tapees[champ])).map((champ) => [
      champ,
      { avant: lues[champ], apres: tapees[champ] },
    ]),
  );
}

/** Ce qui manque à une saisie, et que l'écran dit sans demander au serveur. */
export type Manque = 'vide' | 'trop_long' | 'trop_de_lignes' | 'points';

const textesDe = (valeur: Valeur): string[] =>
  typeof valeur === 'string' ? [valeur] : Object.values(valeur ?? {}).flatMap(textesDe);

/** Le champ et le manque, dans l'ordre du formulaire ; les règles du contenu restent au serveur. */
export function manquesDe(saisie: SaisieDeCarte): { champ: Champ; manque: Manque }[] {
  const valeurs = depuisSaisie(saisie);
  return CHAMPS.flatMap((champ) => {
    const manque = manqueDe(champ, valeurs);
    return manque === undefined ? [] : [{ champ, manque }];
  });
}

function manqueDe(champ: Champ, valeurs: ValeursDeCarte): Manque | undefined {
  const valeur = valeurs[champ];
  if (valeur === '') return 'vide';
  const maximum = champ === 'aide' ? AIDE_MAXIMALE : LONGUEUR_MAXIMALE;
  if (textesDe(valeur).some((texte) => texte.length > maximum)) return 'trop_long';
  const { reponses, distracteurs, definition } = valeurs;
  if (champ === 'definition' && definition !== null) {
    const { indispensables, enPlus, aNePasDire } = definition;
    const faux = aNePasDire?.some(({ texte }) => texte === '');
    const bons =
      indispensables.length >= 2 && indispensables.length <= 4 && (enPlus?.length ?? 0) <= 3;
    return bons && !faux ? undefined : 'points';
  }
  const trop = (l: readonly string[] | null | undefined) => (l?.length ?? 0) > LISTE_MAXIMALE;
  const tropDeLignes =
    (champ === 'reponses' && trop(reponses)) ||
    (champ === 'distracteurs' && (trop(distracteurs?.recto) || trop(distracteurs?.verso)));
  return tropDeLignes ? 'trop_de_lignes' : undefined;
}
