// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import type { Moi } from './api.js';
import { contexteAppDeTest, dansLApp, rendreDansLApp } from './contexte.fixture.js';
import {
  EncartNouveautes,
  EncartNouveautesTenu,
  ToutesLesNouveautes,
  useEncartNouveautes,
} from './EncartNouveautes.js';
import { textes } from './textes.js';

/** Les lignes que la seconde nouveauté porte en plus de la première. */
const plus = vi.hoisted((): string[] => []);

// Une liste inventée : la vraie change à chaque version.
vi.mock('./nouveautes.js', async (original) => {
  const reel = await original<typeof import('./nouveautes.js')>();
  const entree = (numero: number, notice?: string) => ({
    numero,
    comptesAvant: '2027-01-11',
    ...(notice === undefined ? {} : { notice }),
    // Lues à l'affichage : chaque test choisit les siennes.
    get lignes() {
      const suite = numero === 2 ? plus : [];
      return { de: [`Neuheit ${numero}`, ...suite], fr: [`Nouveauté ${numero}`, ...suite] };
    },
  });
  return { ...reel, NOUVEAUTES: [entree(1, '2026-12-23'), entree(2)] };
});

const { de, fr } = textes;
const MOI: Moi = {
  id: 'p-lernende',
  nomAffiche: 'Lernende Test',
  langue: 'fr',
  proprietaire: false,
  creeLe: '2026-10-12T08:00:00.000Z',
};
const marquer = (numero: number) =>
  localStorage.setItem(`ancrage.nouveautes.${MOI.id}`, String(numero));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  plus.length = 0;
});

it('au_dela_de_trois_lignes_l_encart_replie_la_suite_et_le_compte_montre_tout', () => {
  plus.push('b', 'c', 'd', 'e');
  rendreDansLApp(<EncartNouveautes langue="de" />, contexteAppDeTest({ moi: MOI }));

  const suite = screen.getByText('Weitere Neuerungen (2)').closest('details');
  expect(suite?.open).toBe(false);
  const lignes = screen.getAllByRole('listitem');
  expect(lignes.map((ligne) => ligne.textContent)).toEqual(['Neuheit 2', 'b', 'c', 'd', 'e']);
  expect(lignes.filter((ligne) => suite?.contains(ligne)).map((l) => l.textContent)).toEqual([
    'd',
    'e',
  ]);

  cleanup();
  rendreDansLApp(<ToutesLesNouveautes />, contexteAppDeTest({ moi: MOI }));
  expect(screen.getAllByRole('listitem')).toHaveLength(6);
  expect(document.querySelectorAll('details')).toHaveLength(1);
});

it('dans_un_cours_une_ligne_est_en_tete_et_les_autres_sont_repliees', () => {
  // U2-D2 : l'écran d'un cours tient l'état de l'encart, et n'en montre qu'une ligne.
  plus.push('b', 'c');
  const etats: boolean[] = [];
  function DansUnCours() {
    const etat = useEncartNouveautes();
    etats.push(etat.aMontrer !== undefined);
    return <EncartNouveautesTenu langue="de" etat={etat} lignesEnTete={1} />;
  }
  rendreDansLApp(<DansUnCours />, contexteAppDeTest({ moi: MOI }));

  const suite = screen.getByText('Weitere Neuerungen (2)').closest('details');
  expect(suite?.open).toBe(false);
  const lignes = screen.getAllByRole('listitem');
  expect(lignes.filter((ligne) => !suite?.contains(ligne)).map((l) => l.textContent)).toEqual([
    'Neuheit 2',
  ]);
  expect(lignes.filter((ligne) => suite?.contains(ligne)).map((l) => l.textContent)).toEqual([
    'b',
    'c',
  ]);
  // La notice manquée reste dite, hors du pli.
  expect(suite?.contains(screen.getByRole('link', { name: de.nouveautes_lire_la_notice }))).toBe(
    false,
  );

  // « Verstanden » : l'écran apprend que l'encart est fermé, et l'appareil garde la marque.
  fireEvent.click(screen.getByRole('button', { name: de.nouveautes_compris }));
  expect(screen.queryByRole('region')).toBeNull();
  expect(etats.at(0)).toBe(true);
  expect(etats.at(-1)).toBe(false);
  // La marque est le dernier numéro de la vraie liste, que ce test ne remplace qu'à l'affichage.
  expect(localStorage.getItem(`ancrage.nouveautes.${MOI.id}`)).not.toBeNull();
});

it('jusqu_a_trois_lignes_rien_n_est_replie', () => {
  plus.push('b', 'c');
  rendreDansLApp(<EncartNouveautes langue="de" />, contexteAppDeTest({ moi: MOI }));

  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  expect(document.querySelector('details')).toBeNull();
});

it('l_encart_montre_la_derniere_et_dit_la_notice_manquee', () => {
  rendreDansLApp(<EncartNouveautes langue="de" />, contexteAppDeTest({ moi: MOI }));

  // Dans la langue demandée, et non celle de la personne.
  const encart = within(screen.getByRole('region', { name: de.nouveautes_titre }));
  expect(encart.getAllByRole('listitem').map((ligne) => ligne.textContent)).toEqual(['Neuheit 2']);
  const lien = encart.getByRole('link', { name: de.nouveautes_lire_la_notice });
  expect(lien.getAttribute('href')).toBe('/confidentialite');
});

it('sans_changement_de_la_notice_l_encart_n_en_parle_pas', () => {
  marquer(1);
  rendreDansLApp(<EncartNouveautes langue="de" />, contexteAppDeTest({ moi: MOI }));

  expect(screen.getByText('Neuheit 2')).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
});

it('il_ne_surgit_pas_apres_le_montage', () => {
  // La date de création arrive en pleine séance (le réseau revient) : rien ne bouge à l'écran.
  const sansDate: Moi = { ...MOI, creeLe: undefined };
  const { rerender } = rendreDansLApp(
    <EncartNouveautes langue="de" />,
    contexteAppDeTest({ moi: sansDate }),
  );
  rerender(dansLApp(<EncartNouveautes langue="de" />, contexteAppDeTest({ moi: MOI })));

  expect(screen.queryByRole('region')).toBeNull();
});

it('stockage_bloque_il_s_affiche_et_se_ferme', () => {
  const bloque = () => {
    throw new Error('données bloquées');
  };
  vi.stubGlobal('localStorage', { getItem: bloque, setItem: bloque });
  rendreDansLApp(<EncartNouveautes langue="de" />, contexteAppDeTest({ moi: MOI }));

  fireEvent.click(screen.getByRole('button', { name: de.nouveautes_compris }));
  expect(screen.queryByRole('region')).toBeNull();
  vi.unstubAllGlobals();
});

it('le_compte_les_garde_toutes_la_plus_recente_d_abord', () => {
  marquer(2);
  rendreDansLApp(<ToutesLesNouveautes />, contexteAppDeTest({ moi: MOI }));

  expect(screen.getByText(fr.nouveautes_titre).tagName).toBe('SUMMARY');
  expect(screen.getAllByRole('listitem').map((ligne) => ligne.textContent)).toEqual([
    'Nouveauté 2',
    'Nouveauté 1',
  ]);
  // La notice, sous la seule nouveauté qui l'annonce.
  expect(screen.getAllByText(fr.nouveautes_notice)).toHaveLength(1);
});
