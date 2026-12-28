// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { SensChoisi } from '../../../domaine/seances/cartes.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  reponseDeTest,
  sures,
  unitesDe,
} from '../contexte-cours.fixture.js';
import { type ContexteCours, ContexteDuCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Apercu } from './Apercu.js';
import { Planning } from './Planning.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;

/* Données factices, écrites à la main (invariant 7). Le jour de test est le 17/10/2026. */
const REVISION = 'Woche 3 – Wiederholung';
const PLAN = {
  etapes: [
    { titre: 'Woche 1', semaine: 1, modules: [CHAPITRE_1] },
    { titre: 'Woche 2', semaine: 2, modules: [CHAPITRE_2] },
    { titre: REVISION, semaine: 3, genre: 'revision', modules: [] },
  ],
};

/** Un événement plus ancien, sur une unité hors du cours : seul le départ du planning change. */
const DEPART = reponseDeTest(0, 'zz000000', true, '2026-10-10');

function coursAvec(champs: { planning?: unknown; memoire?: unknown } = { planning: PLAN }) {
  return { ...coursServiDeTest(), ...champs } as CoursServi;
}

function rendre(
  options: { cours?: CoursServi; evenements?: Evenement[]; sens?: SensChoisi } = {},
): ContexteCours {
  const contexte = contexteDeTest({
    cours: options.cours ?? coursAvec(),
    evenements: options.evenements ?? [DEPART],
  });
  if (options.sens !== undefined) {
    contexte.preferences = {
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, sens: options.sens },
    };
  }
  rendreDansLeCours(<Planning />, contexte);
  return contexte;
}

function lignes(): HTMLElement[] {
  return within(screen.getByRole('list', { name: t.onglet_planning })).getAllByRole('listitem');
}

function ligne(titre: string): HTMLElement {
  const trouvee = lignes().find((li) => li.textContent?.includes(titre));
  if (trouvee === undefined) throw new Error(`Pas de ligne « ${titre} »`);
  return trouvee;
}

describe('Planning', () => {
  it('le_lernplan_montre_les_etapes_dans_l_ordre_avec_leur_date', () => {
    rendre();

    const rangees = lignes();
    expect(rangees).toHaveLength(3);
    const attendues: [string, string][] = [
      ['Woche 1', 'ab 10.10.2026'],
      ['Woche 2', 'ab 17.10.2026'],
      [REVISION, 'ab 24.10.2026'],
    ];
    attendues.forEach(([titre, ouverture], rang) => {
      expect(rangees[rang].textContent).toContain(titre);
      expect(rangees[rang].textContent).toContain(ouverture);
      expect(rangees[rang].querySelector('.num')?.textContent).toBe(String(rang + 1));
    });
  });

  it.each([
    [REVISION, 'Kommt noch', 'unit'],
    ['Woche 1', 'Freigeschaltet', 'frei'],
    ['Woche 2', 'Sicher', 'ok'],
  ])('l_etat_de_chaque_etape_%s', (titre, libelle, classe) => {
    const contexte = contexteDeTest({ cours: coursAvec(), evenements: [DEPART] });
    const evenements = [DEPART, ...sures(1, unitesDe(contexte, CHAPITRE_2))];
    rendre({ evenements });

    const pastille = ligne(titre).querySelector(`.pill.${classe}`);
    expect(pastille?.textContent).toBe(libelle);
    // L'état se lit : un seul mot d'état par étape, jamais `offen`.
    expect(ligne(titre).querySelectorAll('.pill.unit, .pill.frei, .pill.ok')).toHaveLength(1);
    expect(document.querySelector('.pill.offen')).toBeNull();
  });

  it('l_etape_en_cours_porte_jetzt_et_aria_current', () => {
    rendre();

    const rangees = lignes();
    expect(rangees.map((li) => li.getAttribute('aria-current'))).toEqual([null, 'step', null]);
    expect(rangees[1].querySelector('.pill.jetzt')?.textContent).toBe(t.planning_jetzt);
    expect(document.querySelectorAll('.pill.jetzt')).toHaveLength(1);
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
  });

  it('une_etape_de_revision_dit_wiederholung', () => {
    rendre();

    expect(ligne(REVISION).querySelector('.meta')?.textContent).toBe(
      `${t.planning_revision} · ab 24.10.2026`,
    );
    expect(ligne('Woche 1').querySelector('.meta')?.textContent).toBe(
      'ab 10.10.2026 · 0/15 sicher',
    );
  });

  it('cours_en_francais_etat_et_date_en_francais', () => {
    // Le Lernplan d'un cours en français (lot I1) : ses libellés, et le jour en JJ/MM/AAAA.
    rendre({ cours: { ...coursAvec(), langue: 'fr' } });

    const rangees = within(screen.getByRole('list', { name: 'Programme' })).getAllByRole(
      'listitem',
    );
    expect(rangees[1].querySelector('.pill.jetzt')?.textContent).toBe('Maintenant');
    expect(rangees[0].querySelector('.meta')?.textContent).toBe(
      'dès le 10/10/2026 · acquises : 0/15',
    );
    expect(rangees[2].querySelector('.meta')?.textContent).toBe('Révision · dès le 24/10/2026');
  });

  it('chaque_morceau_de_la_meta_est_insecable_dans_son_span', () => {
    rendre();

    const morceaux = (titre: string) =>
      Array.from(ligne(titre).querySelectorAll('.meta')[0].children).map((e) => [
        e.className,
        e.textContent,
      ]);
    expect(morceaux(REVISION)).toEqual([
      ['morceau', t.planning_revision],
      ['morceau', 'ab 24.10.2026'],
    ]);
    expect(morceaux('Woche 1')).toEqual([
      ['morceau', 'ab 10.10.2026'],
      ['morceau', '0/15 sicher'],
    ]);
  });

  it('une_etape_sans_element_n_a_ni_barre_ni_compte', () => {
    rendre();

    const revision = ligne(REVISION);
    expect(revision.querySelector('.bar')).toBeNull();
    expect(revision.textContent).not.toContain('sicher');
    // Une étape qui a des éléments a l'un et l'autre.
    expect(ligne('Woche 1').querySelector('.bar')).not.toBeNull();
    expect(ligne('Woche 1').textContent).toContain('0/15 sicher');
  });

  it('le_retard_d_une_etape_depassee_se_dit_en_meta', () => {
    const contexte = contexteDeTest({ cours: coursAvec(), evenements: [DEPART] });
    const toutesSaufUne = unitesDe(contexte, CHAPITRE_1).slice(1);
    const evenements = [
      DEPART,
      ...toutesSaufUne.map((id, n) => reponseDeTest(1 + n, id, true, '2026-10-17')),
    ];
    rendre({ evenements });

    // Une seule carte neuve reste : le singulier.
    expect(Array.from(ligne('Woche 1').querySelectorAll('.meta')).at(-1)?.textContent).toBe(
      t.planning_retard_1,
    );
    cleanup();

    // Aucune réponse : les quinze cartes du chapitre, le pluriel.
    rendre();
    expect(ligne('Woche 1').textContent).toContain('15 neue Karten zum Nachholen');
  });

  it('une_etape_depassee_avant_l_arrivee_ne_chiffre_pas_son_retard', () => {
    // Des étapes datées : la première ouverte le 01/10, la deuxième le 08/10, la troisième, en cours,
    // le 15/10 : elle reprend les cartes de la deuxième.
    const datees = (modules: string[]) => ({
      etapes: [
        { titre: 'Woche 1', seance: '2026-10-01', modules: [CHAPITRE_1] },
        { titre: 'Woche 2', seance: '2026-10-08', modules: [CHAPITRE_2] },
        { titre: REVISION, seance: '2026-10-15', genre: 'revision', modules },
      ],
    });
    const cours = coursAvec({ planning: datees([CHAPITRE_2]) });
    const avant = 'Vor deinem Start: kommt in «Heute», sobald du auch Früheres aufholst';
    // Arrivée le 10/10, à la deuxième étape : la première est d'avant, la deuxième se chiffre.
    rendre({ cours });
    expect(ligne('Woche 1').textContent).toContain(avant);
    expect(ligne('Woche 1').textContent).not.toContain('Nachholen');
    expect(ligne('Woche 2').textContent).toContain('10 neue Karten zum Nachholen');
    cleanup();

    // Aucune réponse encore : tout ce qui est dépassé est d'avant. L'étape en cours donne déjà les
    // cartes de la deuxième, qui n'attendent aucun choix.
    const peuAPeu = 'Vor deinem Start: kommt nach und nach in «Heute»';
    rendre({ cours, evenements: [] });
    expect(document.body.textContent).not.toContain('Nachholen');
    expect(ligne('Woche 1').textContent).toContain(avant);
    expect(ligne('Woche 2').textContent).toContain(peuAPeu);
    expect(ligne(REVISION).textContent).not.toContain(avant);
    cleanup();

    // Sous une étape sans carte, il vient quel que soit le but (M22-D2, M25-D1).
    rendre({ cours: coursAvec({ planning: datees([]) }) });
    expect(ligne('Woche 1').textContent).toContain(peuAPeu);
    cleanup();
    // Une étape dont aucune carte n'a le sens choisi n'en a pas non plus (B-D2).
    const questions = coursAvec({ planning: datees([CHAPITRE_2]) });
    for (const module of questions.modules) {
      if (module.type !== 'cartes' || module.id !== CHAPITRE_2) continue;
      for (const carte of module.cartes) carte.type = 'q';
    }
    rendre({ cours: questions, sens: 'inverse' });
    expect(ligne('Woche 1').textContent).toContain(peuAPeu);
    cleanup();

    // Au but « rattraper aussi », il vient sans rien demander de plus (M22-D1).
    const contexte = contexteDeTest({ cours, evenements: [] });
    contexte.preferences.rythme.but = 'rattrapage';
    rendreDansLeCours(<Planning />, contexte);
    expect(ligne('Woche 1').textContent).toContain(peuAPeu);
  });

  it('lernen_ouvre_les_cartes_de_l_etape', () => {
    const contexte = rendre();
    const boutons = screen.getAllByRole('button');
    // La révision n'a pas de carte : ni bouton ni signe. Une étape à venir en aurait un.
    expect(boutons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Lernen: Woche 1',
      'Lernen: Woche 2',
    ]);
    expect(ligne(REVISION).querySelector('button')).toBeNull();
    // U2-D4, U2-D5 : l'étape en cours porte le seul bouton plein, écrit avec son mot ; une autre
    // étape à cartes s'ouvre par son signe.
    const [signe, plein] = boutons;
    expect([signe.className, signe.textContent]).toEqual(['ouvre', '›']);
    expect([plein.className, plein.textContent]).toEqual(['small-btn ouvre', 'Lernen']);

    fireEvent.click(signe);

    expect(contexte.changerPreferences).toHaveBeenCalledExactlyOnceWith({
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, chapitre: CHAPITRE_1 },
    });
    expect(contexte.oublierEtatDOnglet).toHaveBeenCalledExactlyOnceWith('cartes');
    expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('cartes');
  });

  it('le_bouton_plein_de_l_etape_en_cours_ouvre_ses_cartes', () => {
    const contexte = rendre();

    fireEvent.click(screen.getByRole('button', { name: 'Lernen: Woche 2' }));

    expect(contexte.changerPreferences).toHaveBeenCalledExactlyOnceWith({
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, chapitre: CHAPITRE_2 },
    });
    expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('cartes');
  });

  it('une_revision_en_cours_sans_carte_le_plan_n_a_aucun_bouton_plein', () => {
    // U2-D5 : le bouton plein est celui de l'étape en cours, si elle a des cartes ; sinon aucun.
    rendreDansLeCours(
      <Planning />,
      contexteDeTest({ cours: coursAvec(), evenements: [DEPART], aujourdhui: '2026-10-24' }),
    );

    expect(ligne(REVISION).getAttribute('aria-current')).toBe('step');
    expect(screen.getAllByRole('button').map((b) => b.className)).toEqual(['ouvre', 'ouvre']);
  });

  it('les_pastilles_sont_sous_le_texte_de_l_etape', () => {
    // U2-D8 : le texte a la largeur de la ligne ; les pastilles le suivent, avant la barre.
    rendre();

    for (const rangee of lignes()) {
      const enfants = [...rangee.children].map((enfant) => enfant.className);
      expect(enfants.indexOf('etat')).toBeGreaterThan(enfants.indexOf('title'));
      expect(rangee.querySelectorAll('.etat .pill').length).toBeGreaterThan(0);
      expect(rangee.querySelector('.title .pill')).toBeNull();
    }
    // L'étape en cours : son bouton plein est sur la ligne des pastilles, dans le groupe de ses
    // gestes ; le signe des autres est à côté du texte.
    expect(ligne('Woche 2').querySelector('.etat > .gestes > .small-btn.ouvre')).toBeTruthy();
    expect(ligne('Woche 1').querySelector(':scope > .ouvre')).toBeTruthy();
    expect(ligne('Woche 1').querySelector('.gestes')).toBeNull();
    // Sans signe à côté de lui, le texte prend toute la largeur : l'étape en cours, la révision.
    expect(lignes().map((rangee) => rangee.className)).toEqual([
      'chap',
      'chap entiere',
      'chap entiere',
    ]);
    expect([...ligne('Woche 2').children].at(-1)?.className).toBe('bar');
  });

  describe('l_ouverture sur l’étape en cours', () => {
    /** Place l'étape en cours à cette hauteur ; la fenêtre a 800 px, défilée de 50. */
    function ouvrirAvecLEtapeA(top: number, evenements = [DEPART], encartOuvert = false) {
      vi.stubGlobal('innerHeight', 800);
      vi.stubGlobal('scrollY', 50);
      const defiler = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        const enCours = this.getAttribute('aria-current') === 'step';
        return new DOMRect(0, enCours ? top : 0, 400, enCours ? 100 : 0);
      });
      const contexte = { ...contexteDeTest({ cours: coursAvec(), evenements }), encartOuvert };
      const vue = rendreDansLeCours(<Planning />, contexte);
      return { defiler, vue, contexte };
    }
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('encart_ouvert_la_page_reste_en_haut_puis_va_a_l_etape_quand_il_se_ferme', () => {
      // U2-D3 : le plan ne défile pas sous l'encart des nouveautés ; refermé, il va à l'étape.
      const { defiler, vue, contexte } = ouvrirAvecLEtapeA(1700, [DEPART], true);
      expect(defiler).not.toHaveBeenCalled();
      // U2-D9 : pas de retour en haut tant que rien n'a défilé.
      expect(screen.queryByRole('button', { name: t.planning_nach_oben })).toBeNull();

      vue.rerender(
        <ContexteDuCours.Provider value={{ ...contexte, encartOuvert: false }}>
          <Planning />
        </ContexteDuCours.Provider>,
      );
      expect(defiler).toHaveBeenCalledExactlyOnceWith(0, 1400);
      expect(screen.getByRole('button', { name: t.planning_nach_oben })).toBeTruthy();
    });

    it('apres_le_defilement_d_ouverture_l_etape_en_cours_offre_le_retour_en_haut', () => {
      // U2-D9 : un bouton discret, sur la seule étape en cours ; il fait défiler la page jusqu'en
      // haut et donne le focus à l'onglet choisi de la barre, d'où le clavier repart.
      const barre = document.createElement('div');
      barre.innerHTML =
        '<button role="tab" aria-selected="false"></button><button role="tab" aria-selected="true"></button>';
      document.body.append(barre);
      const { defiler } = ouvrirAvecLEtapeA(1700);

      const retour = within(ligne('Woche 2')).getByRole('button', { name: t.planning_nach_oben });
      expect(screen.getAllByRole('button', { name: t.planning_nach_oben })).toHaveLength(1);
      expect(retour.className).toBe('ghost haut');
      // Avec le bouton plein, dans le groupe des gestes : ils passent ensemble à la ligne.
      expect(retour.parentElement?.className).toBe('gestes');
      expect(retour.previousElementSibling?.className).toBe('small-btn ouvre');
      // Après le bouton d'ouverture de la ligne, pour le clavier.
      expect(
        within(ligne('Woche 2'))
          .getAllByRole('button')
          .map((b) => b.getAttribute('aria-label')),
      ).toEqual(['Lernen: Woche 2', t.planning_nach_oben]);

      fireEvent.click(retour);

      expect(defiler).toHaveBeenLastCalledWith(0, 0);
      expect(document.activeElement).toBe(barre.lastElementChild);
      barre.remove();
    });

    it('sans_defilement_d_ouverture_pas_de_retour_en_haut', () => {
      const { defiler } = ouvrirAvecLEtapeA(700);
      expect(defiler).not.toHaveBeenCalled();
      expect(screen.queryByRole('button', { name: t.planning_nach_oben })).toBeNull();
    });

    it('hors_de_l_ecran_elle_vient_au_milieu_une_seule_fois', () => {
      const { defiler, vue, contexte } = ouvrirAvecLEtapeA(1700);
      // 50 + 1700, moins la moitié de ce que l'étape laisse libre : (800 - 100) / 2.
      expect(defiler).toHaveBeenCalledExactlyOnceWith(0, 1400);
      // Un nouveau rendu ne ramène pas la personne qui a défilé ailleurs.
      vue.rerender(
        <ContexteDuCours.Provider value={{ ...contexte, aujourdhui: '2026-10-24' }}>
          <Planning />
        </ContexteDuCours.Provider>,
      );
      expect(defiler).toHaveBeenCalledTimes(1);
    });

    it.each([
      [0, 0],
      [700, 0],
      [701, 1],
      [-1, 1],
    ])('visible_en_entier_rien_ne_bouge_%s', (top, fois) => {
      expect(ouvrirAvecLEtapeA(top).defiler).toHaveBeenCalledTimes(fois);
    });
  });

  it('pas_de_retard_pour_l_etape_en_cours', () => {
    rendre();

    // Woche 2 est en cours et a dix cartes neuves : ce n'est pas un retard.
    expect(ligne('Woche 2').textContent).not.toContain('Nachholen');
    expect(ligne(REVISION).textContent).not.toContain('Nachholen');
    expect(ligne('Woche 1').textContent).toContain('Nachholen');
  });

  it('le_compte_a_rebours_en_tete_quand_le_cours_a_un_examen', () => {
    const memoire = { algorithme: 'fsrs', retention: 0.9, examen: '2026-10-20' };
    rendre({ cours: coursAvec({ planning: PLAN, memoire }) });

    const compte = document.querySelector('.examenline');
    expect(compte?.textContent).toBe('Noch 3 Tage bis zur Prüfung');
    // En tête : avant la liste.
    const liste = screen.getByRole('list', { name: t.onglet_planning });
    expect(compte?.compareDocumentPosition(liste)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    cleanup();

    rendre();
    expect(document.querySelector('.examenline')).toBeNull();
    expect(document.querySelector('.controls')).toBeNull();
  });

  it('le_lernplan_n_a_ni_pourcentage_ni_rouge', () => {
    const contexte = contexteDeTest({ cours: coursAvec(), evenements: [DEPART] });
    const evenements = [
      DEPART,
      ...sures(1, unitesDe(contexte, CHAPITRE_2)),
      reponseDeTest(100, 'c1000001', false, '2026-10-17'),
    ];
    rendre({ evenements });

    expect(document.body.textContent).not.toContain('%');
    expect(document.body.querySelector('.ko, .wrong')).toBeNull();
  });

  it('le_lernplan_compte_les_deux_sens_comme_l_uebersicht', () => {
    const contexte = contexteDeTest({ cours: coursAvec(), evenements: [DEPART] });
    // Une carte sûre dans chaque sens : deux sûres sur quinze.
    const evenements = [DEPART, ...sures(1, ['c1000001', 'c1000001:inverse'])];
    expect(unitesDe(contexte, CHAPITRE_1)).toHaveLength(15);

    rendre({ evenements, sens: 'direct' });
    const duLernplan = /(\d+\/\d+) sicher/.exec(ligne('Woche 1').textContent ?? '')?.[1];
    cleanup();

    const direct = contexteDeTest({ cours: coursAvec(), evenements });
    direct.preferences = {
      ...direct.preferences,
      cartes: { ...direct.preferences.cartes, sens: 'direct' },
    };
    rendreDansLeCours(<Apercu />, direct);
    // L'aperçu range ses chapitres par étape (U2-D6) : l'en-tête de « Woche 1 », replié, porte le
    // compte de l'étape, et sa ligne, une fois le groupe ouvert, celui du chapitre.
    const entete = screen.getByRole('button', { name: /^Woche 1/ });
    const deLEntete = entete.querySelector('.meta')?.textContent;
    fireEvent.click(entete);
    const chapitre = screen
      .getAllByRole('listitem')
      .find((li) => li.textContent?.includes('Anfangskapitel'));
    const delUebersicht = /(\d+\/\d+) sicher/.exec(chapitre?.textContent ?? '')?.[1];

    expect(duLernplan).toBe('2/15');
    expect(deLEntete).toBe(duLernplan);
    expect(delUebersicht).toBe(duLernplan);
  });

  it.each([
    ['direct', 6],
    ['inverse', 7],
    ['mix', 13],
  ] as const)('le_retard_suit_le_sens_choisi_dans_karteikarten_%s', (sens, retard) => {
    const evenements = [
      DEPART,
      reponseDeTest(1, 'c1000001', true, '2026-10-17'),
      reponseDeTest(2, 'c1000002', true, '2026-10-17'),
    ];
    rendre({ evenements, sens });

    expect(ligne('Woche 1').textContent).toContain(`${retard} neue Karten zum Nachholen`);
  });

  it('le_lernplan_suit_le_jour_et_le_sens_d_une_meme_vue', () => {
    const cours = coursAvec();
    const evenements = [DEPART];
    const modele = { ...contexteDeTest({ cours, evenements }), aujourdhui: '2026-10-23' };
    const vue = rendreDansLeCours(<Planning />, modele);
    const courants = () => lignes().map((li) => li.getAttribute('aria-current'));
    expect(courants()).toEqual([null, 'step', null]);

    const lendemain = { ...modele, aujourdhui: '2026-10-24' };
    vue.rerender(
      <ContexteDuCours.Provider value={lendemain}>
        <Planning />
      </ContexteDuCours.Provider>,
    );
    expect(courants()).toEqual([null, null, 'step']);
    expect(ligne('Woche 1').textContent).toContain('15 neue Karten zum Nachholen');

    const direct = {
      ...lendemain,
      preferences: {
        ...lendemain.preferences,
        cartes: { ...lendemain.preferences.cartes, sens: 'direct' as const },
      },
    };
    vue.rerender(
      <ContexteDuCours.Provider value={direct}>
        <Planning />
      </ContexteDuCours.Provider>,
    );
    expect(ligne('Woche 1').textContent).toContain('8 neue Karten zum Nachholen');
  });

  it('sans_paliers_ni_objectifs_ni_repli_ni_case', () => {
    rendre();
    expect(document.querySelector('details')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  describe('paliers et objectifs', () => {
    const [une, deux, trois] = PLAN.etapes;
    const A_PALIERS = {
      paliers: [
        { id: 'palier01', titre: 'Backstube', but: 'Ein Rezept lesen' },
        { id: 'palier02', titre: 'Konditorei', but: 'Eine Torte backen' },
      ],
      etapes: [
        {
          ...une,
          palier: 'palier01',
          objectifs: [
            { id: 'objekt01', texte: 'Ich kann lesen.' },
            { id: 'objekt02', texte: 'Ich kann wiegen.' },
          ],
        },
        { ...deux, palier: 'palier02' },
        { ...trois, palier: 'palier02' },
      ],
    };
    const replis = () => [...document.querySelectorAll('details')];

    function rendreLesPaliers(atteints: string[] = [], rangee = true) {
      const contexte = contexteDeTest({
        cours: coursAvec({ planning: A_PALIERS }),
        evenements: [DEPART],
      });
      contexte.objectifsAtteints = new Set(atteints);
      contexte.cocherObjectif = vi.fn(async () => rangee);
      const { rerender } = rendreDansLeCours(<Planning />, contexte);
      return { contexte, rerender };
    }

    it('les_etapes_sont_sous_leur_palier_celui_en_cours_ouvert', () => {
      rendreLesPaliers(['objekt02']);
      expect(replis().map((repli) => repli.open)).toEqual([false, true]);
      expect(replis().map((repli) => repli.querySelector('summary')?.textContent)).toEqual([
        'BackstubeEin Rezept lesenEtappen offen: 1/1 · Ziele erreicht: 1/2',
        'KonditoreiEine Torte backenEtappen offen: 1/2',
      ]);
      expect(
        replis().map((repli) => [...repli.querySelectorAll('.num')].map((n) => n.textContent)),
      ).toEqual([['1'], ['2', '3']]);
    });

    it('un_repli_choisi_reste', () => {
      const { contexte, rerender } = rendreLesPaliers();
      const [premier] = replis();
      premier.open = true;
      fireEvent(premier, new Event('toggle'));
      rerender(
        <ContexteDuCours.Provider value={{ ...contexte }}>
          <Planning />
        </ContexteDuCours.Provider>,
      );
      expect(replis().map((repli) => repli.open)).toEqual([true, true]);
    });

    it('un_objectif_se_coche_et_se_decoche', () => {
      const { contexte } = rendreLesPaliers(['objekt02']);
      const cases = within(
        screen.getByRole('list', { name: 'Das kann ich: Woche 1', hidden: true }),
      ).getAllByRole<HTMLInputElement>('checkbox', { hidden: true });
      expect(cases.map((c) => [c.labels?.[0]?.textContent, c.checked])).toEqual([
        ['Ich kann lesen.', false],
        ['Ich kann wiegen.', true],
      ]);
      fireEvent.click(cases[0]);
      fireEvent.click(cases[1]);
      expect(vi.mocked(contexte.cocherObjectif).mock.calls).toEqual([
        ['objekt01', true],
        ['objekt02', false],
      ]);
    });

    it('deux_touchers_refuses_rendent_la_case_comme_elle_etait', async () => {
      const { contexte } = rendreLesPaliers([], false);
      const [une_case] = screen.getAllByRole<HTMLInputElement>('checkbox', { hidden: true });
      fireEvent.click(une_case);
      fireEvent.click(une_case);
      expect(contexte.cocherObjectif).toHaveBeenCalledTimes(2);
      await new Promise((suite) => setTimeout(suite));
      expect(une_case.checked).toBe(false);
    });

    it('au_retour_dans_le_programme_l_etape_en_cours_est_de_nouveau_visible', () => {
      const { rerender, contexte } = rendreLesPaliers();
      const dans = (onglet: ComponentChild) => (
        <ContexteDuCours.Provider value={contexte}>{onglet}</ContexteDuCours.Provider>
      );
      const second = replis()[1];
      second.open = false;
      fireEvent(second, new Event('toggle'));
      expect(replis()[1].open).toBe(false);
      rerender(dans(<p>ailleurs</p>));
      rerender(dans(<Planning />));
      expect(replis()[1].open).toBe(true);
    });

    it('une_coche_que_l_appareil_refuse_revient', async () => {
      rendreLesPaliers([], false);
      const [une_case] = screen.getAllByRole<HTMLInputElement>('checkbox', { hidden: true });
      fireEvent.click(une_case);
      expect(une_case.checked).toBe(true);
      await vi.waitFor(() => expect(une_case.checked).toBe(false));
    });
  });

  it('sans_planning_rien', () => {
    const sans = rendreDansLeCours(<Planning />, contexteDeTest({ cours: coursAvec({}) }));
    expect(sans.container.innerHTML).toBe('');
    cleanup();

    // Un planning que ce client ne lit pas vaut pas de planning.
    const illisible = { etapes: [{ titre: 'x', modules: [] }] };
    const vue = rendreDansLeCours(
      <Planning />,
      contexteDeTest({ cours: coursAvec({ planning: illisible }) }),
    );
    expect(vue.container.innerHTML).toBe('');
    expect(screen.queryByRole('list')).toBeNull();
  });
});
