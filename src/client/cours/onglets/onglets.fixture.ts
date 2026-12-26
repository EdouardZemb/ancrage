/*
 * Ce que les tests des onglets lisent et font à l'écran de la même façon (1f-D4 : une seule copie) :
 * la ligne de progression, les boutons d'options, ceux d'une question nommée (un `fieldset` des
 * feuilles) et une touche du clavier. Exclu de la construction, comme tout `*.fixture.*`.
 */
import { fireEvent, screen, within } from '@testing-library/preact';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { contexteDeTest, reponseDeTest } from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';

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

const enUneLigne = (texte: string | null): string => (texte ?? '').replace(/\s+/g, ' ').trim();

/**
 * Ce qu'un lecteur d'écran dit d'un élément après son nom (`aria-describedby`) : le texte de chaque
 * élément visé, ou son nom s'il en a un, dans l'ordre. Un `id` absent de la page est une
 * erreur.
 */
export function descriptionDe(element: Element): string {
  const ids = (element.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
  const textes = ids.map((id) => {
    const vise = document.getElementById(id);
    if (vise === null) throw new Error(`aria-describedby vise un id absent : ${id}`);
    return vise.getAttribute('aria-label') ?? textesDe(vise);
  });
  return enUneLigne(textes.join(' '));
}

/** Les textes d'un élément, séparés : ses enfants sont des blocs, que le navigateur sépare. */
function textesDe(element: Element): string {
  return Array.from(element.childNodes, (noeud) =>
    noeud.nodeType === Node.ELEMENT_NODE ? ` ${noeud.textContent} ` : noeud.textContent,
  ).join('');
}

/** Ce que disent les zones d'annonce de l'écran (`role="status"`), à la suite. */
export function texteAnnonce(): string {
  return enUneLigne(
    screen
      .queryAllByRole('status')
      .map((zone) => zone.textContent)
      .join(' '),
  );
}

/**
 * Un contexte dont les `vues` premières unités, du `module` s'il est donné, ont été répondues justes,
 * cinq par jour, dès le 1er octobre ; tous les chapitres choisis, les cartes à retourner.
 */
export function contexteVu(
  vues: number,
  champs: Record<string, unknown> = {},
  module?: string,
): ContexteCours {
  const cours = { ...coursServiDeTest(), ...champs } as CoursServi;
  const { unites } = contexteDeTest({ cours }).cours;
  const evenements: Evenement[] = unites
    .filter((unite) => module === undefined || unite.module === module)
    .slice(0, vues)
    .map(({ id }, i) => reponseDeTest(i, id, true, `2026-10-0${1 + Math.floor(i / 5)}`));
  const contexte = contexteDeTest({ cours, evenements });
  contexte.hasard = () => 0;
  const { cartes } = contexte.preferences;
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { ...cartes, chapitre: 'tous', saisie: false },
  };
  return contexte;
}
