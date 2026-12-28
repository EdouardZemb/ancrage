import fs from 'node:fs';
import path from 'node:path';
import { expect, test, vi } from 'vitest';
import { annulationDeTest } from '../../domaine/evenements.fixture.js';
import type { Evenement } from '../../domaine/journal/evenement.js';
import { executer } from './cli-rapport.js';
import { coursDExemple, DOSSIER_EXEMPLE, journalDeCours } from './cours-exemple.fixture.js';
import {
  ecrireJournal,
  installerDossierTemporaire,
  passerEnWal,
} from './ecrire-journal.fixture.js';

const dossierDuTest = installerDossierTemporaire();
const base = () => path.join(dossierDuTest(), 'copie.sqlite');
const sortie = () => path.join(dossierDuTest(), 'rapport.html');
const cours = coursDExemple();
const AUJOURDHUI = '2026-03-02';

async function lancerLe(aujourdhui: string, ...argv: string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await executer(
    argv,
    { out: (ligne) => out.push(ligne), err: (ligne) => err.push(ligne) },
    { aujourdhui },
  );
  return { code, texte: [...out, ...err].join('\n') };
}

const lancer = (...argv: string[]) => lancerLe(AUJOURDHUI, ...argv);

/** Les arguments d'un rapport complet ; `en` en remplace ou en ajoute. */
const arguments_ = (...en: string[]) => [
  '--base',
  base(),
  '--cours',
  cours.cours.id,
  '--contenu',
  DOSSIER_EXEMPLE,
  '--sortie',
  sortie(),
  '--jusquau',
  '2026-05-01',
  ...en,
];

function actif(personne: number, debut = '2026-02-01'): Evenement[] {
  return journalDeCours(cours, {
    debut,
    jours: 28,
    parJour: 30,
    graine: personne,
    personne,
  });
}

function preparer(nombreDePersonnes = 3) {
  return ecrireJournal(
    base(),
    Array.from({ length: nombreDePersonnes }, (_, i) => actif(i + 1)),
  );
}

const rienEcrit = () => expect(fs.existsSync(sortie())).toBe(false);

test('un_usage_incorrect_rend_64_sans_rien_ecrire', async () => {
  preparer();
  expect((await lancer()).code).toBe(64);
  expect((await lancer('--base', base(), '--cours', cours.cours.id)).code).toBe(64);
  expect((await lancer(...arguments_('--autre', 'x'))).code).toBe(64);
  expect((await lancer(...arguments_('--jusquau', 'demain'))).code).toBe(64);
  rienEcrit();
});

test('une_personne_sans_accord_rend_64_et_un_accord_sans_personne_aussi', async () => {
  const personnes = preparer();
  const sans = await lancer(...arguments_('--personne', personnes[0]?.id ?? ''));
  expect(sans.code).toBe(64);
  expect(sans.texte).not.toContain(personnes[0]?.id);
  expect((await lancer(...arguments_('--accord', '25/02/2026'))).code).toBe(64);
  rienEcrit();
});

test('une_date_d_accord_mal_formee_ou_future_rend_64', async () => {
  const personnes = preparer();
  const id = personnes[0]?.id ?? '';
  for (const accord of ['2026-02-25', '31/02/2026', '5/2/2026', '03/03/2026', '', 'hier']) {
    const resultat = await lancer(...arguments_('--personne', id, '--accord', accord));
    expect(resultat.code, accord).toBe(64);
    expect(resultat.texte).not.toContain(id);
  }
  rienEcrit();
});

test('un_accord_du_jour_est_accepte', async () => {
  const personnes = preparer();
  const resultat = await lancer(
    ...arguments_('--personne', personnes[0]?.id ?? '', '--accord', '02/03/2026'),
  );
  expect(resultat.code).toBe(0);
});

test('une_sortie_dans_un_depot_git_est_refusee', async () => {
  preparer();
  fs.mkdirSync(path.join(dossierDuTest(), 'depot', '.git'), { recursive: true });
  fs.mkdirSync(path.join(dossierDuTest(), 'depot', 'sous', 'dossier'), { recursive: true });
  for (const chemin of [
    path.join(dossierDuTest(), 'depot', 'rapport.html'),
    path.join(dossierDuTest(), 'depot', 'sous', 'dossier', 'rapport.html'),
  ]) {
    const resultat = await lancer(
      '--base',
      base(),
      '--cours',
      cours.cours.id,
      '--contenu',
      DOSSIER_EXEMPLE,
      '--sortie',
      chemin,
      '--jusquau',
      '2026-05-01',
    );
    expect(resultat.code).toBe(64);
    expect(resultat.texte).toMatch(/dépôt git/);
    expect(fs.existsSync(chemin)).toBe(false);
  }
});

test('un_dossier_de_sortie_absent_rend_64', async () => {
  preparer();
  const resultat = await lancer(
    ...arguments_().map((a) =>
      a === sortie() ? path.join(dossierDuTest(), 'absent', 'r.html') : a,
    ),
  );
  expect(resultat.code).toBe(64);
});

test('un_fichier_existant_n_est_ecrase_qu_avec_ecraser', async () => {
  preparer();
  fs.writeFileSync(sortie(), 'ancien');
  expect((await lancer(...arguments_())).code).toBe(64);
  expect(fs.readFileSync(sortie(), 'utf8')).toBe('ancien');
  expect((await lancer(...arguments_('--ecraser'))).code).toBe(0);
  expect(fs.readFileSync(sortie(), 'utf8')).toContain('<!doctype html>');
});

test('une_base_un_contenu_ou_un_cours_illisibles_rendent_1_sans_rien_ecrire', async () => {
  expect((await lancer(...arguments_())).code).toBe(1);
  preparer();
  expect(
    (
      await lancer(
        ...arguments_().map((a) =>
          a === DOSSIER_EXEMPLE ? path.join(dossierDuTest(), 'vide') : a,
        ),
      )
    ).code,
  ).toBe(1);
  expect(
    (await lancer(...arguments_().map((a) => (a === cours.cours.id ? 'z9999999' : a)))).code,
  ).toBe(1);
  rienEcrit();
});

test('une_personne_inconnue_rend_1_sans_repeter_son_identifiant', async () => {
  preparer();
  const resultat = await lancer(
    ...arguments_('--personne', 'identifiant-secret-inconnu', '--accord', '25/02/2026'),
  );
  expect(resultat.code).toBe(1);
  expect(resultat.texte).not.toContain('identifiant-secret-inconnu');
  rienEcrit();
});

test('les_reponses_annulees_passent_au_rapport_et_une_personne_qui_n_a_qu_elles_rend_1', async () => {
  const journal = actif(1);
  const annulees = journal.slice(0, 7);
  const annuler = (reponse: Evenement, rang: number) =>
    annulationDeTest(rang + 1, reponse, '2026-03-01T09:00:00.000+01:00');
  const [une] = journal;
  if (une === undefined) throw new Error('un journal vide');
  const personnes = ecrireJournal(base(), [
    [...journal, ...annulees.map(annuler)],
    [une, annuler(une, 0)],
  ]);
  const rapportDe = (rang: number) =>
    lancer(...arguments_('--personne', personnes[rang]?.id ?? '', '--accord', '25/02/2026'));

  const sansReponse = await rapportDe(1);
  expect(sansReponse.code).toBe(1);
  expect(sansReponse.texte).toContain('sans réponse qui compte');
  rienEcrit();

  expect((await rapportDe(0)).code).toBe(0);
  expect(fs.readFileSync(sortie(), 'utf8')).toContain('Réponses annulées : 7.');
});

test('un_rapport_d_ensemble_s_ecrit_sans_rien_qui_nomme_une_personne', async () => {
  const personnes = preparer();
  const avant = fs.readFileSync(base());
  const resultat = await lancer(...arguments_());
  expect(resultat.code).toBe(0);
  const html = fs.readFileSync(sortie(), 'utf8');
  expect(html).toContain('chiffres d’ensemble');
  expect(html).toContain('<svg');
  for (const personne of personnes) {
    for (const texte of [resultat.texte, html]) {
      expect(texte).not.toContain(personne.id);
      expect(texte).not.toContain(personne.nom);
    }
  }
  // Ni la base ni son dossier n'ont bougé.
  expect(fs.readFileSync(base()).equals(avant)).toBe(true);
  expect(fs.readdirSync(dossierDuTest()).sort()).toEqual(['copie.sqlite', 'rapport.html']);
});

test('un_rapport_d_ensemble_de_deux_personnes_s_arrete_aux_totaux', async () => {
  preparer(2);
  const resultat = await lancer(...arguments_());
  expect(resultat.code).toBe(0);
  expect(resultat.texte).toMatch(/moins de trois/);
  expect(fs.readFileSync(sortie(), 'utf8')).not.toContain('<svg');
});

test('un_rapport_de_personne_dit_l_accord_et_ne_nomme_personne', async () => {
  const personnes = preparer();
  const resultat = await lancer(
    ...arguments_('--personne', personnes[1]?.id ?? '', '--accord', '25/02/2026'),
  );
  expect(resultat.code).toBe(0);
  const html = fs.readFileSync(sortie(), 'utf8');
  expect(html).toContain('Accord donné le 25/02/2026, d’après la déclaration du responsable');
  expect(html).toContain('la personne suivie');
  for (const personne of personnes) {
    for (const texte of [resultat.texte, html]) {
      expect(texte).not.toContain(personne.id);
      expect(texte).not.toContain(personne.nom);
    }
  }
  // Ses seuls chiffres : 28 jours de 30 réponses.
  expect(html).toContain('840 réponses');
});

test('la_date_d_examen_du_manifeste_sert_a_defaut_de_jusquau', async () => {
  // Trois personnes actives au jour du rapport : leurs journaux finissent le 28/03/2030, dans les 28 jours.
  ecrireJournal(
    base(),
    [1, 2, 3].map((personne) => actif(personne, '2030-03-01')),
  );
  const sansOption = arguments_().filter(
    (a, i, tous) => a !== '--jusquau' && tous[i - 1] !== '--jusquau',
  );
  // Le rapport est daté de trois mois avant l'examen de l'exemple : la projection reste courte.
  const resultat = await lancerLe('2030-04-05', ...sansOption);
  expect(resultat.code).toBe(0);
  // Le manifeste de l'exemple fixe l'examen au 30/06/2030.
  expect(fs.readFileSync(sortie(), 'utf8')).toContain('examen le 30/06/2030');
});

test('une_copie_brute_en_wal_rend_1_et_dit_vacuum_into_sans_rien_creer', async () => {
  preparer();
  passerEnWal(base());
  const avant = fs.readdirSync(dossierDuTest()).sort();
  const resultat = await lancer(...arguments_());
  expect(resultat.code).toBe(1);
  expect(resultat.texte).toContain('VACUUM INTO');
  rienEcrit();
  expect(fs.readdirSync(dossierDuTest()).sort()).toEqual(avant);
});

test('une_date_de_depuis_mal_formee_ou_future_rend_64_sans_rien_ecrire', async () => {
  preparer();
  for (const depuis of ['2026-02-30', '2026-2-15', '15/02/2026', '', 'hier']) {
    const resultat = await lancer(...arguments_('--depuis', depuis));
    expect(resultat.code, depuis).toBe(64);
    expect(resultat.texte, depuis).toContain(
      '--depuis doit être un jour du calendrier, AAAA-MM-JJ',
    );
  }
  const future = await lancer(...arguments_('--depuis', '2026-03-03'));
  expect(future.code).toBe(64);
  expect(future.texte).toContain('--depuis ne peut pas être dans le futur');
  const sansValeur = await lancer(...arguments_('--depuis'));
  expect(sansValeur.code).toBe(64);
  expect(sansValeur.texte).toContain('usage :');
  rienEcrit();
});

test('une_date_de_depuis_mal_formee_est_refusee_avant_de_lire_la_base', async () => {
  // Aucune base n'existe : une lecture rendrait 1, le contrôle de la date rend 64. « hier » se
  // classe après le jour du rapport (« h » après « 2 ») : seule une date du passé, mais fausse,
  // prouve que le contrôle du calendrier précède la lecture.
  for (const depuis of ['2026-02-30', 'hier']) {
    expect((await lancer(...arguments_('--depuis', depuis))).code, depuis).toBe(64);
  }
  rienEcrit();
});

test('une_fenetre_du_jour_du_rapport_est_acceptee', async () => {
  preparer();
  expect((await lancer(...arguments_('--depuis', '2026-03-02'))).code).toBe(0);
});

test('le_jour_du_rapport_est_le_jour_utc_du_poste', async () => {
  preparer();
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(new Date('2026-03-02T23:30:00.000Z'));
    const lancerSansContexte = async (...argv: string[]) => {
      const err: string[] = [];
      const code = await executer(argv, { out: () => undefined, err: (ligne) => err.push(ligne) });
      return { code, texte: err.join('\n') };
    };
    // La date locale d'un poste en avance d'une heure sur UTC est déjà le 03/03 : refusée.
    const future = await lancerSansContexte(...arguments_('--depuis', '2026-03-03'));
    expect(future.code).toBe(64);
    expect(future.texte).toContain('--depuis ne peut pas être dans le futur');
    rienEcrit();
    expect((await lancerSansContexte(...arguments_('--depuis', '2026-03-02'))).code).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

test('la_fenetre_de_la_commande_passe_au_rapport', async () => {
  const personnes = preparer();
  const id = personnes[0]?.id ?? '';
  const dUnePersonne = await lancer(
    ...arguments_('--personne', id, '--accord', '25/02/2026', '--depuis', '2026-02-15'),
  );
  expect(dUnePersonne.code).toBe(0);
  expect(fs.readFileSync(sortie(), 'utf8')).toContain('840 réponses, dont 420 dans la fenêtre · ');
  const ensemble = await lancer(...arguments_('--depuis', '2026-02-15', '--ecraser'));
  expect(ensemble.code).toBe(0);
  expect(fs.readFileSync(sortie(), 'utf8')).toContain('<strong>La fenêtre.</strong>');
});
