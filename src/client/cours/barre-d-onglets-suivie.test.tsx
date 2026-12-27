// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBarreDOnglets } from './barre-d-onglets.js';

/*
 * La barre d'un écran (U2-D24), suivie tant qu'elle est montée. Le suivi se voit à l'observateur de
 * taille que la barre reçoit : happy-dom ne calcule aucune géométrie.
 */
let observateurs: { arrete: boolean; cible?: Element }[] = [];

beforeEach(() => {
  observateurs = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly etat: (typeof observateurs)[number] = { arrete: false };
      constructor() {
        observateurs.push(this.etat);
      }
      observe(cible: Element) {
        this.etat.cible = cible;
      }
      disconnect() {
        this.etat.arrete = true;
      }
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Sonde({ montee = true, choisi }: { montee?: boolean; choisi: string }) {
  const tenir = useBarreDOnglets(choisi);
  if (!montee) return <p>retiré</p>;
  return (
    <div role="tablist" ref={tenir}>
      {['un', 'deux'].map((nom) => (
        <button key={nom} type="button" role="tab" aria-selected={nom === choisi}>
          {nom}
        </button>
      ))}
    </div>
  );
}

describe('useBarreDOnglets', () => {
  it('la_barre_montee_est_suivie', () => {
    const { getByRole } = render(<Sonde choisi="un" />);
    expect(observateurs).toStrictEqual([{ arrete: false, cible: getByRole('tablist') }]);
  });

  it('un_autre_rendu_ne_la_suit_pas_deux_fois', () => {
    const { rerender } = render(<Sonde choisi="un" />);
    rerender(<Sonde choisi="deux" />);
    expect(observateurs).toHaveLength(1);
  });

  // Un droit retiré puis rendu démonte la barre, puis en monte une autre.
  it('une_barre_demontee_n_est_plus_suivie_et_la_suivante_l_est', () => {
    const { getByRole, rerender } = render(<Sonde choisi="un" />);
    const premiere = getByRole('tablist');
    rerender(<Sonde choisi="un" montee={false} />);
    expect(observateurs).toStrictEqual([{ arrete: true, cible: premiere }]);

    rerender(<Sonde choisi="un" />);
    const seconde = getByRole('tablist');
    expect(seconde).not.toBe(premiere);
    expect(observateurs).toStrictEqual([
      { arrete: true, cible: premiere },
      { arrete: false, cible: seconde },
    ]);
  });

  it('l_ecran_parti_la_barre_n_est_plus_suivie', () => {
    const { unmount } = render(<Sonde choisi="un" />);
    unmount();
    expect(observateurs.map(({ arrete }) => arrete)).toStrictEqual([true]);
  });

  it('l_onglet_choisi_est_ramene_quand_il_change', () => {
    const { getByRole, rerender } = render(<Sonde choisi="un" />);
    // Une barre de 200 px qui montre 300 à 500 de ses 800 px ; « deux » y va de 40 à 120.
    const barre = getByRole('tablist');
    const defilements: number[] = [];
    Object.defineProperties(barre, {
      clientWidth: { get: () => 200 },
      scrollWidth: { get: () => 800 },
      scrollLeft: { get: () => 300, set: (valeur: number) => defilements.push(valeur) },
    });
    getByRole('tab', { name: 'deux' }).getBoundingClientRect = () =>
      ({ left: 40 - 300, width: 80 }) as DOMRect;

    rerender(<Sonde choisi="un" />);
    expect(defilements).toStrictEqual([]);
    rerender(<Sonde choisi="deux" />);
    expect(defilements).toStrictEqual([16]);
  });
});
