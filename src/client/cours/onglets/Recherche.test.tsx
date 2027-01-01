// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { CHAPITRE_1, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { SeanceCartes } from '../../../domaine/seances/cartes.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { CLE_SEANCE_IMPOSEE, ContexteDuCours } from '../contexte-cours.js';
import { avecLaProprieteAutocorrect, correctionDe } from '../sans-correction.fixture.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Cartes } from './Cartes.js';
import { Recherche } from './Recherche.js';

avecLaProprieteAutocorrect();

afterEach(cleanup);

const t = TEXTES_COURS.de;

/* Un cours d'un seul chapitre, inventé (invariant 7). */
interface CarteDeTest {
  id: string;
  type: string;
  recto: string;
  verso: string;
  aide?: string;
  confonduAvec?: string;
  reponses?: string[];
}
const carte = (id: string, recto: string, verso: string, plus: Partial<CarteDeTest> = {}) => ({
  id,
  type: 'w',
  recto,
  verso,
  ...plus,
});

function coursDe(cartes: CarteDeTest[], planning?: unknown): CoursServi {
  const servi = coursServiDeTest();
  const chapitre = servi.modules.find((module) => module.id === CHAPITRE_1);
  return {
    ...servi,
    planning,
    modules: [{ ...chapitre, titre: 'Küche', numero: 7, cartes }],
  } as unknown as CoursServi;
}

const CARTES = [
  carte('aaaaaaa1', 'Kelle', 'zum Schöpfen', {
    aide: 'reimt sich auf Welle',
    confonduAvec: 'aaaaaaa2',
    reponses: ['Kelle', 'Schöpflöffel'],
  }),
  carte('aaaaaaa2', 'Sieb', 'zum Trennen'),
];

function rendre(cours: CoursServi = coursDe(CARTES), memoire = new Map<string, unknown>()) {
  const contexte = contexteDeTest({ cours, memoire });
  rendreDansLeCours(<Recherche />, contexte);
  return contexte;
}

const champ = () => screen.getByLabelText(t.recherche_champ) as HTMLInputElement;
const taper = (value: string) => fireEvent.input(champ(), { target: { value } });
const resultats = () => screen.queryAllByRole('listitem');
/** Les morceaux d'un résultat, dans l'ordre : ce que la ligne montre, sans son bouton d'ouverture. */
const morceaux = (resultat: HTMLElement) =>
  [...(resultat.querySelector('.corps')?.children ?? [])].map((morceau) => morceau.textContent);

it('encart_ouvert_le_champ_attend_et_prend_le_focus_quand_il_se_ferme', () => {
  // U2-D3 : la recherche rechargée sous l'encart des nouveautés n'ouvre pas le clavier.
  const contexte = { ...contexteDeTest({ cours: coursDe(CARTES) }), encartOuvert: true };
  const vue = rendreDansLeCours(<Recherche />, contexte);
  expect(document.activeElement).toBe(document.body);

  vue.rerender(
    <ContexteDuCours.Provider value={{ ...contexte, encartOuvert: false }}>
      <Recherche />
    </ContexteDuCours.Provider>,
  );
  expect(document.activeElement).toBe(champ());
});

it('le_clavier_ne_corrige_pas_la_recherche', () => {
  // U2-D21 : écrit en propriété, « off » était une chaîne non vide, que le navigateur lisait vraie.
  rendre();
  expect(correctionDe(champ())).toBe('off');
});

it('dit_quoi_faire_avant_deux_lettres_puis_cherche_au_fil_de_la_frappe', () => {
  rendre();
  const consigne = formater(t.recherche_consigne, { n: 2 });
  expect(document.activeElement).toBe(champ());
  expect(screen.getByText(consigne)).toBeTruthy();

  taper('k');
  expect(screen.getByText(consigne)).toBeTruthy();
  expect(resultats()).toHaveLength(0);

  taper('ke');
  expect(resultats()).toHaveLength(1);
  expect(screen.getByText(t.recherche_une)).toBeTruthy();

  taper('zum');
  expect(resultats()).toHaveLength(2);
  expect(screen.getByText(formater(t.recherche_n, { n: 2 }))).toBeTruthy();

  taper('zumz');
  expect(resultats()).toHaveLength(0);
  expect(screen.getByText(t.recherche_aucun)).toBeTruthy();
});

it('un_resultat_montre_le_terme_la_definition_l_aide_le_chapitre_et_l_etape', () => {
  const etape = (titre: string, semaine: number) => ({ titre, semaine, modules: [CHAPITRE_1] });
  rendre(coursDe(CARTES, { etapes: [etape('Woche 1', 1), etape('Woche 2', 2)] }));

  taper('schöpflöffel');

  expect(morceaux(resultats()[0])).toEqual([
    'Kellezum Schöpfen',
    // Le recto, repris parmi les réponses, ne se redit pas.
    'Schöpflöffel',
    `${t.aide_titre}reimt sich auf Welle${t.aide_confusion} Sieb – zum Trennen`,
    // La première étape qui nomme le chapitre.
    '7 · Küche · Woche 1',
  ]);
});

it('une_etape_que_le_chapitre_nomme_deja_ne_s_ecrit_qu_une_fois', () => {
  // Le nom du chapitre finit par ce qui ouvre le titre de l'étape : ce morceau ne se redit pas.
  const etape = { titre: 'Küche – Geräte und Besteck', semaine: 1, modules: [CHAPITRE_1] };
  rendre(coursDe(CARTES, { etapes: [etape] }));
  taper('sieb');
  expect(resultats()[0].querySelector('.meta:last-of-type')?.textContent).toBe(
    '7 · Küche – Geräte und Besteck',
  );
});

it('un_resultat_ouvre_sa_carte_en_tete_de_la_serie_de_son_chapitre', () => {
  const memoire = new Map<string, unknown>();
  // Une série des cartes est en cours, et une séance d'examen imposée : la recherche les remplace.
  memoire.set('cartes', 'une série en cours');
  memoire.set(CLE_SEANCE_IMPOSEE, 'les fautes du dernier examen');
  const contexte = rendre(undefined, memoire);
  taper('sieb');
  // U2-D4, U2-D5 : la ligne s'ouvre par un signe au nom de « Lernen », et la recherche ne porte
  // aucun bouton plein.
  const bouton = screen.getByRole('button', { name: t.apercu_lernen });
  expect(bouton.className).toBe('ouvre');
  expect(bouton.textContent).toBe('›');
  expect(bouton.parentElement).toBe(resultats()[0]);
  expect(document.querySelectorAll('.small-btn')).toHaveLength(0);
  fireEvent.click(bouton);

  // U5-D3 : la série commence par l'unité directe de la carte trouvée, puis continue par la série
  // de son chapitre, sans la redire, et sans la marque de l'examen.
  expect(contexte.changerPreferences).toHaveBeenCalledWith(
    expect.objectContaining({ cartes: expect.objectContaining({ chapitre: CHAPITRE_1 }) }),
  );
  expect(contexte.oublierEtatDOnglet).toHaveBeenCalledExactlyOnceWith('cartes');
  expect(memoire.has('cartes')).toBe(false);
  const imposee = memoire.get(CLE_SEANCE_IMPOSEE) as SeanceCartes;
  const ids = imposee.file.map(({ id }) => id);
  expect(ids[0]).toBe('aaaaaaa2');
  expect(new Set(ids).size).toBe(ids.length);
  // Les deux cartes du chapitre sont neuves, dans leurs deux sens : la suite les porte toutes.
  expect([...ids].sort()).toEqual(
    ['aaaaaaa1', 'aaaaaaa1:inverse', 'aaaaaaa2', 'aaaaaaa2:inverse'].sort(),
  );
  expect(imposee).toMatchObject({ faites: 0, justes: 0, deLExamen: false });
  expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('cartes');
});

it('la_serie_ouverte_est_celle_du_chapitre_de_la_carte_dans_le_sens_choisi', () => {
  // Deux chapitres : la suite ne prend que celui de la carte trouvée, dans le sens des préférences.
  const servi = coursDe(CARTES);
  const [cuisine] = servi.modules;
  const cours = {
    ...servi,
    modules: [
      cuisine,
      {
        ...cuisine,
        id: 'bad00001',
        titre: 'Bad',
        numero: 8,
        cartes: [carte('bbbbbbb1', 'Wanne', 'zum Baden')],
      },
    ],
  } as unknown as CoursServi;
  const memoire = new Map<string, unknown>();
  const base = contexteDeTest({ cours, memoire });
  const contexte = {
    ...base,
    preferences: {
      ...base.preferences,
      cartes: { ...base.preferences.cartes, sens: 'direct' as const },
    },
  };
  rendreDansLeCours(<Recherche />, contexte);
  taper('sieb');
  fireEvent.click(screen.getByRole('button', { name: t.apercu_lernen }));

  const imposee = memoire.get(CLE_SEANCE_IMPOSEE) as SeanceCartes;
  expect(imposee.file.map(({ id }) => id).sort()).toEqual(['aaaaaaa1', 'aaaaaaa2']);
  expect(imposee.file[0]?.id).toBe('aaaaaaa2');
});

it('la_carte_ouverte_se_pose_d_abord_et_sa_reponse_part_avec_le_mode_des_cartes', () => {
  const memoire = new Map<string, unknown>();
  const cours = coursDe(CARTES);
  rendre(cours, memoire);
  taper('sieb');
  fireEvent.click(screen.getByRole('button', { name: t.apercu_lernen }));
  cleanup();

  // L'onglet des cartes, sur la série que la recherche a imposée.
  const base = contexteDeTest({ cours, memoire });
  const contexte = {
    ...base,
    preferences: {
      ...base.preferences,
      cartes: { ...base.preferences.cartes, chapitre: CHAPITRE_1 },
    },
  };
  // `EcranCours` la passe à l'onglet, telle qu'elle est gardée.
  const imposee = memoire.get(CLE_SEANCE_IMPOSEE) as SeanceCartes;
  rendreDansLeCours(<Cartes seanceImposee={imposee} />, contexte);
  expect(document.querySelector('.card .front')?.textContent).toContain('Sieb');
  fireEvent.click(screen.getByRole('button', { name: t.cartes_retourner }));
  fireEvent.click(screen.getByRole('button', { name: t.cartes_su }));
  expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith('aaaaaaa2', true, 'retournee');
});

it('sans_planning_le_chapitre_seul_et_sans_aide_rien', () => {
  rendre();

  taper('sieb');

  expect(morceaux(resultats()[0])).toEqual(['Siebzum Trennen', '7 · Küche']);
});

it('au_dela_de_trente_dit_combien_il_en_reste', () => {
  const cartes = Array.from({ length: 34 }, (_, n) =>
    carte(`aaaaaa${10 + n}`, `Topf ${10 + n}`, 'x'),
  );
  rendre(coursDe(cartes));

  taper('topf');

  expect(resultats()).toHaveLength(30);
  expect(screen.getByText(formater(t.recherche_n, { n: 34 }))).toBeTruthy();
  expect(screen.getByText(formater(t.recherche_reste, { n: 4 }))).toBeTruthy();
});

it('un_bouton_montre_trente_resultats_de_plus_et_une_saisie_changee_revient_a_trente', () => {
  const cartes = Array.from({ length: 64 }, (_, n) =>
    carte(`aaaaaa${10 + n}`, `Topf ${10 + n}`, 'x'),
  );
  const memoire = new Map<string, unknown>();
  rendre(coursDe(cartes), memoire);
  taper('topf');
  expect(resultats()).toHaveLength(30);

  fireEvent.click(screen.getByRole('button', { name: formater(t.recherche_plus, { n: 30 }) }));
  expect(resultats()).toHaveLength(60);
  expect(screen.getByText(formater(t.recherche_reste, { n: 4 }))).toBeTruthy();

  // Le nombre montré se garde avec la saisie : au retour d'une carte, la liste est la même.
  cleanup();
  rendre(coursDe(cartes), memoire);
  expect(resultats()).toHaveLength(60);

  // Le bouton dit ce qu'il reste à montrer, puis s'en va avec la phrase.
  fireEvent.click(screen.getByRole('button', { name: formater(t.recherche_plus, { n: 4 }) }));
  expect(resultats()).toHaveLength(64);
  expect(screen.queryByRole('button', { name: /zeigen/ })).toBeNull();
  expect(screen.queryByText(/weitere/)).toBeNull();
  // Le bouton parti, le focus est sur le premier résultat qu'il a ajouté, pas perdu.
  expect(document.activeElement).toBe(resultats()[60]);

  taper('topf 1');
  taper('topf');
  expect(resultats()).toHaveLength(30);
});

it('la_saisie_est_gardee_et_le_clavier_ne_cache_pas_ses_resultats_au_retour', () => {
  const memoire = new Map<string, unknown>();
  rendre(undefined, memoire);
  taper('sieb');
  cleanup();

  rendre(undefined, memoire);

  expect(champ().value).toBe('sieb');
  expect(resultats()).toHaveLength(1);
  expect(document.activeElement).not.toBe(champ());
});

it('entree_ferme_le_clavier_et_rien_ne_s_enregistre', () => {
  const contexte = rendre();
  taper('sieb');

  const envoi = fireEvent.submit(champ().form as HTMLFormElement);

  // Sans `preventDefault`, le navigateur rechargerait la page avec la saisie.
  expect(envoi).toBe(false);
  expect(document.activeElement).not.toBe(champ());
  expect(resultats()).toHaveLength(1);
  expect(contexte.enregistrer).not.toHaveBeenCalled();
});

it('une_carte_tiree_se_trouve_mais_ne_s_ouvre_pas_a_feuilleter', () => {
  const tirage = { portee: 'sol', de: 'C', a: 'g', secondes: 60, seuil: 30 };
  rendre(
    coursDe([
      carte('aaaaaaa1', 'Kelle', 'zum Schöpfen', { musique: { tirage } } as Partial<CarteDeTest>),
      carte('aaaaaaa2', 'Kellner', 'bringt das Essen'),
    ]),
  );
  taper('kell');
  expect(resultats()).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: t.apercu_lernen })).toHaveLength(1);
});
