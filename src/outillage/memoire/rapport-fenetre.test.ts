import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import type { Evenement } from '../../domaine/journal/evenement.js';
import { coursDExemple, idsDesPosables, journalDeCours } from './cours-exemple.fixture.js';
import { nombre, pourcent } from './graphiques.js';
import { mesures, sommerMesures } from './mesures.js';
import { construireRapport } from './rapport.js';
import { journauxAuxReprises } from './reprises.fixture.js';

/*
 * Les empreintes ci-dessous ont été prises sur `main`, avant le lot M8 (la fenêtre de jours) : sans
 * `--depuis`, la page du rapport ne change pas d'un octet. Un lot qui change la page sans
 * `--depuis` reprend ces empreintes, et le dit dans sa PR.
 */

const cours = coursDExemple();
const ID_DU_COURS = cours.cours.id;
const AUJOURDHUI = '2026-03-02';
const EXAMEN = '2026-05-01';
const DEPUIS = '2026-02-15';

/** Le journal de la personne `personne` : 28 jours de 30 réponses, du 01/02/2026. */
const journalDe = (personne: number): Evenement[] =>
  journalDeCours(cours, {
    debut: '2026-02-01',
    jours: 28,
    parJour: 30,
    graine: personne,
    personne,
  });

interface OptionsDePage {
  depuis?: string;
  /** Le jour de l'examen ; `false` pour une page sans projection. */
  examen?: string | false;
  accord?: string;
  aujourdhui?: string;
}

function page(
  journaux: readonly (readonly Evenement[])[],
  { depuis, examen = EXAMEN, accord, aujourdhui = AUJOURDHUI }: OptionsDePage = {},
): string {
  return construireRapport({
    cours,
    journaux,
    aujourdhui,
    ...(examen === false ? {} : { jusquau: examen }),
    ...(accord === undefined ? {} : { accord }),
    ...(depuis === undefined ? {} : { depuis }),
  });
}

const troisPersonnes = (): Evenement[][] => [1, 2, 3].map(journalDe);
const pageEnsemble = (options?: OptionsDePage): string => page(troisPersonnes(), options);
const pagePersonne = (options?: OptionsDePage): string =>
  page([journalDe(1)], { accord: '25/02/2026', ...options });
const pageDesReprises = (): string =>
  page(journauxAuxReprises(3, ID_DU_COURS), { examen: false, aujourdhui: '2026-01-10' });

const pageLimitee = (): string => page([journalDe(1), journalDe(2)]);

const lesQuatrePages = (): string[] => [
  pageEnsemble(),
  pagePersonne(),
  pageDesReprises(),
  pageLimitee(),
];

const empreinte = (texte: string): string => createHash('sha256').update(texte).digest('hex');

// Les empreintes suivent le texte des pages : le lot F4 y nomme les réponses anticipées, écartées
// comme les pré-tests ; le rapport limité n'a pas ces phrases.
// Les trois premières suivent la projection, qui découvre au rythme du planning et compte les rebelles.
// Celle des reprises suit aussi l'omission des tableaux sans ligne et des boîtes d'une seule ligne.
const EMPREINTE_ENSEMBLE = 'bff6f950c42108808720ea54716b9e5b4a0bbcb3d86a63abc471b19c0bb65056';
const EMPREINTE_PERSONNE = '4b9df81ce0574eaf5d7727bd17efa01ddfd524bdd59bcb76c98f0a8bbcb7d7e7';
const EMPREINTE_LIMITE = 'f03f458a6733f7376df44e9a3c6a2266a4a527def6ec37f475c8c5ca96bbc52f';
const EMPREINTE_REPRISES = '32c4d0e3e33b79c4d67a40754eda9a02a48d9be40811fddbf4c3686f2bbbd419';

test('sans_depuis_la_page_est_celle_d_avant_le_lot', () => {
  const pages = lesQuatrePages();
  // Le séparateur des milliers de `Intl` suit la version d'ICU : l'empreinte n'en dépendrait pas
  // sur un poste à l'autre si la page n'en portait aucun.
  for (const texte of pages) {
    expect(texte).not.toMatch(/\d[  ]\d/);
  }
  expect(pages.map(empreinte)).toEqual([
    EMPREINTE_ENSEMBLE,
    EMPREINTE_PERSONNE,
    EMPREINTE_REPRISES,
    EMPREINTE_LIMITE,
  ]);
});

/** Les textes de la fenêtre, à la lettre (M8-D6), pour le 15/02/2026. */
const TETE = `<p class="meta">Fenêtre : les tableaux de réussite (moments et modes) et les reprises du jour ne comptent que les réponses du 15/02/2026 et des jours suivants. Le reste se lit sur tout le journal : voir « Comment lire ces chiffres ».</p>`;
const PUCE = `<strong>La fenêtre.</strong> Les tableaux de réussite (moments et modes) et les reprises du jour ne comptent que les réponses du 15/02/2026 et des jours suivants, au jour local de la réponse : un couple compte si son jour est dans la fenêtre, un jour de faute si lui et la première réponse d’un autre jour y sont ; l’espacement d’une reprise compte les autres réponses de tout le journal entre les deux. La réussite que lit la projection (par boîte d’avant avec Leitner ; pour une première réponse et une réponse redonnée le jour même, avec les deux algorithmes), comme la réussite observée à l’échéance, est celle des lignes affichées, donc de la fenêtre ; l’état d’où part la projection se lit sur tout le journal. La fenêtre ne borne ni le moment d’une réponse (sa boîte d’avant, une première réponse, une réponse redonnée le jour même), ni les boîtes, les parts vue et sûre et les éléments rebelles, ni la charge passée et ses jours détaillés, ni les minutes : ils se lisent sur tout le journal.`;
const SUITE_D_ENSEMBLE = `Les personnes actives ne dépendent pas de la fenêtre : elles se comptent au jour du rapport, comme sans elle. Deux rapports d’ensemble à deux fenêtres, ou avec et sans fenêtre, peuvent se comparer : faits le même jour, ils ont la même population et le même état, et leur différence peut donner une case que la règle refuse.`;
const LIGNE_DU_RAPPORT_LIMITE = `<p class="meta">Fenêtre : depuis le 15/02/2026 ; ce rapport n’a aucun tableau qu’elle borne.</p>`;

test('sans_depuis_la_page_ne_parle_d_aucune_fenetre', () => {
  for (const texte of lesQuatrePages()) {
    expect(texte).not.toContain('Fenêtre : ');
    expect(texte).not.toContain('<strong>La fenêtre.</strong>');
    expect(texte).not.toContain('dans la fenêtre');
  }
});

test('la_page_dit_sa_fenetre_en_tete_et_dans_comment_lire_ces_chiffres', () => {
  const ensemble = pageEnsemble({ depuis: DEPUIS });
  expect(ensemble).toContain(`Document privé : chiffres d’ensemble de 3 personnes actives.`);
  expect(ensemble).toContain(`\n${TETE}</header>`);
  expect(ensemble).toContain(`<li>${PUCE} ${SUITE_D_ENSEMBLE}</li>`);
  const dansLOrdre = [
    '<strong>Une réponse</strong>',
    '<strong>La fenêtre.</strong>',
    '<strong>La projection</strong>',
  ].map((texte) => ensemble.indexOf(texte));
  expect(dansLOrdre).toEqual([...dansLOrdre].sort((a, b) => a - b));
  expect(dansLOrdre.every((rang) => rang > 0)).toBe(true);

  const personne = pagePersonne({ depuis: DEPUIS });
  expect(personne).toContain('840 réponses, dont 420 dans la fenêtre · ');
  expect(personne).toContain(`\n${TETE}</header>`);
  expect(personne).toContain(`<li>${PUCE}</li>`);
  expect(personne).not.toContain('Les personnes actives ne dépendent pas de la fenêtre');
});

/** Le journal d'une personne dont les réponses d'avant `depuis` sont toutes fausses. */
function fautiveAvant(journal: readonly Evenement[], depuis: string): Evenement[] {
  return journal.map((e) =>
    e.type === 'reponse' && e.repondu_a.slice(0, 10) < depuis
      ? { ...e, resultat: { ...e.resultat, juste: false } }
      : e,
  );
}

/** La dernière cellule de la ligne « 20 » et « Leitner » : la part sûre à l'examen. */
function sureALExamen(html: string): number {
  const ligne = /<tr><th scope="row">20<\/th><td>Leitner<\/td>(.*?)<\/tr>/.exec(html)?.[1] ?? '';
  const cellules = [...ligne.matchAll(/<td>([^<]*)<\/td>/g)].map((c) => c[1] ?? '');
  return Number.parseFloat((cellules.at(-1) ?? '').replace(',', '.'));
}

const morceaux = (html: string): string[] => html.split('<section');
const titreDe = (morceau: string): string => /<h2>(.*?)<\/h2>/.exec(morceau)?.[1] ?? '';

test('la_fenetre_change_la_reussite_et_ni_l_etat_ni_la_charge', () => {
  const cas: [string, readonly (readonly Evenement[])[], OptionsDePage][] = [
    ['une personne', [fautiveAvant(journalDe(1), DEPUIS)], { accord: '25/02/2026' }],
    ['l’ensemble', troisPersonnes().map((j) => fautiveAvant(j, DEPUIS)), {}],
  ];
  for (const [nom, journaux, options] of cas) {
    const sans = morceaux(page(journaux, { ...options, examen: false }));
    const avec = morceaux(page(journaux, { ...options, examen: false, depuis: DEPUIS }));
    expect(avec.length, nom).toBe(sans.length);
    const reprises = avec.findIndex((m) => titreDe(m) === 'Les reprises du jour');
    const moments = reprises - 1;
    const lecture = avec.findIndex((m) => titreDe(m) === 'Comment lire ces chiffres');
    expect(reprises, nom).toBeGreaterThan(1);
    expect(lecture, nom).toBeGreaterThan(reprises);
    for (const [i, morceau] of avec.entries()) {
      if (i === 0) continue;
      if ([moments, reprises, lecture].includes(i))
        expect(morceau, `${nom} ${i}`).not.toBe(sans[i]);
      else expect(morceau, `${nom} ${i}`).toBe(sans[i]);
    }
    // L'en-tête ne diffère que par le paragraphe de tête et, pour une personne, le nombre dans la fenêtre.
    const tete = (avec[0] ?? '').replace(`\n${TETE}`, '').replace(', dont 420 dans la fenêtre', '');
    expect(tete, nom).toBe(sans[0]);
  }
});

test('la_projection_et_la_reussite_a_l_echeance_lisent_la_fenetre', () => {
  const journal = fautiveAvant(journalDe(1), DEPUIS);
  const options = { accord: '25/02/2026' };
  const avec = page([journal], { ...options, depuis: DEPUIS });
  const sans = page([journal], options);

  const m = mesures(journal, cours, AUJOURDHUI, DEPUIS);
  let reponses = 0;
  let justes = 0;
  for (const boite of [1, 2, 3, 4, 5] as const) {
    reponses += m.delais[`boite-${boite}`].reponses;
    justes += m.delais[`boite-${boite}`].justes;
  }
  expect(reponses).toBeGreaterThan(0);
  const attendue = `est de ${pourcent(justes / reponses)} sur ${nombre(reponses)} réponses`;
  expect(avec).toContain(attendue);
  expect(sans).not.toContain(attendue);

  expect(sureALExamen(sans)).toBeGreaterThanOrEqual(0);
  expect(sureALExamen(avec)).toBeGreaterThan(sureALExamen(sans));
});

test('l_etat_de_depart_de_la_projection_ne_depend_pas_de_la_fenetre', () => {
  const posables = idsDesPosables(cours);
  const premiere = new Set(posables.slice(0, Math.floor(posables.length / 2)));
  const entier = journalDe(1);
  const avantLaFenetre = new Set(
    entier.filter((e) => e.repondu_a.slice(0, 10) < DEPUIS).map((e) => e.unite),
  );
  for (const id of posables) expect(avantLaFenetre.has(id), id).toBe(true);
  const reduit = entier.filter((e) => e.repondu_a.slice(0, 10) < DEPUIS || premiere.has(e.unite));

  const colonne = (html: string): string[] =>
    [...html.matchAll(/<tr><th scope="row">\d+<\/th><td>[^<]*<\/td><td>([^<]*)<\/td>/g)].map(
      (c) => c[1] ?? '',
    );
  const options = { accord: '25/02/2026' };
  const avec = colonne(page([reduit], { ...options, depuis: DEPUIS }));
  expect(avec.length).toBeGreaterThan(0);
  expect(avec).toEqual(colonne(page([reduit], options)));
});

test('une_personne_active_sans_reponse_dans_la_fenetre_reste_dans_la_population', () => {
  const troisieme = journalDeCours(cours, {
    debut: '2026-02-01',
    jours: 14,
    parJour: 30,
    graine: 3,
    personne: 3,
  });
  const html = page([journalDe(1), journalDe(2), troisieme], { depuis: DEPUIS, examen: false });
  expect(html).toContain('chiffres d’ensemble de 3 personnes actives');
  const sections = morceaux(html);
  const reprises = sections.findIndex((m) => titreDe(m) === 'Les reprises du jour');
  expect(sections[reprises - 1]).not.toContain('<th scope="row">');
  expect(sections[reprises]?.split('Ce tableau est omis').length).toBe(6);
  expect(sections[reprises]).not.toContain('<th scope="row">');
});

test('une_fenetre_sans_reponse_s_ecrit_et_le_dit', () => {
  const vide = '2026-03-01';
  const personne = pagePersonne({ depuis: vide });
  for (const texte of [
    '840 réponses, dont aucune dans la fenêtre · ',
    'Pas assez de réponses pour comparer la réussite',
    'Aucune reprise après une faute',
    'Aucune reprise après une réponse juste',
    'Aucun jour de faute suivi d’une réponse un autre jour.',
  ]) {
    expect(personne).toContain(texte);
  }

  const ensemble = pageEnsemble({ depuis: vide });
  expect(ensemble).toContain('chiffres d’ensemble de 3 personnes actives');
  expect(ensemble).toContain('Pas assez de réponses pour comparer la réussite');
  const reprises = morceaux(ensemble).find((m) => titreDe(m) === 'Les reprises du jour') ?? '';
  expect(reprises).not.toBe('');
  expect(reprises).not.toContain('<th scope="row">');
  expect(reprises.split('Ce tableau est omis').length).toBe(6);
  for (const texte of ['dont aucune', 'Aucune reprise', 'Aucun jour de faute']) {
    expect(ensemble).not.toContain(texte);
  }
});

test('un_tableau_de_reussite_sans_ligne_est_omis_avec_sa_raison', () => {
  const vide = '2026-03-01';
  for (const [html, raison] of [
    [pageEnsemble({ depuis: vide }), 'aucune ligne ne passe la règle'],
    [pagePersonne({ depuis: vide }), 'il n’y a aucune réponse à compter'],
  ] as const) {
    const section = morceaux(html).find((m) => m.includes('Selon le mode de la réponse')) ?? '';
    expect(section).toContain('Selon le moment où l’élément revient');
    expect(section.split(`Ce tableau est omis : ${raison}.`)).toHaveLength(3);
    expect(section).not.toContain('<svg');
    expect(section).not.toContain('<table');
    // La réussite à l'échéance manque aussi : la phrase reste bien formée.
    expect(html).toContain('est inconnue (aucune révision à l’échéance affichée)');
    expect(html).not.toContain('est de inconnue');
  }
  // Avec des lignes, les deux tableaux restent.
  const pleine = morceaux(pageEnsemble()).find((m) => m.includes('Selon le mode de la réponse'));
  expect(pleine?.split('<table')).toHaveLength(3);
  expect(pleine).not.toContain('Ce tableau est omis');
});

test('le_rapport_limite_dit_sa_fenetre_et_rien_d_autre', () => {
  const deux = [journalDe(1), journalDe(2)];
  const avec = page(deux, { depuis: DEPUIS });
  const sans = page(deux);
  expect(sans).toContain('Rapport d’ensemble : moins de trois personnes actives');
  expect(avec).toContain(`\n${LIGNE_DU_RAPPORT_LIMITE}</header>`);
  expect(avec.replace(`\n${LIGNE_DU_RAPPORT_LIMITE}`, '')).toBe(sans);
});

test('un_rapport_d_ensemble_lit_la_reussite_de_la_fenetre_dans_ses_lignes_et_sa_projection', () => {
  const journaux = troisPersonnes().map((j) => fautiveAvant(j, DEPUIS));
  const avec = page(journaux, { depuis: DEPUIS });
  const sans = page(journaux);
  const somme = (depuis?: string) =>
    sommerMesures(journaux.map((j) => mesures(j, cours, AUJOURDHUI, depuis)));
  const ligne = (part: string): string => `<th scope="row">Carte retournée</th><td>${part}</td>`;
  const enFenetre = somme(DEPUIS).modes.retournee;
  const surTout = somme().modes.retournee;
  const attendue = ligne(pourcent(enFenetre.justes / enFenetre.reponses));
  const fausse = ligne(pourcent(surTout.justes / surTout.reponses));
  expect(attendue).not.toBe(fausse);
  const sections = morceaux(avec);
  const moments = sections[sections.findIndex((m) => titreDe(m) === 'Les reprises du jour') - 1];
  expect(moments).toContain(attendue);
  expect(moments).not.toContain(fausse);

  // La projection d'ensemble lit la réussite de la fenêtre : moins de réponses par jour à tenir.
  const parJour = (html: string): number => {
    const ligne = /<tr><th scope="row">20<\/th><td>Leitner<\/td>(.*?)<\/tr>/.exec(html)?.[1] ?? '';
    return Number([...ligne.matchAll(/<td>([^<]*)<\/td>/g)][1]?.[1]);
  };
  expect(parJour(avec)).toBeLessThan(parJour(sans));
});

const ANNULEES = 'Réponses annulées';

test('le_rapport_d_une_personne_dit_le_nombre_de_ses_reponses_annulees_et_rien_d_autre_ne_change', () => {
  const journal = journalDe(1);
  const accord = '25/02/2026';
  const donnees = { cours, journaux: [journal], accord, aujourdhui: AUJOURDHUI, jusquau: EXAMEN };
  // 30 réponses par jour : les 14 premiers jours, avant la fenêtre, puis un jour de plus.
  const annulees = [journal.slice(0, 450)];

  const sans = construireRapport({ ...donnees, annulees: [[]] });
  const avec = construireRapport({ ...donnees, annulees });
  const phrase = `
<p class="meta">Réponses annulées : 450. Aucun autre chiffre de ce rapport ne les compte.</p>`;

  expect(sans).toBe(construireRapport(donnees));
  expect(sans).not.toContain(ANNULEES);
  expect(avec).toContain(phrase);
  expect(avec.replace(phrase, '')).toBe(sans);
  // Avec une fenêtre, d'après le jour de la réponse : le 15/02 seul.
  const borne = construireRapport({ ...donnees, annulees, depuis: DEPUIS });
  expect(borne).toContain('Réponses annulées, depuis le 15/02/2026 : 30.');
});

test('le_rapport_d_ensemble_dit_une_part_ou_se_tait_sous_les_seuils_d_une_case', () => {
  const journaux = [1, 2, 3].map(journalDe);
  const ensemble = (annulees: readonly (readonly Evenement[])[], depuis?: string) =>
    construireRapport({
      cours,
      journaux,
      annulees,
      aujourdhui: AUJOURDHUI,
      jusquau: EXAMEN,
      ...(depuis === undefined ? {} : { depuis }),
    });
  const parPersonne = (...nombres: number[]) =>
    nombres.map((n, rang) => (journaux[rang] ?? []).slice(0, n));

  // 280 annulées pour 2 520 gardées (28 jours de 30 réponses, trois personnes) : une sur dix.
  expect(ensemble(parPersonne(100, 90, 90))).toContain(
    `annulées : ${pourcent(0.1)} des réponses données.`,
  );
  expect(ensemble(parPersonne(4, 4, 4))).not.toContain(ANNULEES);
  expect(ensemble(parPersonne(4, 4, 12))).toContain(
    `annulées : ${pourcent(0.01)} des réponses données.`,
  );
  expect(ensemble(parPersonne(100, 90, 0))).not.toContain(ANNULEES);
  expect(ensemble(parPersonne(1, 1, 90))).not.toContain(ANNULEES);
  // Les trois personnes n'en ont annulé qu'avant la fenêtre.
  expect(ensemble(parPersonne(100, 90, 90), DEPUIS)).not.toContain(ANNULEES);
});

test('la_part_des_annulees_ne_trahit_pas_le_volume_d_une_personne', () => {
  const rapport = (parJour: readonly number[], annuleesDeChacune: number) => {
    const journaux = parJour.map((n, rang) =>
      journalDeCours(cours, {
        debut: '2026-02-01',
        jours: 28,
        parJour: n,
        graine: rang,
        personne: rang + 1,
      }),
    );
    return construireRapport({
      cours,
      journaux,
      annulees: journaux.map((journal) => journal.slice(0, annuleesDeChacune)),
      aujourdhui: AUJOURDHUI,
      jusquau: EXAMEN,
    });
  };
  // Les annulées se partagent également, mais une personne fait presque toutes les réponses : 2 %
  // de tout dirait combien elle en a donné.
  expect(rapport([150, 1, 1], 28)).not.toContain(ANNULEES);
  // Une part qui s'arrondit à zéro (24 sur 5 064) bornerait le total par le bas.
  expect(rapport([60, 60, 60], 8)).not.toContain(ANNULEES);
  expect(rapport([60, 60, 60], 28)).toContain(ANNULEES);
});

test('un_pretest_annule_ne_compte_pas_plus_qu_un_pretest_garde', () => {
  const journal = journalDe(1);
  const pretests = journal.slice(0, 5).map((reponse) => {
    if (reponse.type !== 'reponse') throw new Error('une réponse attendue');
    return { ...reponse, resultat: { ...reponse.resultat, mode: 'pretest' as const } };
  });
  const html = construireRapport({
    cours,
    journaux: [journal],
    annulees: [[...pretests, ...journal.slice(5, 7)]],
    accord: '25/02/2026',
    aujourdhui: AUJOURDHUI,
  });
  expect(html).toContain('Réponses annulées : 2.');
});

test('les_reponses_annulees_d_une_personne_qui_n_est_plus_active_ne_comptent_pas', () => {
  const journaux = [[], journalDe(1), journalDe(2), journalDe(3)];
  // Avec elle, douze et trois fois quatre, la ligne passerait la règle : 24 annulées, dont la moitié.
  const inactive = journalDe(4).slice(0, 12);
  const html = construireRapport({
    cours,
    journaux,
    annulees: [inactive, ...journaux.slice(1).map((journal) => journal.slice(0, 4))],
    aujourdhui: AUJOURDHUI,
    jusquau: EXAMEN,
  });
  expect(html).not.toContain(ANNULEES);
});
