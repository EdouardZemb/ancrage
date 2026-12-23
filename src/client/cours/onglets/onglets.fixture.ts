/*
 * Ce que les tests des onglets lisent et font à l'écran de la même façon (1f-D4 : une seule copie) :
 * la ligne de progression, les boutons d'options, ceux d'une question nommée (un `fieldset` des
 * feuilles) et une touche du clavier. Exclu de la construction, comme tout `*.fixture.*`.
 */
import { fireEvent, screen, within } from '@testing-library/preact';

export function progression(): string {
  return document.querySelector('.progressline')?.textContent ?? '';
}

export function boutons(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('.options button'));
}

/** Le texte d'une option, sans son numéro. */
export function texteDe(bouton: HTMLButtonElement): string {
  return (bouton.textContent ?? '').replace(/^\d\s+/, '');
}

/** Les boutons d'options du groupe que nomme `groupe` (la question d'une tâche de feuille). */
export function optionsDe(groupe: string): HTMLButtonElement[] {
  const boutons = within(screen.getByRole('group', { name: groupe })).getAllByRole(
    'button',
  ) as HTMLButtonElement[];
  // « Fehler melden » est dans le groupe de sa question, une fois répondue : ce n'est pas une option.
  return boutons.filter((bouton) => bouton.closest('.signaler') === null);
}

/** Choisit l'option `option` dans le groupe que nomme `groupe`. */
export function choisirDans(groupe: string, option: string): void {
  const choisie = optionsDe(groupe).find((x) => texteDe(x) === option);
  if (choisie === undefined) throw new Error(`« ${groupe} » n'a pas l'option « ${option} »`);
  fireEvent.click(choisie);
}

/** Clique le bouton que nomme `libelle`. */
export function cliquer(libelle: string): void {
  fireEvent.click(screen.getByRole('button', { name: libelle }));
}

/** Choisit l'option de ce texte dans la question posée. */
export function choisir(option: string): void {
  const choisie = boutons().find((x) => texteDe(x) === option);
  if (choisie === undefined) throw new Error(`Pas d'option « ${option} »`);
  fireEvent.click(choisie);
}

export function touche(key: string): void {
  fireEvent.keyDown(window, { key });
}

/** Les groupes d'un `select` : le nom de chaque `optgroup` et le texte de ses options. */
export function groupesDe(choix: HTMLSelectElement): [string, (string | null)[]][] {
  return Array.from(choix.querySelectorAll('optgroup')).map((groupe) => [
    groupe.label,
    Array.from(groupe.querySelectorAll('option')).map((option) => option.textContent),
  ]);
}

/** Les options d'un `select` qui ne sont dans aucun groupe : leur valeur et leur texte. */
export function optionsHorsGroupes(choix: HTMLSelectElement): [string, string | null][] {
  return Array.from(choix.querySelectorAll(':scope > option')).map((option) => [
    (option as HTMLOptionElement).value,
    option.textContent,
  ]);
}
