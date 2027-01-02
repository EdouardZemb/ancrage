/*
 * Ce qui fait d'un état d'onglet une séance en cours (2a-D3). Les formes sont structurelles et
 * minimales : les types des onglets ne sont pas importés.
 */

/** Quiz, Wörter, Schemata, Übungen : au moins une réponse. Ces séries n'ont pas de fin. */
export function serieCommencee(s: { faites: number }): boolean {
  return s.faites > 0;
}

/**
 * Karteikarten : au moins une carte faite, et la file n'est pas vide. Une descente n'y change rien :
 * la carte manquée d'où elle part attend dans la file. Une explication ouverte se lit jusqu'au bout,
 * même sous la première carte, et la carte où l'on revient reste posée : fermer l'explication est une
 * navigation, qui sans cela appliquerait la mise à jour (N5-D11). Une définition montrée en points se
 * juge de même (N6-D10). Un terme vérifié ne se compte qu'à « Weiter » : son verdict aussi (H1-D5).
 */
export function cartesEnCours(s: {
  seance: { faites: number; file: readonly unknown[] };
  carte?: { verdict?: unknown; mecanisme?: string; coches?: readonly number[] };
}): boolean {
  const { carte } = s;
  const geste =
    carte?.mecanisme !== undefined ||
    carte?.coches !== undefined ||
    (carte?.verdict ?? null) !== null;
  return (s.seance.faites > 0 || geste) && s.seance.file.length > 0;
}

/** Ce que la question de tête dit d'elle : son état, et son niveau s'il est haut. */
interface QuestionPosee {
  genre: string;
  etat?: { retournee: boolean; verdict?: unknown; mecanisme?: string; coches?: readonly number[] };
  haute?: { niveau: string };
}

/**
 * La réponse est montrée, ses points à cocher : celle d'une question « expliquer » ou « transférer »
 * (N3-D11), ou une définition en points, dont l'état porte `coches` dès qu'elle est retournée (N6-D10).
 */
export function pointsMontres(question: QuestionPosee | null | undefined): boolean {
  if (question?.etat?.coches !== undefined) return true;
  const niveau = question?.haute?.niveau;
  return niveau !== undefined && niveau !== 'discerner' && question?.etat?.retournee === true;
}

/**
 * « Heute » : la file n'est pas vide, et une réponse a été comptée ou attend sa suite. La file
 * n'avance qu'à la suite : sans `repondue`, la séance ne serait pas en cours pendant le verdict de
 * la première réponse. Une réponse montrée en points, à cocher, retient de même la séance (N3-D11). Une
 * descente ouverte est en cours même quand la file est vide (N2-D9), la carte d'une notion proposée à la
 * fin aussi (N4-D7). Une explication ouverte, ou lue sous la carte posée, retient la séance avant toute
 * réponse aussi (N5-D11), et le verdict d'un terme tapé, que « Weiter » compte (H1-D5).
 */
export function heuteEnCours(s: {
  seance: { faites: number; file: readonly unknown[] };
  repondue: boolean | null;
  question?: QuestionPosee | null;
  descente?: { ouverte: unknown };
  horizon?: { posee: unknown };
}): boolean {
  if (s.horizon !== undefined && s.horizon.posee !== null) return true;
  if (s.descente !== undefined && s.descente.ouverte !== null) return true;
  return (
    s.seance.file.length > 0 &&
    (s.seance.faites > 0 ||
      s.repondue !== null ||
      (s.question?.etat?.verdict ?? null) !== null ||
      pointsMontres(s.question) ||
      s.question?.etat?.mecanisme !== undefined)
  );
}

/** Le pré-test de « Heute » : au moins une réponse, et une question qui reste (B-D16). */
export function pretestEnCours(
  e: { faites: number; rang: number; questions: readonly unknown[] } | null,
): boolean {
  return e !== null && e.faites > 0 && e.rang < e.questions.length;
}

/** Une étape de la journée (LG5) : la règle après une réponse, la chose à dire une fois le modèle montré. */
export function etapeDuJourEnCours(
  e: { genre: 'regle' | 'phrases'; faites: number } | { genre: 'parler'; montree: boolean } | null,
): boolean {
  if (e === null) return false;
  return e.genre === 'parler' ? e.montree : e.faites > 0;
}

/** Prüfung : un passage commencé et pas remis. */
export function examenEnCours(p: { resultat: unknown } | null): boolean {
  return p !== null && p.resultat === null;
}

/** Arbeitsblätter : au moins une réponse, et une tâche qui reste. */
export function feuilleEnCours(
  d: { resultats: Record<string, boolean>; rang: number } | null,
  nombreDeTaches: number,
): boolean {
  return d !== null && Object.keys(d.resultats).length > 0 && d.rang < nombreDeTaches;
}

/**
 * Arbeitsblätter, une tâche (2b-D5) : au moins un élément dont l'état n'est plus celui qu'il a
 * reçu (`initiaux`), à la valeur près. Un élément revenu à son état initial (une case vidée, un
 * terme rendu à la réserve) ne compte plus. Elle couvre la saisie qu'aucune réponse ne garde
 * encore : une tâche jugée d'un coup par « Prüfen », avant ce clic.
 */
export function tacheEntamee(
  etats: Readonly<Record<string, unknown>>,
  initiaux: Readonly<Record<string, unknown>>,
): boolean {
  return Object.keys(etats).some((id) => !memeValeur(etats[id], initiaux[id]));
}

/** Deux états égaux, à la valeur près : des valeurs simples, des tableaux et des objets. */
function memeValeur(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const gauche = a as Record<string, unknown>;
  const droite = b as Record<string, unknown>;
  const cles = Object.keys(gauche);
  return (
    cles.length === Object.keys(droite).length &&
    cles.every((cle) => Object.hasOwn(droite, cle) && memeValeur(gauche[cle], droite[cle]))
  );
}

/** Berichte : au moins une réponse (terme ou question), et pas encore le bilan. */
export function texteEnCours(
  l: { phase: string; resultats: readonly unknown[]; reponses: readonly unknown[] } | null,
): boolean {
  return l !== null && l.phase !== 'bilan' && (l.resultats.length > 0 || l.reponses.length > 0);
}
