// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Jeton, TexteAnnote } from '../../../domaine/contenu/modele.js';
import {
  coursAvecDeuxGroupesDeTextes,
  coursServiDeTest,
} from '../../../domaine/cours/cours.fixture.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import { jetonsDuModule } from '../../../domaine/seances/textes.js';
import {
  barres,
  boutonsDeLaBarre,
  garderUnePlace,
  placeGardee,
} from '../barre-de-reponse.fixture.js';
import { blocs, ecranOuToutDepasse } from '../bloc-de-question.fixture.js';
import { AllerRetour, contexteDeTest, rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { TEXTES_COURS, textesDuCours } from '../textes-cours.js';
import { boutons, groupesDe, progression, texteDe, touche } from './onglets.fixture.js';
import { Textes } from './Textes.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;

const BERICHT_1 = 't1000001';
const BERICHT_2 = 't1000002';
const QUESTION_1 = {
  question: 'Was kommt in die Pfanne?',
  reponse: 'Butter',
};

/** Le cours de test dont le module de textes est remplacé par `modifier`. */
function coursAvecTextes(
  modifier: (module: ModuleServiDe<'texte-annote'>) => ModuleServiDe<'texte-annote'>,
): CoursServi {
  const servi = coursServiDeTest();
  return {
    ...servi,
    modules: servi.modules.map((module) =>
      module.type === 'texte-annote' ? modifier(module) : module,
    ),
  };
}

function jeton(n: number): Jeton {
  return { id: `j200000${n}`, forme: `Term${n}`, sens: `Sens ${n}` };
}

/** Un texte de quatre jetons et d'une question : cinq réponses en tout. */
function texteDeCinqReponses(): TexteAnnote {
  return {
    id: 't2000001',
    titre: 'Bericht Fünf',
    texte: 'A [[Term1|Sens 1|j2000001]] [[Term2|Sens 2|j2000002]] ...',
    statut: 'source',
    segments: [
      { texte: 'A ' },
      { jeton: jeton(1) },
      { texte: ' ' },
      { jeton: jeton(2) },
      { texte: ' ' },
      { jeton: jeton(3) },
      { texte: ' ' },
      { jeton: jeton(4) },
      { texte: '.' },
    ],
    questions: [
      {
        id: 'k2000001',
        question: 'Wie war es?',
        reponse: 'Gut',
        distracteurs: ['Schlecht', 'Mittel', 'Unklar'],
      },
    ],
  };
}

function coursDeCinqReponses(reussite: number): CoursServi {
  return coursAvecTextes((module) => ({
    ...module,
    consigne: 'Test.',
    reussite,
    textes: [texteDeCinqReponses()],
  }));
}

function contexteDe(cours?: CoursServi, indice = 0): ContexteCours {
  const contexte = contexteDeTest({ cours });
  contexte.preferences = { ...contexte.preferences, textes: { indice, propositionRefusee: null } };
  return contexte;
}

/** La phrase qui pose la question en cours (la consigne, elle, est en `.muted`). */
function invite(): string {
  return document.querySelector('section > p:not(.muted)')?.textContent ?? '';
}

function titre(): string {
  return document.querySelector('section > h2')?.textContent ?? '';
}

function termes(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('.report .tk'));
}

/** Tous les jetons du module de textes du contexte. */
function tousLesJetons(contexte: ContexteCours): Jeton[] {
  return contexte.cours.textes.flatMap(jetonsDuModule);
}

/** Traduit le terme en cours : le bon sens ou un autre. */
function traduire(contexte: ContexteCours, juste: boolean): void {
  const forme = /«(.+)»/.exec(invite())?.[1];
  const sens = tousLesJetons(contexte).find((x) => x.forme === forme)?.sens;
  const bouton = boutons().find((x) => (texteDe(x) === sens) === juste);
  if (bouton === undefined) throw new Error(`Aucune option pour « ${forme} »`);
  fireEvent.click(bouton);
}

function repondre(reponse: string, juste: boolean): void {
  const bouton = boutons().find((x) => (texteDe(x) === reponse) === juste);
  if (bouton === undefined) throw new Error(`Aucune option pour ${reponse}`);
  fireEvent.click(bouton);
}

describe('Textes', () => {
  it('jetons_puis_questions_puis_bilan', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Textes />, contexte);

    // En tête : la consigne du contenu, puis la phrase de l'interface.
    expect(document.querySelector('section > p.muted')?.textContent).toBe(
      `Rezepte zum Lesen – frei erfunden. ${t.textes_anleitung}`,
    );
    expect(progression()).toBe('Berichte: 0 von 2 geschafft');
    const choix = screen.getByLabelText('Berichte') as HTMLSelectElement;
    expect(Array.from(choix.options).map((x) => [x.value, x.textContent])).toEqual([
      ['0', 'Bericht 1'],
      ['1', 'Bericht 2'],
    ]);
    expect(choix.value).toBe('0');
    expect(titre()).toBe('Bericht 1');

    // Le texte, et le premier terme à traduire en cours.
    expect(document.querySelector('.report')?.textContent).toBe('Pfanne mit EL und Rösti.');
    expect(termes().map((x) => x.className)).toEqual(['tk cur', 'tk']);
    expect(invite()).toBe('Begriff 1 von 2: Was bedeutet «EL»?');
    expect(document.querySelector('section > p b')?.textContent).toBe('«EL»');
    // Les options viennent de tous les termes du module, pas seulement de ce texte (R8).
    const options = boutons().map(texteDe);
    expect([...options].sort()).toEqual(
      ['Kartoffelgericht', 'Esslöffel', 'Kuchen', 'Teelöffel'].sort(),
    );
    expect(boutons().map((x) => x.querySelector('.mono')?.textContent)).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);

    // Le bon sens : le terme passe en vert avec sa glose, le suivant est en cours.
    traduire(contexte, true);
    expect(termes().map((x) => x.className)).toEqual(['tk ok', 'tk cur']);
    expect(document.querySelector('.report')?.textContent).toBe(
      'Pfanne mit ELEsslöffel und Rösti.',
    );
    expect(document.querySelector('.report .gloss')?.textContent).toBe('Esslöffel');
    expect(invite()).toBe('Begriff 2 von 2: Was bedeutet «Rösti»?');

    // Un mauvais sens : le terme passe en rouge, avec le bon sens pour glose.
    traduire(contexte, false);
    expect(termes().map((x) => x.className)).toEqual(['tk ok', 'tk ko']);
    expect(
      Array.from(document.querySelectorAll('.report .gloss')).map((x) => x.textContent),
    ).toEqual(['Esslöffel', 'Kartoffelgericht']);

    // Puis la question sur le contenu : la réponse et ses trois distracteurs.
    expect(invite()).toBe('Frage 1 von 1: Was kommt in die Pfanne?');
    expect(document.querySelector('section > p b')?.textContent).toBe('Was kommt in die Pfanne?');
    expect([...boutons().map(texteDe)].sort()).toEqual(
      ['Butter', 'Wasser', 'Mehl', 'Zucker'].sort(),
    );
    expect(termes().every((x) => !x.classList.contains('cur'))).toBe(true);
    // Les termes et les questions ne sont pas journalisés (décision 8).
    expect(contexte.enregistrer).not.toHaveBeenCalled();
    repondre(QUESTION_1.reponse, true);

    // Le bilan : le texte, journalisé une seule fois, avec ses chiffres.
    expect(document.querySelector('.options')).toBeNull();
    expect(document.querySelector('.done h2')?.textContent).toBe(t.textes_abgeschlossen);
    expect(document.querySelector('.done > p')?.textContent).toBe(
      '1 von 2 Begriffen richtig übersetzt · 1 von 1 Inhaltsfragen richtig.',
    );
    const lignes = Array.from(document.querySelectorAll('.done p.muted'));
    expect(lignes.map((x) => x.textContent)).toEqual(['✓ Was kommt in die Pfanne? → Butter']);
    expect(lignes[0].querySelector('b')?.textContent).toBe('Butter');
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    // 2 réponses justes sur 3, soit moins de 80 % : le texte n'est pas réussi.
    expect(contexte.enregistrer).toHaveBeenCalledWith(BERICHT_1, false, 'lecture');
    expect(progression()).toBe('Berichte: 0 von 2 geschafft');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: t.textes_naechster }));
    expect(screen.getByRole('button', { name: t.textes_nochmals })).toBeTruthy();
  });

  it('bilan_tout_juste_et_texte_marque_d_un_crochet', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Textes />, contexte);

    traduire(contexte, true);
    traduire(contexte, true);
    repondre(QUESTION_1.reponse, true);

    expect(document.querySelector('.done h2')?.textContent).toBe(t.textes_alles_richtig);
    expect(document.querySelector('.done > p')?.textContent).toBe(
      '2 von 2 Begriffen richtig übersetzt · 1 von 1 Inhaltsfragen richtig.',
    );
    expect(contexte.enregistrer).toHaveBeenCalledWith(BERICHT_1, true, 'lecture');
    // Le sélecteur marque d'un ✓ les textes réussis, et le compte les suit.
    const choix = screen.getByLabelText('Berichte') as HTMLSelectElement;
    expect(Array.from(choix.options).map((x) => x.textContent)).toEqual([
      '✓ Bericht 1',
      'Bericht 2',
    ]);
    expect(progression()).toBe('Berichte: 1 von 2 geschafft');
  });

  it('bilan_montre_une_question_ratee_avec_sa_bonne_reponse', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Textes />, contexte);

    traduire(contexte, true);
    traduire(contexte, true);
    repondre(QUESTION_1.reponse, false);

    expect(document.querySelector('.done > p')?.textContent).toBe(
      '2 von 2 Begriffen richtig übersetzt · 0 von 1 Inhaltsfragen richtig.',
    );
    expect(
      Array.from(document.querySelectorAll('.done p.muted')).map((x) => x.textContent),
    ).toEqual(['✗ Was kommt in die Pfanne? → Butter']);
    expect(document.querySelector('.done h2')?.textContent).toBe(t.textes_abgeschlossen);
  });

  it('texte_journalise_juste_a_80_pourcent', () => {
    // Quatre termes justes et une question fausse : 4 sur 5, soit exactement 80 %.
    const juste = contexteDe(coursDeCinqReponses(0.8));
    rendreDansUnCoursVivant(<Textes />, juste);
    for (let i = 0; i < 4; i++) traduire(juste, true);
    repondre('Gut', false);
    expect(juste.enregistrer).toHaveBeenCalledTimes(1);
    expect(juste.enregistrer).toHaveBeenCalledWith('t2000001', true, 'lecture');
    cleanup();

    // Une réponse juste de moins : 3 sur 5, sous le seuil.
    const faux = contexteDe(coursDeCinqReponses(0.8));
    rendreDansUnCoursVivant(<Textes />, faux);
    for (let i = 0; i < 3; i++) traduire(faux, true);
    traduire(faux, false);
    repondre('Gut', false);
    expect(faux.enregistrer).toHaveBeenCalledTimes(1);
    expect(faux.enregistrer).toHaveBeenCalledWith('t2000001', false, 'lecture');
  });

  it('le_seuil_de_reussite_vient_du_contenu', () => {
    // 3 sur 5 : réussi à 60 %, pas à 80 %.
    for (const [reussite, attendu] of [
      [0.6, true],
      [0.8, false],
    ] as const) {
      const contexte = contexteDe(coursDeCinqReponses(reussite));
      rendreDansUnCoursVivant(<Textes />, contexte);
      for (let i = 0; i < 3; i++) traduire(contexte, true);
      traduire(contexte, false);
      repondre('Gut', false);
      expect(contexte.enregistrer).toHaveBeenCalledWith('t2000001', attendu, 'lecture');
      cleanup();
    }

    // Tout juste est exigé à 100 %, et suffit.
    const exigeant = contexteDe(coursDeCinqReponses(1));
    rendreDansUnCoursVivant(<Textes />, exigeant);
    for (let i = 0; i < 4; i++) traduire(exigeant, true);
    repondre('Gut', true);
    expect(exigeant.enregistrer).toHaveBeenCalledWith('t2000001', true, 'lecture');
  });

  it('nochmals_et_naechster_bericht', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Textes />, contexte);
    traduire(contexte, true);
    traduire(contexte, true);
    repondre(QUESTION_1.reponse, true);
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);

    // Les deux boutons du bilan sont dans la barre de réponse (U2-D13), dans leur ordre ; ni une
    // proposition du texte, ni un signalement n'y entrent.
    expect(barres()).toHaveLength(1);
    expect(boutonsDeLaBarre()).toEqual([t.textes_naechster, t.textes_nochmals]);
    expect(barres()[0].firstElementChild?.className).toBe('controls');
    expect(barres()[0].closest('.done')).not.toBeNull();
    garderUnePlace();

    // « Nochmals » : le même texte, repris au premier terme, sans rien journaliser de plus.
    fireEvent.click(screen.getByRole('button', { name: t.textes_nochmals }));
    // Un texte à lire n'a pas de barre, et la page ne garde plus la place de celle du bilan.
    expect(barres()).toHaveLength(0);
    expect(placeGardee()).toBe('');
    expect(titre()).toBe('Bericht 1');
    expect(document.querySelector('.done')).toBeNull();
    expect(termes().map((x) => x.className)).toEqual(['tk cur', 'tk']);
    expect(invite()).toBe('Begriff 1 von 2: Was bedeutet «EL»?');
    expect(document.querySelector('.report')?.textContent).toBe('Pfanne mit EL und Rösti.');
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    // Un texte déjà réussi garde sa coche.
    expect((screen.getByLabelText('Berichte') as HTMLSelectElement).value).toBe('0');

    traduire(contexte, true);
    traduire(contexte, false);
    repondre(QUESTION_1.reponse, true);
    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(BERICHT_1, false, 'lecture');

    // « Nächster Text » : le texte suivant, retenu dans les préférences.
    fireEvent.click(screen.getByRole('button', { name: t.textes_naechster }));
    expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
      ...contexte.preferences,
      textes: { indice: 1, propositionRefusee: null },
    });
    expect(titre()).toBe('Bericht 2');
    expect((screen.getByLabelText('Berichte') as HTMLSelectElement).value).toBe('1');
    expect(document.querySelector('.report')?.textContent).toBe('TL, Wähe.');
    expect(invite()).toBe('Begriff 1 von 2: Was bedeutet «TL»?');

    // Le dernier texte rend le premier.
    traduire(contexte, true);
    traduire(contexte, true);
    fireEvent.click(screen.getByRole('button', { name: t.textes_naechster }));
    expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
      ...contexte.preferences,
      textes: { indice: 0, propositionRefusee: null },
    });
    expect(titre()).toBe('Bericht 1');
    expect(invite()).toBe('Begriff 1 von 2: Was bedeutet «EL»?');
  });

  it('deux_groupes_un_optgroup_chacun_et_un_seul_ordre_pour_leurs_textes', () => {
    const contexte = contexteDe(coursAvecDeuxGroupesDeTextes(), 2);
    rendreDansUnCoursVivant(<Textes />, contexte);

    // L'onglet garde le titre du premier groupe, et compte les textes des deux.
    const choix = screen.getByLabelText('Berichte') as HTMLSelectElement;
    expect(groupesDe(choix)).toEqual([
      ['Berichte', ['Bericht 1', 'Bericht 2']],
      ['Menüs', ['Menü 1']],
    ]);
    expect(Array.from(choix.options).map((x) => x.value)).toEqual(['0', '1', '2']);
    expect(choix.value).toBe('2');
    expect(progression()).toBe('Berichte: 0 von 3 geschafft');

    // La consigne, les autres sens et le seuil sont ceux du groupe du texte.
    expect(titre()).toBe('Menü 1');
    expect(document.querySelector('section > p.muted')?.textContent).toBe(
      `Menüs zum Lesen. ${t.textes_anleitung}`,
    );
    for (const juste of [true, true, false, false]) {
      expect(boutons().map(texteDe).sort()).toEqual([
        'Speise 1',
        'Speise 2',
        'Speise 3',
        'Speise 4',
      ]);
      traduire(contexte, juste);
    }
    repondre('Kompott', false);
    // Deux justes sur cinq : le seuil de ce groupe est 0,4, celui du premier 0,8.
    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith('t3000001', true, 'lecture');

    // Après le dernier texte du dernier groupe, le premier du premier.
    fireEvent.click(screen.getByRole('button', { name: t.textes_naechster }));
    expect(titre()).toBe('Bericht 1');
  });

  it('naechster_bericht_avec_un_seul_texte_le_recommence', () => {
    const contexte = contexteDe(
      coursAvecTextes((module) => ({ ...module, textes: module.textes.slice(0, 1) })),
    );
    rendreDansUnCoursVivant(<Textes />, contexte);
    traduire(contexte, true);
    traduire(contexte, true);
    repondre(QUESTION_1.reponse, true);

    fireEvent.click(screen.getByRole('button', { name: t.textes_naechster }));

    expect(document.querySelector('.done')).toBeNull();
    expect(invite()).toBe('Begriff 1 von 2: Was bedeutet «EL»?');
    expect(termes().map((x) => x.className)).toEqual(['tk cur', 'tk']);
  });

  it('texte_sans_question_journalise_apres_le_dernier_terme', () => {
    const contexte = contexteDe(undefined, 1);
    rendreDansUnCoursVivant(<Textes />, contexte);
    expect(titre()).toBe('Bericht 2');

    traduire(contexte, true);
    expect(contexte.enregistrer).not.toHaveBeenCalled();
    traduire(contexte, true);

    // Aucune question à poser : on passe au bilan.
    expect(document.querySelector('.options')).toBeNull();
    expect(document.querySelector('.done h2')?.textContent).toBe(t.textes_alles_richtig);
    expect(document.querySelector('.done > p')?.textContent).toBe(
      '2 von 2 Begriffen richtig übersetzt · 0 von 0 Inhaltsfragen richtig.',
    );
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    expect(contexte.enregistrer).toHaveBeenCalledWith(BERICHT_2, true, 'lecture');
  });

  it('texte_sans_terme_commence_par_ses_questions', () => {
    const contexte = contexteDe(
      coursAvecTextes((module) => ({
        ...module,
        textes: [
          {
            ...module.textes[0],
            segments: [{ texte: 'Nur Text.' }],
          },
        ],
      })),
    );
    rendreDansUnCoursVivant(<Textes />, contexte);

    expect(invite()).toBe('Frage 1 von 1: Was kommt in die Pfanne?');
    expect(termes()).toHaveLength(0);
    repondre(QUESTION_1.reponse, true);

    expect(document.querySelector('.done h2')?.textContent).toBe(t.textes_alles_richtig);
    expect(document.querySelector('.done > p')?.textContent).toBe(
      '0 von 0 Begriffen richtig übersetzt · 1 von 1 Inhaltsfragen richtig.',
    );
    expect(contexte.enregistrer).toHaveBeenCalledWith(BERICHT_1, true, 'lecture');
  });

  it('texte_sans_terme_ni_question_n_est_pas_journalise', () => {
    const contexte = contexteDe(
      coursAvecTextes((module) => ({
        ...module,
        textes: [{ ...module.textes[0], segments: [{ texte: 'Nichts.' }], questions: [] }],
      })),
    );
    rendreDansUnCoursVivant(<Textes />, contexte);

    expect(document.querySelector('.report')?.textContent).toBe('Nichts.');
    expect(document.querySelector('.done')).not.toBeNull();
    expect(contexte.enregistrer).not.toHaveBeenCalled();
  });

  it('module_sans_texte_affiche_un_etat_vide_sans_planter', () => {
    const contexte = contexteDe(coursAvecTextes((module) => ({ ...module, textes: [] })));
    rendreDansUnCoursVivant(<Textes />, contexte);

    expect(screen.getByText(t.onglet_vide)).toBeTruthy();
    expect(progression()).toBe('Berichte: 0 von 0 geschafft');
    expect(document.querySelector('.report')).toBeNull();
    touche('1');
    expect(contexte.enregistrer).not.toHaveBeenCalled();
  });

  it('sans_consigne_seule_la_phrase_de_l_interface', () => {
    const contexte = contexteDe(
      coursAvecTextes(({ consigne: _consigne, ...module }) => ({ ...module })),
    );
    rendreDansUnCoursVivant(<Textes />, contexte);

    expect(document.querySelector('section > p.muted')?.textContent).toBe(t.textes_anleitung);
  });

  it('texte_choisi_dans_la_liste_et_retenu_dans_les_preferences', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Textes />, contexte);
    traduire(contexte, true);

    fireEvent.change(screen.getByLabelText('Berichte'), { target: { value: '1' } });

    expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
      ...contexte.preferences,
      textes: { indice: 1, propositionRefusee: null },
    });
    expect(titre()).toBe('Bericht 2');
    expect(invite()).toBe('Begriff 1 von 2: Was bedeutet «TL»?');
    expect(termes().map((x) => x.className)).toEqual(['tk cur', 'tk']);
  });

  it('indice_au_dela_du_dernier_texte_prend_le_dernier', () => {
    const contexte = contexteDe(undefined, 9);
    rendreDansUnCoursVivant(<Textes />, contexte);

    expect(titre()).toBe('Bericht 2');
    expect((screen.getByLabelText('Berichte') as HTMLSelectElement).value).toBe('1');
  });

  it('touches_1_a_4_pour_les_termes_et_les_questions_pas_pour_le_bilan', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Textes />, contexte);

    touche('5');
    touche('a');
    expect(termes()[0].className).toBe('tk cur');

    const premier = boutons().findIndex((x) => {
      const forme = /«(.+)»/.exec(invite())?.[1];
      return texteDe(x) === tousLesJetons(contexte).find((j) => j.forme === forme)?.sens;
    });
    touche(String(premier + 1));
    expect(termes()[0].className).toBe('tk ok');
    touche('1');
    expect(invite()).toMatch(/^Frage 1 von 1/);
    touche('1');
    expect(document.querySelector('.done')).not.toBeNull();
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);

    // Le bilan n'écoute plus les chiffres.
    touche('1');
    touche('2');
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.done')).not.toBeNull();
  });

  it('texte_en_cours_conserve_apres_un_aller_retour_d_onglet', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(
      <AllerRetour>
        <Textes />
      </AllerRetour>,
      contexte,
    );
    traduire(contexte, true);
    const options = boutons().map(texteDe);

    fireEvent.click(screen.getByTestId('ailleurs'));
    expect(document.querySelector('.report')).toBeNull();
    fireEvent.click(screen.getByTestId('retour'));

    // Le même terme en cours, les mêmes options, le premier terme déjà traduit.
    expect(invite()).toBe('Begriff 2 von 2: Was bedeutet «Rösti»?');
    expect(termes().map((x) => x.className)).toEqual(['tk ok', 'tk cur']);
    expect(boutons().map(texteDe)).toEqual(options);
    expect(contexte.enregistrer).not.toHaveBeenCalled();
  });

  it('un_texte_a_lire_n_est_pas_un_bloc_et_ne_deplace_pas_la_page', () => {
    // Ses propositions suivent le texte, comme avant : la page ne défile pas vers elles (U2-D17).
    const defiler = ecranOuToutDepasse();
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Textes />, contexte);
    traduire(contexte, true);

    expect(blocs()).toHaveLength(0);
    expect(defiler).not.toHaveBeenCalled();
  });

  it('un_dialogue_ouvre_une_ligne_par_replique_dans_un_cours_de_langue', () => {
    const dialogue = (cours: CoursServi, debut = '— Quak? ') => {
      cleanup();
      const texte = {
        ...texteDeCinqReponses(),
        segments: [
          { texte: debut },
          { jeton: jeton(1) },
          { texte: '. — Ja — nein! — ' },
          { jeton: jeton(2) },
          { texte: ' Baden–Baden.' },
        ],
      };
      const modules = cours.modules.map((m) =>
        m.type === 'texte-annote' ? { ...m, textes: [texte] } : m,
      );
      rendreDansUnCoursVivant(<Textes />, contexteDeTest({ cours: { ...cours, modules } }));
      return document.querySelectorAll('.report br').length;
    };
    const langue: CoursServi = { ...coursServiDeTest(), langue: 'fr', langueApprise: 'de' };
    expect(dialogue(langue)).toBe(3);
    expect(document.querySelector('.report')?.textContent).toContain('— Quak? Term1.— Ja');
    expect(dialogue(langue, 'Quak — ')).toBe(0);
    expect(dialogue(coursServiDeTest())).toBe(0);
  });

  describe('un texte à écouter', () => {
    const SON = new Uint8Array([1, 2, 3]);
    const report = () => document.querySelector('.report');
    const audio = () => document.querySelector('audio');
    const bouton = (nom: string) => screen.getByRole('button', { name: nom });

    function aEcouter(modifier: (texte: TexteAnnote) => TexteAnnote = (texte) => texte) {
      const servi = coursAvecTextes((module) => ({
        ...module,
        textes: [modifier({ ...texteDeCinqReponses(), aEcouter: true })],
      }));
      return contexteDe({ ...servi, langueApprise: 'de', langue: 'fr' });
    }
    const f = textesDuCours('fr', 'de');

    it('questions_a_l_oreille_puis_le_texte_et_ses_termes', async () => {
      const contexte = aEcouter();
      rendreDansUnCoursVivant(<Textes />, contexte);
      expect(document.querySelector('section > p.muted')?.textContent).toContain(
        f.textes_anleitung_son,
      );
      expect(report()).toBeNull();
      expect(invite()).toContain('Wie war es?');

      repondre('Gut', true);
      expect(report()).not.toBeNull();
      expect(invite()).toContain('«Term1»');
      expect(contexte.enregistrer).not.toHaveBeenCalled();
      for (let n = 1; n <= 4; n++) {
        traduire(contexte, true);
        // Le verdict de chaque terme se dit, bien que les questions soient passées.
        expect(document.querySelector('[role="status"]')?.textContent).toContain(`Sens ${n}`);
      }
      expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith('t2000001', true, 'lecture');
      expect(titre()).toBe('Bericht Fünf');
      expect(document.querySelector('.done')?.textContent).toContain(f.textes_alles_richtig);
    });

    it('le_texte_se_montre_plus_tot_d_un_bouton_sans_changer_la_question', () => {
      rendreDansUnCoursVivant(<Textes />, aEcouter());
      fireEvent.click(bouton(f.textes_montrer));
      expect(report()).not.toBeNull();
      expect(invite()).toContain('Wie war es?');
      expect(screen.queryByRole('button', { name: f.textes_montrer })).toBeNull();
    });

    it('sans_question_le_texte_est_montre_et_sans_terme_le_bilan_suit_les_questions', () => {
      rendreDansUnCoursVivant(
        <Textes />,
        aEcouter((texte) => ({ ...texte, questions: [] })),
      );
      expect(report()).not.toBeNull();
      expect(invite()).toContain('«Term1»');
      cleanup();
      const sansTerme = aEcouter((texte) => ({ ...texte, segments: [{ texte: 'A.' }] }));
      rendreDansUnCoursVivant(<Textes />, sansTerme);
      expect(report()).toBeNull();
      repondre('Gut', false);
      expect(report()).not.toBeNull();
      expect(sansTerme.enregistrer).toHaveBeenCalledExactlyOnceWith('t2000001', false, 'lecture');
    });

    it('le_son_se_demande_au_geste_et_se_joue_avec_son_credit', async () => {
      const contexte = aEcouter();
      const lireSon = vi.mocked(contexte.lireSon).mockResolvedValue(SON);
      const oublier = vi.spyOn(URL, 'revokeObjectURL');
      rendreDansUnCoursVivant(<Textes />, contexte);
      expect(lireSon).not.toHaveBeenCalled();
      fireEvent.click(bouton(f.textes_ecouter));
      await waitFor(() => expect(audio()).not.toBeNull());
      expect(lireSon).toHaveBeenCalledExactlyOnceWith('t2000001', 'texte');
      expect(audio()?.src).toMatch(/^blob:/);
      expect(document.body.textContent).toContain(f.textes_voix);
      cleanup();
      expect(oublier).toHaveBeenCalledOnce();
      oublier.mockRestore();
    });

    it('le_credit_suit_la_langue_apprise', () => {
      const credit = (langueApprise: 'de' | 'en' | 'fr') => {
        cleanup();
        const contexte = aEcouter();
        contexte.cours = { ...contexte.cours, cours: { ...contexte.cours.cours, langueApprise } };
        rendreDansUnCoursVivant(<Textes />, contexte);
        return screen.queryByRole('link', { name: 'CC BY 4.0' })?.parentElement?.textContent;
      };
      expect(credit('de')).toContain(f.textes_voix);
      expect(credit('fr')).toContain(f.ecoute_voix);
      expect(credit('en')).toBeUndefined();
    });

    it('sans_reseau_ou_sans_son_il_le_dit_et_se_redemande', async () => {
      const contexte = aEcouter();
      vi.mocked(contexte.lireSon)
        .mockRejectedValueOnce(new Error('réseau'))
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(SON);
      rendreDansUnCoursVivant(<Textes />, contexte);
      for (let essai = 0; essai < 2; essai++) {
        fireEvent.click(bouton(f.textes_ecouter));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(f.ecoute_fehler));
      }
      fireEvent.click(bouton(f.textes_ecouter));
      await waitFor(() => expect(audio()).not.toBeNull());
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('un_texte_sans_son_garde_son_deroulement', () => {
      rendreDansUnCoursVivant(<Textes />, contexteDe(coursDeCinqReponses(0.8)));
      expect(report()).not.toBeNull();
      expect(invite()).toContain('«Term1»');
      expect(screen.queryByRole('button', { name: t.textes_ecouter })).toBeNull();
    });
  });
});
