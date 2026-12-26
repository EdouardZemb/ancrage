// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  coursAvecExplications,
  coursSans,
  coursServiDeTest,
} from '../../../domaine/cours/cours.fixture.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import { NE_SAIT_PAS } from '../../../domaine/feuilles/saisies.js';
import { contexteDeTest, rendreDansLeCours, reponseDeTest } from '../contexte-cours.fixture.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { ErgebnisDeFeuille } from './ErgebnisDeFeuille.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;

// fb000007 est faux le 14, puis juste le 16 ; fb000008 est faux le 15.
const REPONSES = [
  reponseDeTest(1, 'fb000007', false, '2026-10-14'),
  reponseDeTest(2, 'fb000008', false, '2026-10-15'),
  reponseDeTest(3, 'fb000007', true, '2026-10-16'),
];

function afficher(evenements = REPONSES, cours = coursServiDeTest()) {
  const contexte = contexteDeTest({ evenements, cours });
  const unit1 = contexte.cours.feuilles.find(
    ({ id }) => id === 'fe000001',
  ) as ModuleServiDe<'feuille'>;
  const retour = vi.fn();
  const { container } = rendreDansLeCours(
    <ErgebnisDeFeuille feuille={unit1} retour={retour} />,
    contexte,
  );
  return { contexte, retour, container };
}

const textes = (container: Element, selecteur: string): string[] =>
  [...container.querySelectorAll(selecteur)].map((noeud) => noeud.textContent ?? '');

function ligne(container: Element, enonce: string): HTMLElement {
  const trouvee = [...container.querySelectorAll<HTMLElement>('li.element')].find(
    (li) => li.querySelector('.enonce')?.textContent === enonce,
  );
  if (trouvee === undefined) throw new Error(`Aucune ligne pour « ${enonce} »`);
  return trouvee;
}

const verdict = (li: Element): string => li.querySelector('.pill')?.textContent ?? '';

describe('ErgebnisDeFeuille', () => {
  /** La vue de la fiche d'essai, avec les propriétés de plus. */
  function afficherAvec(props: Partial<Parameters<typeof ErgebnisDeFeuille>[0]>) {
    const contexte = contexteDeTest({ evenements: REPONSES, cours: coursServiDeTest() });
    const unit1 = contexte.cours.feuilles.find(
      ({ id }) => id === 'fe000001',
    ) as ModuleServiDe<'feuille'>;
    return rendreDansLeCours(
      <ErgebnisDeFeuille feuille={unit1} retour={vi.fn()} {...props} />,
      contexte,
    );
  }

  it('les_etapes_de_la_correction_disent_leurs_fautes_et_y_menent', () => {
    // Une faute au journal (fb000008) : une seule des huit étapes la porte, et son bouton y mène.
    const { container } = afficherAvec({});
    const etapes = within(screen.getByRole('navigation', { name: t.feuilles_etapes })).getAllByRole(
      'button',
    );
    expect(etapes).toHaveLength(8);
    const avecFaute = etapes.filter((b) => !b.getAttribute('aria-label')?.endsWith(', 0 Fehler'));
    expect(avecFaute).toHaveLength(1);
    expect(avecFaute[0].getAttribute('aria-label')).toMatch(/^Schritt \d von 8, 1 Fehler$/);
    expect(avecFaute[0].querySelector('.fautes')?.textContent).toBe('1');
    expect(etapes.filter((b) => b.querySelector('.fautes') !== null)).toHaveLength(1);

    fireEvent.click(avecFaute[0]);
    const consigne = document.activeElement as HTMLElement;
    expect(consigne.classList.contains('consigne')).toBe(true);
    expect(consigne.closest('.tache')?.querySelector('.pill.ko')).not.toBeNull();
    expect(container.querySelectorAll('.tache')).toHaveLength(8);
  });

  it('la_correction_peut_ne_montrer_que_les_fautes', () => {
    const { container } = afficherAvec({});
    expect(container.querySelectorAll('li.element')).toHaveLength(13);
    fireEvent.click(screen.getByRole('checkbox', { name: t.feuilles_ergebnis_nur_fehler }));
    // La seule faute, dans sa tâche : les autres tâches et les autres lignes sont retirées.
    expect(container.querySelectorAll('li.element')).toHaveLength(1);
    expect(container.querySelectorAll('.tache')).toHaveLength(1);
    expect(verdict(container.querySelector('li.element') as Element)).toMatch(/^Falsch/);
    fireEvent.click(screen.getByRole('checkbox', { name: t.feuilles_ergebnis_nur_fehler }));
    expect(container.querySelectorAll('li.element')).toHaveLength(13);
  });

  it('sans_faute_le_filtre_le_dit', () => {
    const contexte = contexteDeTest({ evenements: [], cours: coursServiDeTest() });
    const unit1 = contexte.cours.feuilles.find(
      ({ id }) => id === 'fe000001',
    ) as ModuleServiDe<'feuille'>;
    const { container } = rendreDansLeCours(
      <ErgebnisDeFeuille feuille={unit1} retour={vi.fn()} />,
      contexte,
    );
    fireEvent.click(screen.getByRole('checkbox', { name: t.feuilles_ergebnis_nur_fehler }));
    expect(container.querySelectorAll('.tache')).toHaveLength(0);
    expect(screen.getByText(t.feuilles_ergebnis_keine_fehler)).toBeTruthy();
  });

  it('refaire_les_fautes_et_recommencer_sont_en_tete_et_en_fin', () => {
    const refaire = vi.fn();
    const recommencer = vi.fn();
    afficherAvec({ refaire, recommencer });
    const fautes = screen.getAllByRole('button', { name: t.feuilles_fehler });
    const neuf = screen.getAllByRole('button', { name: t.feuilles_neu_beginnen });
    expect(fautes).toHaveLength(2);
    expect(neuf).toHaveLength(2);
    fireEvent.click(fautes[1]);
    fireEvent.click(neuf[0]);
    expect(refaire).toHaveBeenCalledTimes(1);
    expect(recommencer).toHaveBeenCalledTimes(1);
    cleanup();

    // Sans faute à refaire, le bouton n'est pas offert.
    afficherAvec({ recommencer });
    expect(screen.queryByRole('button', { name: t.feuilles_fehler })).toBeNull();
  });

  it('une_reponse_je_ne_sais_pas_se_dit_telle_quelle_sans_la_couleur_du_faux', () => {
    const { container } = afficherAvec({
      rendues: { fb000008: { valeur: NE_SAIT_PAS, saisiA: '2026-10-15T08:00:00.000Z' } },
    });
    const pastilles = [...container.querySelectorAll('.pill')].filter((p) =>
      p.textContent?.startsWith(t.feuilles_weiss_nicht),
    );
    expect(pastilles).toHaveLength(1);
    expect(pastilles[0].classList.contains('ko')).toBe(false);
    expect(pastilles[0].classList.contains('offen')).toBe(true);
    // Elle reste une faute pour le filtre et pour l'étape.
    expect(container.querySelectorAll('.pill.ko')).toHaveLength(0);
    fireEvent.click(screen.getByRole('checkbox', { name: t.feuilles_ergebnis_nur_fehler }));
    expect(container.querySelectorAll('li.element')).toHaveLength(1);
  });

  it('ergebnis_suit_l_ordre_de_la_fiche', () => {
    const { container } = afficher();
    expect(textes(container, '.tache .kind')).toEqual([
      'Teil A: Zuordnen',
      'Teil A: Zuordnen',
      'Teil B: Auswählen',
      'Teil B: Auswählen',
      'Teil C: Ergänzen',
      'Teil C: Ergänzen',
      'Teil C: Ergänzen',
      'Teil D: Offene Fragen',
    ]);
    expect(textes(container, '.tache .consigne')).toEqual([
      'Ordnen Sie die Begriffe den Erklärungen zu.',
      'Ordnen Sie die Vorsilben zu.',
      'Wählen Sie die richtige Antwort.',
      'Richtig oder falsch?',
      'Ergänzen Sie mit den Wörtern der Liste.',
      'Ergänzen Sie.',
      'Korrigieren Sie die Schreibweise.',
      'Beantworten Sie die Frage.',
    ]);
    const enonces = textes(container, 'li.element .enonce');
    expect(enonces).toHaveLength(13);
    expect(enonces[0]).toBe('Herz');
    expect(enonces[12]).toBe('Wozu dient die Leber?');
  });

  it('ergebnis_montre_la_loesung_de_chaque_genre', () => {
    const { container } = afficher();
    const loesung = (enonce: string) =>
      ligne(container, enonce).querySelector('.loesung')?.textContent;
    expect(loesung('Herz')).toBe('Lösung: Organ im Brustkorb');
    expect(loesung('tachy-')).toBe('Lösung: Tempo');
    expect(loesung('Was bedeutet hyper-?')).toBe('Lösung: über dem Mass');
    expect(loesung('Die Milz filtert das Blut.')).toBe('Lösung: Richtig');
    expect(ligne(container, 'Die Milz filtert das Blut.').querySelector('.correction')).toBeNull();
    expect(loesung('Der Magen ist ein paariges Organ.')).toBe('Lösung: Falsch');
    expect(
      ligne(container, 'Der Magen ist ein paariges Organ.').querySelector('.correction')
        ?.textContent,
    ).toBe('Der Magen ist ein Hohlorgan.');
    expect(loesung('Das ___ hat vier Kammern, die ___ bildet den Harn.')).toBe(
      'Lösung: Herz · Niere',
    );
    expect(loesung('Tachykardi')).toBe('Lösung: Tachykardie');
    expect(loesung('Wozu dient die Leber?')).toBe('Lösung: Sie verarbeitet Nährstoffe.');
    // Le cours de test n'écrit aucune explication : le bloc ne paraît nulle part.
    expect(container.querySelector('.explication')).toBeNull();
  });

  it('ergebnis_nomme_chaque_trou_pour_le_lecteur_d_ecran', () => {
    const { container } = afficher();
    const phrase = ligne(container, 'Das ___ hat vier Kammern, die ___ bildet den Harn.');
    const trous = within(phrase).getAllByRole('img');
    expect(trous.map((trou) => trou.getAttribute('aria-label'))).toEqual(['Lücke 1', 'Lücke 2']);
    // À l'œil, le trou garde la forme du papier.
    expect(trous.map((trou) => trou.textContent)).toEqual(['___', '___']);
    // Une ligne d'un autre genre n'a aucun trou à nommer.
    expect(within(ligne(container, 'Herz')).queryByRole('img')).toBeNull();
    // Le bouton de signalement lit la phrase de la même façon.
    expect(within(phrase).getByRole('button', { name: /Lücke/ }).getAttribute('aria-label')).toBe(
      formater(t.signaler_quoi, {
        quoi: 'Das Lücke 1 hat vier Kammern, die Lücke 2 bildet den Harn.',
      }),
    );
  });

  it('ergebnis_dit_le_verdict_et_la_date_de_la_derniere_reponse', () => {
    const { container } = afficher();
    const juste = ligne(container, 'Was bedeutet hyper-?');
    expect(verdict(juste)).toBe('Richtig · 16.10.2026');
    expect(juste.querySelector('.pill')?.classList.contains('ok')).toBe(true);
    const faux = ligne(container, 'Die Milz filtert das Blut.');
    expect(verdict(faux)).toBe('Falsch · 15.10.2026');
    expect(faux.querySelector('.pill')?.classList.contains('ko')).toBe(true);
    const neuf = ligne(container, 'Herz');
    expect(verdict(neuf)).toBe('Noch nicht beantwortet');
    expect(neuf.querySelector('.pill')?.classList.contains('offen')).toBe(true);
  });

  it('ergebnis_compte_comme_la_liste', () => {
    const { container } = afficher();
    expect(container.textContent).toContain('1/13 richtig');
  });

  it('ergebnis_dit_que_quiz_et_pruefung_comptent', () => {
    afficher();
    expect(screen.getByText(t.feuilles_ergebnis_hinweis)).toBeTruthy();
  });

  it('ergebnis_ne_cite_que_les_ecrans_du_cours', () => {
    afficher(REPONSES, coursSans('examen'));
    expect(
      screen.getByText('Es zählt jeweils deine letzte Antwort, auch die aus dem Quiz.'),
    ).toBeTruthy();
    cleanup();
    afficher(REPONSES, coursSans('examen', 'cartes'));
    expect(screen.getByText('Es zählt jeweils deine letzte Antwort.')).toBeTruthy();
  });

  it('ergebnis_question_ouverte_auto_evaluee', () => {
    const { container } = afficher();
    const mentions = screen.getAllByText(t.feuilles_ergebnis_selbst);
    expect(mentions).toHaveLength(1);
    const tache = mentions[0]?.closest('.tache');
    expect(tache?.querySelector('.consigne')?.textContent).toBe('Beantworten Sie die Frage.');
    expect(container.querySelectorAll('.tache')).toHaveLength(8);
  });

  it('ergebnis_zurueck_prend_le_focus_et_revient', () => {
    const { retour } = afficher();
    const [bouton] = screen.getAllByRole('button', { name: t.feuilles_zurueck });
    expect(document.activeElement).toBe(bouton);
    fireEvent.click(bouton);
    expect(retour).toHaveBeenCalledTimes(1);
  });

  it('ergebnis_zurueck_aussi_en_bas', () => {
    const { retour, container } = afficher();
    const boutons = screen.getAllByRole('button', { name: t.feuilles_zurueck });
    expect(boutons).toHaveLength(2);
    const dernier = boutons[1] as HTMLElement;
    const listes = container.querySelectorAll('.resultats');
    const derniereListe = listes[listes.length - 1] as Element;
    expect(
      derniereListe.compareDocumentPosition(dernier) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(document.activeElement).toBe(boutons[0]);
    fireEvent.click(dernier);
    expect(retour).toHaveBeenCalledTimes(1);
  });

  it('ergebnis_listes_nommees_par_leur_consigne', () => {
    afficher();
    const listes = screen.getAllByRole('list', {
      name: 'Ordnen Sie die Begriffe den Erklärungen zu.',
    });
    expect(listes).toHaveLength(1);
    expect(listes[0]?.classList.contains('resultats')).toBe(true);
  });

  it('ergebnis_n_ecrit_rien', () => {
    const { contexte } = afficher();
    fireEvent.click(screen.getAllByRole('button', { name: t.feuilles_zurueck })[0] as HTMLElement);
    expect(contexte.enregistrer).not.toHaveBeenCalled();
    expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
  });

  describe('explication', () => {
    const lignesDe = (li: Element) =>
      [...li.querySelectorAll('.explication p')].map((p) => p.textContent);

    it('ergebnis_montre_toujours_l_explication_de_la_bonne_reponse', () => {
      const { container } = afficher(REPONSES, coursAvecExplications(coursServiDeTest()));

      // La dernière réponse est juste, et la bonne réponse s'explique tout de même.
      const juste = ligne(container, 'Was bedeutet hyper-?');
      expect(verdict(juste)).toBe('Richtig · 16.10.2026');
      expect(lignesDe(juste)).toEqual(['Der Murmelkrat misst immer zu viel, also darüber.']);
      expect(juste.querySelectorAll('.explication')).toHaveLength(1);
      // Jamais répondue.
      expect(lignesDe(ligne(container, 'Herz'))).toEqual([
        'Der Gnurpel zeigt immer auf das erste Paar.',
      ]);
      expect(
        lignesDe(ligne(container, 'Das ___ hat vier Kammern, die ___ bildet den Harn.')),
      ).toEqual(['Die Lücken füllt der Brummelkopf von links nach rechts.']);
      expect(ligne(container, 'Wozu dient die Leber?').querySelector('.explication')).toBeNull();
      expect(container.querySelector('[role="status"], [role="alert"]')).toBeNull();
    });

    it('ergebnis_montre_les_explications_des_distracteurs_apres_une_derniere_reponse_fausse', () => {
      const { container } = afficher(
        [
          reponseDeTest(1, 'fb000007', true, '2026-10-14'),
          reponseDeTest(2, 'fb000007', false, '2026-10-16'),
        ],
        coursAvecExplications(coursServiDeTest()),
      );

      const li = ligne(container, 'Was bedeutet hyper-?');
      expect(verdict(li)).toBe('Falsch · 16.10.2026');
      expect(lignesDe(li)).toEqual([
        'unter dem Mass – Darunter liegt nur der Grunwurm.',
        'schnell – Schnell ist der Zimbolwesp, nicht der Murmelkrat.',
        'Der Murmelkrat misst immer zu viel, also darüber.',
      ]);
      expect(li.querySelector('.explication')?.textContent).not.toContain('langsam');
    });
  });
});
