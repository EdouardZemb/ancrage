// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useEtapeDHistorique } from './etape-dhistorique.js';

/*
 * L'historique du navigateur est joué par une pile écrite à la main : happy-dom, sur « retour »,
 * recharge la page au lieu d'émettre `popstate`.
 */

let pile: { chemin: string; etat: unknown }[];
let rang: number;

function aller(vers: number): void {
  rang = vers;
  window.dispatchEvent(new Event('popstate'));
}

beforeEach(() => {
  pile = [
    { chemin: '/cours/c/heute', etat: null },
    { chemin: '/cours/c/feuilles', etat: null },
  ];
  rang = 1;
  vi.spyOn(history, 'state', 'get').mockImplementation(() => pile[rang]?.etat);
  vi.spyOn(location, 'pathname', 'get').mockImplementation(() => pile[rang]?.chemin ?? '');
  vi.spyOn(history, 'pushState').mockImplementation((etat) => {
    pile = [...pile.slice(0, rang + 1), { chemin: pile[rang]?.chemin ?? '', etat }];
    rang++;
  });
  vi.spyOn(history, 'back').mockImplementation(() => aller(rang - 1));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Ecran(props: { ouvert: boolean; fermer(): void; gererLeDefilement?: boolean }) {
  const { gererLeDefilement } = props;
  const quitter = useEtapeDHistorique(props.ouvert, props.fermer, { gererLeDefilement });
  return (
    <button type="button" onClick={quitter}>
      zu
    </button>
  );
}

it('ouvrir_ajoute_une_seule_etape_et_retour_ferme', () => {
  const fermer = vi.fn();
  const { rerender } = render(<Ecran ouvert={false} fermer={fermer} />);
  expect(pile).toHaveLength(2);

  rerender(<Ecran ouvert={true} fermer={fermer} />);
  rerender(<Ecran ouvert={true} fermer={fermer} />);
  expect(pile).toHaveLength(3);
  expect(pile[2]?.chemin).toBe('/cours/c/feuilles');

  aller(1);

  expect(fermer).toHaveBeenCalledTimes(1);
});

it('le_bouton_ferme_une_fois_et_defait_l_etape', () => {
  const fermer = vi.fn();
  const { rerender } = render(<Ecran ouvert={false} fermer={fermer} />);
  const suivre = () => {
    fermer.mockImplementation(() => rerender(<Ecran ouvert={false} fermer={fermer} />));
  };
  rerender(<Ecran ouvert={true} fermer={fermer} />);
  suivre();

  fireEvent.click(screen.getByRole('button', { name: 'zu' }));

  expect(fermer).toHaveBeenCalledTimes(1);
  expect(rang).toBe(1);
});

it('sans_etape_le_bouton_ferme_sans_reculer', () => {
  const fermer = vi.fn();
  render(<Ecran ouvert={true} fermer={fermer} />);
  // Un toucher sur l'onglet déjà ouvert remplace l'entrée : la marque n'y est plus.
  pile[rang] = { chemin: '/cours/c/feuilles', etat: null };

  fireEvent.click(screen.getByRole('button', { name: 'zu' }));

  expect(fermer).toHaveBeenCalledTimes(1);
  expect(history.back).not.toHaveBeenCalled();
});

it('un_retour_vers_une_autre_adresse_ne_ferme_rien', () => {
  const fermer = vi.fn();
  render(<Ecran ouvert={true} fermer={fermer} />);

  aller(0);

  expect(fermer).not.toHaveBeenCalled();
});

it('une_etape_deja_la_ne_se_double_pas', () => {
  pile[1] = { chemin: '/cours/c/feuilles', etat: { etape: true } };

  render(<Ecran ouvert={true} fermer={vi.fn()} />);

  expect(pile).toHaveLength(2);
});

it('rechargee_la_page_defait_l_etape_que_plus_rien_n_occupe', () => {
  pile.push({ chemin: '/cours/c/feuilles', etat: { etape: true } });
  rang = 2;

  render(<Ecran ouvert={false} fermer={vi.fn()} />);

  expect(rang).toBe(1);
});

it('avancer_vers_une_etape_fermee_revient_a_l_ecran', () => {
  const fermer = vi.fn();
  const { rerender } = render(<Ecran ouvert={true} fermer={fermer} />);
  aller(1);
  rerender(<Ecran ouvert={false} fermer={fermer} />);

  aller(2);

  expect(rang).toBe(1);
  expect(fermer).toHaveBeenCalledTimes(1);
});

it('fermee_avant_que_le_retour_n_aboutisse_l_etape_ne_se_defait_qu_une_fois', () => {
  // Dans un navigateur, `back` n'aboutit qu'après le rendu de l'écran fermé.
  vi.mocked(history.back).mockImplementation(() => {});
  const fermer = vi.fn();
  const { rerender } = render(<Ecran ouvert={true} fermer={fermer} />);
  fireEvent.click(screen.getByRole('button', { name: 'zu' }));
  rerender(<Ecran ouvert={false} fermer={fermer} />);

  aller(1);

  expect(history.back).toHaveBeenCalledTimes(1);
});

it('demonte_l_ecran_n_ecoute_plus', () => {
  const fermer = vi.fn();
  const { unmount } = render(<Ecran ouvert={true} fermer={fermer} />);
  unmount();

  aller(1);

  expect(fermer).not.toHaveBeenCalled();
});

it('le_defilement_n_est_retire_au_navigateur_que_le_temps_de_l_etape_et_si_on_le_demande', async () => {
  const reglage = () => history.scrollRestoration;
  const unTour = () => new Promise((suite) => setTimeout(suite, 0));
  history.scrollRestoration = 'auto';
  const fermer = vi.fn();
  const { rerender } = render(<Ecran ouvert={true} fermer={fermer} />);
  expect(reglage()).toBe('auto');
  cleanup();

  const ecran = (ouvert: boolean) => <Ecran ouvert={ouvert} fermer={fermer} gererLeDefilement />;
  rerender(ecran(false));
  rerender(ecran(true));
  expect(reglage()).toBe('manual');
  aller(rang - 1);
  rerender(ecran(false));
  // Le navigateur rétablit le défilement après `popstate` : le réglage tient jusque-là.
  expect(reglage()).toBe('manual');
  await unTour();
  expect(reglage()).toBe('auto');
});

it('un_ecran_ferme_ne_defait_pas_l_etape_d_une_autre_adresse', () => {
  // Une étape laissée ouverte à la recherche, puis un autre onglet, dont l'écran n'a rien d'ouvert.
  pile = [
    { chemin: '/cours/c/recherche', etat: null },
    { chemin: '/cours/c/recherche', etat: { etape: true } },
    { chemin: '/cours/c/cartes', etat: null },
  ];
  rang = 2;
  render(<Ecran ouvert={false} fermer={vi.fn()} />);

  aller(1);

  expect(rang).toBe(1);
});
