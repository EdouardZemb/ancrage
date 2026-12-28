// @vitest-environment happy-dom
/*
 * L'horizon dans « Heute » (lot N4) : les notions voisines que propose l'écran de fin, la carte de celle
 * qu'on touche, et le retour. Le choix des notions est éprouvé au domaine (`horizon.test.ts`).
 */
import { act, cleanup, screen, within } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { duesDuJour, posablesDuCours } from '../../../domaine/seances/heute.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursNavigable,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { type ContexteCours, useCours } from '../contexte-cours.js';
import { heuteEnCours } from '../seances-en-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { type EtatDeHeute, Heute } from './Heute.js';
import {
  cliquer,
  coursALiens,
  descriptionDe,
  finirLaSerie,
  progression,
  repondreJuste,
  touche,
} from './onglets.fixture.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const LEBER = 'c1000002';
const NIERE = 'c1000003';
const MILZ = 'c1000004';
const MAGEN = 'c1000005';

/** « Leber », « Niere » et « Milz » emploient « Herz » ; « Milz » aussi « Magen ». */
const LIENS: Record<string, string[]> = {
  [LEBER]: [HERZ],
  [NIERE]: [HERZ],
  [MILZ]: [HERZ, MAGEN],
};

let numero = 0;
const reponse = (unite: string, jour: string, juste = true): Evenement => {
  numero += 1;
  return reponseDeTest(numero, unite, juste, jour);
};
/** Une définition sue à chaque échéance de Leitner, `avance` mois plus tôt : solide, et due en octobre. */
const solide = (unite: string, avance = 0) =>
  [20, 21, 23, 27].map((jour) => reponse(unite, `2026-0${8 - avance}-${jour}`));

interface Options {
  cours?: CoursServi;
  evenements?: Evenement[];
  parSeance?: number;
  changer?(contexte: ContexteCours): void;
  memoire?: Map<string, unknown>;
}

/** Un contexte où « Herz » est due, et où la séance n'a aucune carte neuve à elle. */
function contexteSolide(options: Options = {}): ContexteCours {
  const { cours = coursALiens(LIENS), evenements = solide(HERZ), parSeance = 15 } = options;
  const contexte = contexteDeTest({ cours, evenements, memoire: options.memoire });
  contexte.cours.cours.leitner = {
    ...contexte.cours.cours.leitner,
    nouvellesParSeance: parSeance,
  };
  const { cartes } = contexte.preferences;
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { ...cartes, chapitre: 'aucun', saisie: false },
  };
  options.changer?.(contexte);
  return contexte;
}

function poser(options: Options = {}) {
  const memoire = options.memoire ?? new Map<string, unknown>();
  const contexte = contexteSolide({ ...options, memoire });
  const rendu = rendreDansUnCoursNavigable(
    { heute: () => <Heute />, apercu: () => <p>ailleurs</p> },
    'heute',
    contexte,
  );
  return { contexte, ...rendu, etat: () => memoire.get('heute') as EtatDeHeute };
}

const liste = () => screen.queryByRole('list', { name: t.horizon_titre });
const proposees = () =>
  liste() === null
    ? []
    : within(liste() as HTMLElement)
        .getAllByRole('button')
        .map((bouton) => bouton.querySelector('.deux-lignes')?.textContent);
const enonce = () => document.querySelector('.card .front')?.textContent ?? '';
const titre = (nom: string) => screen.getByRole('heading', { name: nom });

it('la_fin_propose_les_voisines_d_une_notion_solide_sue_aujourd_hui', () => {
  poser();
  expect(liste()).toBeNull();
  finirLaSerie();
  // « Milz » suppose encore « Magen », jamais vue : elle vient après.
  expect(proposees()).toEqual(['Leber', 'Niere', 'Milz']);
  const bouton = screen.getByRole('button', { name: 'Leber' });
  expect(descriptionDe(bouton)).toBe(
    formater(t.horizon_depuis, { carte: 'Herz', chapitre: 'Anfangskapitel' }),
  );
  expect(bouton.className).toBe('ghost');
});

it('la_notion_touchee_s_apprend_et_quitte_la_liste', () => {
  const { contexte, etat } = poser();
  finirLaSerie();
  vi.mocked(contexte.finDeSeance).mockClear();
  cliquer('Leber');
  expect(enonce()).toBe('Leber');
  expect(liste()).toBeNull();
  expect(heuteEnCours(etat())).toBe(true);
  repondreJuste();
  expect(contexte.enregistrer).toHaveBeenLastCalledWith(LEBER, true, 'retournee');
  expect(proposees()).toEqual(['Niere', 'Milz']);
  expect(heuteEnCours(etat())).toBe(false);
  // Le bilan compte une carte découverte ; la file, elle, n'a jugé qu'un élément.
  expect(screen.getByText(t.heute_neues_1)).toBeTruthy();
  expect(etat().seance.faites).toBe(1);
  expect(document.activeElement).toBe(titre(t.heute_fin));
});

it('la_synchronisation_part_apres_la_reponse', async () => {
  const { contexte } = poser();
  finirLaSerie();
  await act(async () => {});
  vi.mocked(contexte.finDeSeance).mockClear();
  cliquer('Leber');
  repondreJuste();
  await act(async () => {});
  expect(contexte.finDeSeance).toHaveBeenCalledTimes(1);
});

it('renoncer_ne_range_rien_et_rend_l_ecran_de_fin', () => {
  const { contexte } = poser();
  finirLaSerie();
  const avant = vi.mocked(contexte.enregistrer).mock.calls.length;
  cliquer('Leber');
  cliquer(t.horizon_retour);
  expect(contexte.enregistrer).toHaveBeenCalledTimes(avant);
  expect(proposees()).toEqual(['Leber', 'Niere', 'Milz']);
  expect(document.activeElement).toBe(titre(t.heute_fin));
});

it('manquee_sans_notion_a_proposer_elle_revient_dans_une_serie_de_plus', () => {
  // « Leber » emploie « Herz » : pour ne rien proposer, elle est ici l'employée.
  poser({ cours: coursALiens({ [HERZ]: [LEBER] }) });
  finirLaSerie();
  cliquer('Leber');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  expect(titre(t.heute_fin)).toBeTruthy();
  expect(document.querySelector('.done')?.textContent).toContain(formater(t.heute_reste, { n: 1 }));
  cliquer(t.heute_encore);
  expect(enonce()).toBe('Leber');
});

it('manquee_elle_ouvre_la_descente_qui_ramene_a_la_fin', async () => {
  const { contexte } = poser();
  finirLaSerie();
  await act(async () => {});
  vi.mocked(contexte.finDeSeance).mockClear();
  cliquer('Milz');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  const suppose = screen.getByRole('list', { name: t.descente_titre });
  expect(within(suppose).getByRole('button', { name: 'Magen' })).toBeTruthy();
  await act(async () => {});
  expect(contexte.finDeSeance).not.toHaveBeenCalled();
  cliquer(t.descente_weiter);
  await act(async () => {});
  expect(contexte.finDeSeance).toHaveBeenCalledTimes(1);
  expect(proposees()).toEqual(['Leber', 'Niere']);
});

it('l_arret_propose_aussi', () => {
  const cours = coursALiens(LIENS);
  poser({ cours, evenements: [...solide(HERZ), ...solide(MAGEN)] });
  // La tête est « Herz » ou « Magen », au hasard : on répond jusqu'à « Herz », puis on arrête.
  for (let i = 0; i < 3 && enonce() !== 'Herz'; i++) repondreJuste();
  repondreJuste();
  const arret = screen.queryByRole('button', { name: t.heute_arreter });
  if (arret !== null) cliquer(t.heute_arreter);
  // « Magen » est vue elle aussi : « Milz » est prête.
  expect(proposees()).toHaveLength(3);
  expect(proposees()).toContain('Milz');
});

it.each([
  ['pas_encore', new Promise<boolean>(() => {})],
  ['pas_du_tout', Promise.resolve(false)],
])('le_plafond_compte_ce_qu_on_vient_d_apprendre_meme_si_l_appareil_ne_range_%s', (_, range) => {
  const contexte = contexteSolide({ parSeance: 2, memoire: new Map() });
  contexte.enregistrer = vi.fn(() => range);
  contexte.evenements = [...contexte.evenements, reponse(HERZ, '2026-10-17')];
  const rendre = () => rendreDansLeCours(<Heute />, contexte);
  const rendu = rendre();
  const encore = () => {
    rendu.rerender(<p />);
    cleanup();
    rendre();
  };
  for (let i = 0; i < 5 && enonce() !== ''; i++) {
    repondreJuste();
    encore();
  }
  expect(proposees()).toEqual(['Leber', 'Niere']);
  cliquer('Leber');
  encore();
  repondreJuste();
  encore();
  expect(proposees()).toEqual(['Niere']);
});

it('la_serie_suivante_a_une_carte_neuve_de_moins', () => {
  const { etat } = poser({
    parSeance: 3,
    changer: (contexte) => {
      const { cartes } = contexte.preferences;
      contexte.preferences = { ...contexte.preferences, cartes: { ...cartes, chapitre: 'tous' } };
    },
  });
  // « Herz », due, passe avant les trois neuves.
  expect(etat().seance.file).toHaveLength(4);
  repondreJuste();
  cliquer(t.heute_arreter);
  cliquer('Leber');
  repondreJuste();
  cliquer(t.heute_encore);
  const file = etat().seance.file.map(({ id }) => id);
  expect(file).toHaveLength(2);
  expect(file).not.toContain(LEBER);
});

it('manquee_un_jour_de_portion_elle_va_dans_le_reste', () => {
  // Plus de vingt dues : la portion en donne vingt, et les autres se finissent dans un autre onglet.
  const cours = coursALiens(LIENS);
  const autres = contexteDeTest({ cours }).cours.unites.filter(
    ({ carte }) => ![HERZ, LEBER].includes(carte),
  );
  // Cinq par jour : l'habitude ne grossit pas la portion.
  const dues = autres
    .slice(0, 22)
    .map(({ id }, i) => reponse(id, `2026-10-0${1 + Math.floor(i / 5)}`));
  const memoire = new Map<string, unknown>();
  function Ailleurs() {
    const { cours: servi, etats, enregistrer } = useCours();
    const restantes = duesDuJour(posablesDuCours(servi), etats, '2026-10-17');
    const finir = () => {
      for (const { id } of restantes) enregistrer(id, true, 'retournee');
    };
    return (
      <button type="button" onClick={finir}>
        finir le reste
      </button>
    );
  }
  const { aller } = rendreDansUnCoursNavigable(
    { heute: () => <Heute />, apercu: () => <Ailleurs /> },
    'heute',
    contexteSolide({ cours, evenements: [...solide(HERZ), ...dues], memoire }),
  );
  finirLaSerie();
  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(liste()).toBeNull();
  aller('apercu');
  cliquer('finir le reste');
  aller('heute');
  expect(proposees()).toContain('Leber');
  cliquer('Leber');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  // Elle suppose « Herz » : la descente s'ouvre d'abord.
  cliquer(t.descente_weiter);
  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(liste()).toBeNull();
});

it('le_plafond_atteint_ne_propose_rien', () => {
  poser({ parSeance: 0 });
  finirLaSerie();
  expect(liste()).toBeNull();
});

it('un_cours_sans_lien_garde_son_ecran_de_fin', () => {
  poser({ cours: coursServiDeTest() });
  finirLaSerie();
  expect(liste()).toBeNull();
});

it('sans_proposition_rien_ne_s_ajoute_a_l_ecran_de_fin', () => {
  // Vide, le bloc ne prend pas de place : la feuille de style l'ôte par `:empty`.
  poser({ cours: coursServiDeTest() });
  finirLaSerie();
  expect(document.querySelector('.voisines')?.childNodes).toHaveLength(0);
});

it('la_carte_dit_d_ou_elle_vient_et_son_niveau_si_elle_porte_des_questions', () => {
  const cours = coursALiens(LIENS);
  for (const module of cours.modules) {
    if (module.type !== 'cartes') continue;
    module.cartes = module.cartes.map((carte) =>
      carte.id === LEBER
        ? {
            ...carte,
            questions: [
              { id: 'qleber01', niveau: 'discerner', question: 'Welche?', reponse: 'Die' },
            ],
          }
        : carte,
    );
  }
  poser({ cours });
  finirLaSerie();
  cliquer('Leber');
  const depuis = formater(t.horizon_depuis, { carte: 'Herz', chapitre: 'Anfangskapitel' });
  expect(screen.getByText(depuis)).toBeTruthy();
  expect(document.querySelector('.card')?.textContent).toContain(t.niveau_retenir);
  cliquer(t.horizon_retour);
  cliquer('Niere');
  expect(document.querySelector('.card')?.textContent).not.toContain(t.niveau_retenir);
});

it('la_ligne_du_jour_compte_une_fois_la_notion_apprise', () => {
  poser();
  finirLaSerie();
  cliquer('Milz');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  // « Herz », puis « Milz » : deux réponses, vues de la halte de la descente.
  expect(progression()).toContain(formater(t.heute_progression, { faites: 2, restantes: 0 }));
});

it('arretee_sans_reponse_la_seance_ne_compte_pas_deux_fois_la_notion', () => {
  // « Magen » attend son explication ; « Herz », solide, a été sue ailleurs aujourd'hui.
  const cours = coursALiens(LIENS);
  for (const module of cours.modules) {
    if (module.type !== 'cartes') continue;
    module.cartes = module.cartes.map((carte) =>
      carte.id === MAGEN
        ? {
            ...carte,
            questions: [
              { id: 'qmagen01', niveau: 'expliquer', question: 'Warum?', points: ['Säure'] },
            ],
          }
        : carte,
    );
  }
  poser({ cours, evenements: [...solide(HERZ), reponse(HERZ, '2026-10-17'), ...solide(MAGEN)] });
  cliquer(t.cartes_retourner);
  cliquer(t.heute_arreter);
  cliquer('Leber');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  expect(progression()).toContain(formater(t.heute_progression, { faites: 2, restantes: 0 }));
});

it('un_detour_par_un_autre_onglet_ne_deplace_pas_le_focus', () => {
  const { aller } = poser();
  finirLaSerie();
  cliquer('Leber');
  cliquer(t.horizon_retour);
  expect(document.activeElement).toBe(titre(t.heute_fin));
  aller('apercu');
  aller('heute');
  expect(document.activeElement).not.toBe(titre(t.heute_fin));
});

it('un_second_toucher_n_ouvre_rien_au_retour_d_une_carte', () => {
  vi.useFakeTimers();
  try {
    poser();
    finirLaSerie();
    expect(document.querySelector<HTMLElement>('.voisines')?.dataset.sourde).toBe('');
    vi.advanceTimersByTime(400);
    cliquer('Leber');
    repondreJuste();
    const ecran = titre(t.heute_fin).closest('section');
    expect(ecran?.dataset.sourde).toBe('');
    vi.advanceTimersByTime(400);
    expect(ecran?.dataset.sourde).toBeUndefined();
  } finally {
    vi.useRealTimers();
  }
});

it('la_portion_faite_des_l_ouverture_et_l_ecran_sans_rien_a_faire_ne_proposent_rien', () => {
  const sue = [...solide(HERZ), reponse(HERZ, '2026-10-17')];
  poser({ evenements: sue });
  expect(titre(t.heute_rien)).toBeTruthy();
  expect(liste()).toBeNull();
  cleanup();
  poser({ evenements: sue, memoire: new Map<string, unknown>([['heute/courte', '2026-10-17']]) });
  expect(liste()).toBeNull();
});

it('un_cours_a_planning_garde_son_ecran_de_fin', () => {
  const cours = coursALiens(LIENS);
  cours.planning = { etapes: [{ titre: 'Woche 1', semaine: 1, modules: ['mc000002'] }] };
  poser({ cours });
  finirLaSerie();
  expect(liste()).toBeNull();
});

it('apprendre_une_notion_n_en_chasse_aucune_de_la_liste_qui_se_complete', () => {
  // « Leber » apprise, deux autres cartes deviennent prêtes : elles ne passent pas devant.
  const { unites } = contexteDeTest({ cours: coursServiDeTest() }).cours;
  const [d, e] = [...new Set(unites.map(({ carte }) => carte))].filter(
    (id) => ![HERZ, LEBER, NIERE, MILZ, MAGEN].includes(id),
  );
  if (d === undefined || e === undefined) throw new Error('le cours est trop court');
  const suivante = [HERZ, LEBER];
  poser({
    cours: coursALiens({
      [LEBER]: [HERZ],
      [NIERE]: [HERZ, MAGEN],
      [MILZ]: [HERZ, MAGEN],
      [d]: suivante,
      [e]: suivante,
    }),
  });
  finirLaSerie();
  expect(proposees()).toEqual(['Leber', 'Niere', 'Milz']);
  cliquer('Leber');
  repondreJuste();
  expect(proposees()).toHaveLength(3);
  expect(proposees().slice(0, 2)).toEqual(['Niere', 'Milz']);
  cliquer('Milz');
  cliquer(t.horizon_retour);
  expect(proposees().slice(0, 2)).toEqual(['Niere', 'Milz']);
});

it.each([
  ['un_jour_de_portion', 22, 11, []],
  ['une_petite_journee', 2, 1, [['heute/courte', '2026-10-17']]],
] as const)('arretee_%s_la_seance_ne_propose_rien', (_, combien, sues, memoire) => {
  // Toutes les dues sont solides, et « Leber » les emploie toutes : le premier sens direct su suffirait.
  // Onze réponses en ont un : dix dues seulement sont des sens inverses. Cinq par jour au plus :
  // l'habitude ne grossit pas la portion.
  const { unites } = contexteDeTest({ cours: coursServiDeTest() }).cours;
  const autres = unites.filter(({ carte }) => carte !== LEBER);
  const dues = [
    ...autres.filter(({ sens }) => sens === 'direct'),
    ...autres.filter(({ sens }) => sens !== 'direct'),
  ].slice(0, combien);
  expect(dues).toHaveLength(combien);
  poser({
    cours: coursALiens({ [LEBER]: [...new Set(dues.map(({ carte }) => carte))] }),
    evenements: dues.flatMap(({ id }, i) => solide(id, Math.floor(i / 5))),
    memoire: new Map<string, unknown>(memoire),
  });
  for (let i = 0; i < sues; i++) repondreJuste();
  cliquer(t.heute_arreter);
  expect(titre(t.heute_arretee)).toBeTruthy();
  expect(liste()).toBeNull();
});

it('un_jour_libre_ou_une_petite_journee_ne_proposent_rien', () => {
  poser({
    changer: (contexte) => {
      contexte.joursLibres = (jour) => jour === '2026-10-17';
    },
  });
  finirLaSerie();
  expect(liste()).toBeNull();
  cleanup();
  poser({ memoire: new Map<string, unknown>([['heute/courte', '2026-10-17']]) });
  finirLaSerie();
  expect(liste()).toBeNull();
});

it('la_carte_posee_survit_a_un_detour_et_a_minuit', () => {
  const memoire = new Map<string, unknown>();
  const { aller, contexte } = poser({ memoire });
  finirLaSerie();
  cliquer('Leber');
  cliquer(t.cartes_retourner);
  aller('apercu');
  aller('heute');
  expect(enonce()).toBe('Leber');
  expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
  cleanup();
  rendreDansLeCours(<Heute />, { ...contexte, aujourdhui: '2026-10-18' });
  expect(enonce()).toBe('Leber');
});

it('le_clavier_repond_a_la_carte', () => {
  const { contexte } = poser();
  finirLaSerie();
  cliquer('Leber');
  touche(' ');
  touche('2');
  expect(contexte.enregistrer).toHaveBeenLastCalledWith(LEBER, true, 'retournee');
});

/** La séance d'un compte neuf, à `parSeance` cartes neuves par jour, dans ce chapitre ou tous. */
function seanceDUnCompteNeuf(cours: CoursServi, parSeance = 3, chapitre = 'tous') {
  const { etat } = poser({
    cours,
    evenements: [],
    parSeance,
    changer: (contexte) => {
      const { cartes } = contexte.preferences;
      contexte.preferences = { ...contexte.preferences, cartes: { ...cartes, chapitre } };
    },
  });
  const { cle, seance } = etat();
  const cartes = seance.file.map((p) => (p.genre === 'carte' ? p.unite.carte : undefined));
  return { cle, cartes };
}

/** Sa file, par cartes. */
function fileDUnCompteNeuf(cours: CoursServi): (string | undefined)[] {
  const { cartes } = seanceDUnCompteNeuf(cours);
  cleanup();
  return cartes;
}

it('les_liens_ne_changent_pas_la_cle_de_la_seance', () => {
  const sansLien = seanceDUnCompteNeuf(coursServiDeTest()).cle;
  cleanup();
  expect(seanceDUnCompteNeuf(coursALiens(LIENS)).cle).toBe(sansLien);
});

it('un_lien_vers_un_autre_chapitre_que_le_choisi_compte_aussi', () => {
  // Du premier chapitre, seule « Milz » n'emploie rien ; les autres emploient une carte du second.
  const { unites } = contexteDeTest({ cours: coursServiDeTest() }).cours;
  const du = (module: string) => [
    ...new Set(unites.filter((u) => u.module === module).map(({ carte }) => carte)),
  ];
  const [ailleurs] = du('mc000002');
  if (ailleurs === undefined) throw new Error('le second chapitre est vide');
  const liens = Object.fromEntries(
    du('mc000001').flatMap((id) => (id === MILZ ? [] : [[id, [ailleurs]]])),
  );
  expect(seanceDUnCompteNeuf(coursALiens(liens), 1, 'mc000001').cartes).toEqual([MILZ]);
});

it('les_cartes_neuves_suivent_les_liens_sauf_dans_un_cours_a_planning', () => {
  // Toutes les cartes emploient la même, jamais vue, sauf les trois dernières du cours.
  const { unites } = contexteDeTest({ cours: coursServiDeTest() }).cours;
  const cartes = [...new Set(unites.map(({ carte }) => carte))];
  const libres = cartes.slice(-3);
  const liens = Object.fromEntries(
    cartes.filter((id) => !libres.includes(id)).map((id) => [id, [libres[0]]]),
  );
  const lie = fileDUnCompteNeuf(coursALiens(liens));
  expect(lie).toHaveLength(3);
  expect(lie.every((id) => libres.includes(id ?? ''))).toBe(true);

  // Un planning choisit lui-même ses cartes : celle qui serait en tête en emploie une jamais vue.
  const planning = { etapes: [{ titre: 'Woche 1', semaine: 1, modules: ['mc000001'] }] };
  const auPlanning = (cours: CoursServi) => fileDUnCompteNeuf({ ...cours, planning });
  const sansLien = auPlanning(coursServiDeTest());
  expect(new Set(sansLien).size).toBeGreaterThan(1);
  expect(auPlanning(coursALiens({ [sansLien[0] ?? '']: [libres[0] ?? ''] }))).toEqual(sansLien);
});
