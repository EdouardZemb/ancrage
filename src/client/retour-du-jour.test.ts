import { expect, it, vi } from 'vitest';
import { surRetourUnAutreJour } from './retour-du-jour.js';

/* Le retour sur la page un autre jour (M12-D6). */

/** Un document dont le test fixe la visibilité. */
class FauxDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
}

function passerA(document: FauxDocument, etat: DocumentVisibilityState): void {
  document.visibilityState = etat;
  document.dispatchEvent(new Event('visibilitychange'));
}

function installer(jours: string[]) {
  const document = new FauxDocument();
  const rappel = vi.fn();
  let rang = 0;
  const lire = () => jours[Math.min(rang++, jours.length - 1)] as string;
  const retirer = surRetourUnAutreJour(lire, rappel, document as unknown as Document);
  return { document, rappel, retirer };
}

it('le_retour_sur_la_page_un_autre_jour_rappelle', () => {
  const { document, rappel } = installer(['2026-10-17', '2026-10-18']);

  passerA(document, 'visible');

  expect(rappel).toHaveBeenCalledTimes(1);
});

it('le_retour_sur_la_page_le_meme_jour_ne_rappelle_pas', () => {
  const { document, rappel } = installer(['2026-10-17', '2026-10-17']);

  passerA(document, 'visible');

  expect(rappel).not.toHaveBeenCalled();
});

it('le_passage_en_arriere_plan_ne_rappelle_pas_meme_un_autre_jour', () => {
  const { document, rappel } = installer(['2026-10-17', '2026-10-18']);

  passerA(document, 'hidden');

  expect(rappel).not.toHaveBeenCalled();
});

it('le_jour_rappele_devient_le_jour_de_reference', () => {
  const { document, rappel } = installer(['2026-10-17', '2026-10-18', '2026-10-18', '2026-10-19']);

  passerA(document, 'visible');
  passerA(document, 'visible');
  passerA(document, 'visible');

  expect(rappel).toHaveBeenCalledTimes(2);
});

it('retire_l_ecoute', () => {
  const { document, rappel, retirer } = installer(['2026-10-17', '2026-10-18']);

  retirer();
  passerA(document, 'visible');

  expect(rappel).not.toHaveBeenCalled();
});
