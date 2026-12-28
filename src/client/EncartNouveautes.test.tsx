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
  return {
    ...reel,
    NOUVEAUTES: [entree(1, '2026-12-23'), entree(2)],
    ECRITE_LE: { 1: '2026-11-24', 2: '2026-11-27' },
  };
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
  rendreDansLApp(
    <EncartNouveautes langue="de" languesDesCours={['de']} />,
    contexteAppDeTest({ moi: MOI }),
  );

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
  // Le bloc, et une entrée repliable par nouveauté (U5-D8).
  expect(document.querySelectorAll('details')).toHaveLength(3);
});

it('dans_un_cours_une_ligne_est_en_tete_et_les_autres_sont_repliees', () => {
  // U2-D2 : l'écran d'un cours tient l'état de l'encart, et n'en montre qu'une ligne.
  plus.push('b', 'c');
  const etats: boolean[] = [];
  function DansUnCours() {
    const etat = useEncartNouveautes();
    etats.push(etat.aMontrer !== undefined);
    return (
      <EncartNouveautesTenu langue="de" languesDesCours={['de']} etat={etat} lignesEnTete={1} />
    );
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
  rendreDansLApp(
    <EncartNouveautes langue="de" languesDesCours={['de']} />,
    contexteAppDeTest({ moi: MOI }),
  );

  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  expect(document.querySelector('details')).toBeNull();
});

it('l_encart_montre_la_derniere_et_dit_la_notice_manquee', () => {
  rendreDansLApp(
    <EncartNouveautes langue="de" languesDesCours={['de']} />,
    contexteAppDeTest({ moi: MOI }),
  );

  // Dans la langue demandée, et non celle de la personne.
  const encart = within(screen.getByRole('region', { name: de.nouveautes_titre }));
  expect(encart.getAllByRole('listitem').map((ligne) => ligne.textContent)).toEqual(['Neuheit 2']);
  const lien = encart.getByRole('link', { name: de.nouveautes_lire_la_notice });
  expect(lien.getAttribute('href')).toBe('/confidentialite');
});

it('sans_changement_de_la_notice_l_encart_n_en_parle_pas', () => {
  marquer(1);
  rendreDansLApp(
    <EncartNouveautes langue="de" languesDesCours={['de']} />,
    contexteAppDeTest({ moi: MOI }),
  );

  expect(screen.getByText('Neuheit 2')).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
});

it('il_ne_surgit_pas_apres_le_montage', () => {
  // La date de création arrive en pleine séance (le réseau revient) : rien ne bouge à l'écran.
  const sansDate: Moi = { ...MOI, creeLe: undefined };
  const { rerender } = rendreDansLApp(
    <EncartNouveautes langue="de" languesDesCours={['de']} />,
    contexteAppDeTest({ moi: sansDate }),
  );
  rerender(
    dansLApp(
      <EncartNouveautes langue="de" languesDesCours={['de']} />,
      contexteAppDeTest({ moi: MOI }),
    ),
  );

  expect(screen.queryByRole('region')).toBeNull();
});

it('stockage_bloque_il_s_affiche_et_se_ferme', () => {
  const bloque = () => {
    throw new Error('données bloquées');
  };
  vi.stubGlobal('localStorage', { getItem: bloque, setItem: bloque });
  rendreDansLApp(
    <EncartNouveautes langue="de" languesDesCours={['de']} />,
    contexteAppDeTest({ moi: MOI }),
  );

  fireEvent.click(screen.getByRole('button', { name: de.nouveautes_compris }));
  expect(screen.queryByRole('region')).toBeNull();
  vi.unstubAllGlobals();
});

it('le_compte_les_garde_toutes_la_plus_recente_d_abord', () => {
  marquer(2);
  rendreDansLApp(<ToutesLesNouveautes />, contexteAppDeTest({ moi: MOI }));

  expect(screen.getByText(fr.nouveautes_titre).tagName).toBe('SUMMARY');
  // U5-D8 : chacune sous le jour où elle a été écrite, la première seule ouverte.
  const entrees = Array.from(
    document.querySelectorAll<HTMLDetailsElement>('details.toutes-les-nouveautes details'),
  );
  expect(entrees.map((entree) => entree.querySelector('summary')?.textContent)).toEqual([
    '27 novembre 2026',
    '24 novembre 2026',
  ]);
  expect(entrees.map((entree) => entree.open)).toEqual([true, false]);
  expect(within(entrees[1] as HTMLElement).getByText('Nouveauté 1')).toBeTruthy();
  expect(screen.getAllByRole('listitem').map((ligne) => ligne.textContent)).toEqual([
    'Nouveauté 2',
    'Nouveauté 1',
  ]);
  // La notice, sous la seule nouveauté qui l'annonce.
  expect(screen.getAllByText(fr.nouveautes_notice)).toHaveLength(1);
});

/** Les lignes de l'encart, et la phrase de la notice sans son lien. */
function lignesEtNotice(): { lignes: (string | null)[]; notice: string | undefined } {
  const encart = within(screen.getByRole('region'));
  const lien = encart.queryByRole('link');
  return {
    lignes: encart.getAllByRole('listitem').map((ligne) => ligne.textContent),
    notice: lien?.parentElement?.firstChild?.textContent?.trim(),
  };
}

it('dans_un_cours_l_encart_nomme_un_bouton_de_l_application_comme_l_ecran', () => {
  // U2-D26 : un cours en allemand, une personne dont l'interface est en français. L'en-tête affiche
  // « Compte » et le pied de page « Confidentialité » ; les onglets restent en allemand.
  plus.push('«Konto» steht neben «Suchen».');
  function DansUnCours() {
    const etat = useEncartNouveautes();
    return (
      <EncartNouveautesTenu langue="de" languesDesCours={['de']} etat={etat} lignesEnTete={1} />
    );
  }
  rendreDansLApp(<DansUnCours />, contexteAppDeTest({ moi: MOI }));

  expect(lignesEtNotice()).toEqual({
    lignes: ['Neuheit 2', '«Compte» steht neben «Suchen».'],
    notice: 'Auch die Seite «Confidentialité» hat sich geändert.',
  });
});

it('dans_un_cours_en_francais_une_interface_en_allemand_garde_ses_noms', () => {
  plus.push('« Compte » est à côté de « Chercher ».');
  rendreDansLApp(
    <EncartNouveautes langue="fr" languesDesCours={['fr']} />,
    contexteAppDeTest({ moi: { ...MOI, langue: 'de' }, langue: 'de' }),
  );

  expect(lignesEtNotice()).toEqual({
    lignes: ['Nouveauté 2', '« Konto » est à côté de « Chercher ».'],
    notice: 'La page « Datenschutz » a changé elle aussi.',
  });
});

it('a_l_accueil_l_encart_nomme_un_bouton_d_un_cours_dans_la_langue_des_cours', () => {
  // La ligne est dans la langue de la personne ; ses cours sont tous en allemand.
  plus.push('Dans « Aujourd’hui », touche « Compte ».');
  rendreDansLApp(
    <EncartNouveautes langue="fr" languesDesCours={['de', 'de']} />,
    contexteAppDeTest({ moi: MOI }),
  );

  expect(lignesEtNotice()).toEqual({
    lignes: ['Nouveauté 2', 'Dans « Heute », touche « Compte ».'],
    notice: fr.nouveautes_notice,
  });
});

it('a_l_accueil_des_cours_de_deux_langues_donnent_les_deux_noms_et_sans_cours_rien_ne_change', () => {
  plus.push('Dans « Aujourd’hui », touche « Compte ».');
  rendreDansLApp(
    <EncartNouveautes langue="fr" languesDesCours={['de', 'fr']} />,
    contexteAppDeTest({ moi: MOI }),
  );
  expect(lignesEtNotice().lignes).toEqual([
    'Nouveauté 2',
    'Dans « Aujourd’hui » (« Heute »), touche « Compte ».',
  ]);

  cleanup();
  rendreDansLApp(
    <EncartNouveautes langue="fr" languesDesCours={[]} />,
    contexteAppDeTest({ moi: MOI }),
  );
  expect(lignesEtNotice().lignes).toEqual([
    'Nouveauté 2',
    'Dans « Aujourd’hui », touche « Compte ».',
  ]);
});

it('la_liste_du_compte_garde_la_langue_de_la_personne', () => {
  // Elle n'est pas l'encart : aucun nom n'y est remplacé, quels que soient les cours.
  plus.push('Dans « Aujourd’hui », touche « Compte ».');
  rendreDansLApp(<ToutesLesNouveautes />, contexteAppDeTest({ moi: MOI }));

  expect(screen.getAllByRole('listitem').map((ligne) => ligne.textContent)).toEqual([
    'Nouveauté 2',
    'Dans « Aujourd’hui », touche « Compte ».',
    'Nouveauté 1',
  ]);
  expect(screen.getAllByText(fr.nouveautes_notice)).toHaveLength(1);
});

it('la_date_d_une_nouveaute_suit_la_langue_de_la_personne', () => {
  rendreDansLApp(<ToutesLesNouveautes />, contexteAppDeTest({ moi: MOI, langue: 'de' }));
  const dates = Array.from(document.querySelectorAll('details details > summary'));
  expect(dates.map((date) => date.textContent)).toEqual(
    ['27', '24'].map((jour) => `${jour}. November 2026`),
  );
});
