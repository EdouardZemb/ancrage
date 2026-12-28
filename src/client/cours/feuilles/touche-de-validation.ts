/*
 * La touche de validation du clavier dans une tâche de fiche (U2-D16) : elle passe au champ suivant
 * de la tâche, puis à la suite. Le clavier d'un téléphone recouvre souvent le bouton qui la suit.
 */

/** Les champs d'une ligne encore ouverts : une réponse longue garde sa touche, qui va à la ligne. */
const CHAMPS = 'input:not(:disabled)';

/**
 * Une touche pressée dans une tâche : celle de validation, dans un champ d'une ligne, mène au champ
 * suivant ou, après le dernier, à la `suite`, qui reçoit les champs. Tenue, elle ne va pas plus loin.
 * `isComposing` ne la retient pas : un clavier de téléphone compose encore le mot qu'on vient de taper.
 */
export function validerLeChamp(
  e: KeyboardEvent,
  suite: (champs: readonly HTMLInputElement[]) => void,
): void {
  if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
  e.preventDefault();
  const tache = e.target.closest('.tache');
  if (e.repeat || tache === null) return;
  const champs = [...tache.querySelectorAll<HTMLInputElement>(CHAMPS)];
  const suivant = champs[champs.indexOf(e.target) + 1];
  if (suivant === undefined) suite(champs);
  else suivant.focus();
}

/**
 * Pour un bouton qui prend le focus en paraissant : la touche de validation, encore tenue depuis
 * l'écran d'avant, ne l'actionne pas.
 */
export function ignorerLaToucheTenue(e: KeyboardEvent): void {
  if (e.key === 'Enter' && e.repeat) e.preventDefault();
}
