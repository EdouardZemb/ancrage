import { describe, expect, it } from 'vitest';
import {
  cartesEnCours,
  etapeDuJourEnCours,
  examenEnCours,
  feuilleEnCours,
  heuteEnCours,
  pretestEnCours,
  serieCommencee,
  tacheEntamee,
  texteEnCours,
} from './seances-en-cours.js';

describe('seances-en-cours', () => {
  it('serie_sans_reponse_n_est_pas_une_seance', () => {
    expect(serieCommencee({ faites: 0 })).toBe(false);
    expect(serieCommencee({ faites: 1 })).toBe(true);
  });

  it('cartes_finies_ne_sont_plus_une_seance', () => {
    expect(cartesEnCours({ seance: { faites: 2, file: [] } })).toBe(false);
    expect(cartesEnCours({ seance: { faites: 2, file: ['u'] } })).toBe(true);
    expect(cartesEnCours({ seance: { faites: 0, file: ['u'] } })).toBe(false);
    const posee = { seance: { faites: 0, file: ['u'] } };
    expect(cartesEnCours({ ...posee, carte: { verdict: null } })).toBe(false);
    expect(cartesEnCours({ ...posee, carte: { verdict: { juste: true } } })).toBe(true);
  });

  it('heute_en_cours_des_la_premiere_reponse_jugee_et_tant_que_la_file_n_est_pas_vide', () => {
    const file = ['u'];
    // Aucune réponse : pas une séance.
    expect(heuteEnCours({ seance: { faites: 0, file }, repondue: null })).toBe(false);
    const tapee = (verdict: unknown) => ({ genre: 'carte', etat: { retournee: false, verdict } });
    const posee = { seance: { faites: 0, file }, repondue: null };
    expect(heuteEnCours({ ...posee, question: tapee(null) })).toBe(false);
    expect(heuteEnCours({ ...posee, question: tapee({ juste: false }) })).toBe(true);
    // La première réponse est jugée, la file n'a pas encore avancé : déjà en cours.
    expect(heuteEnCours({ seance: { faites: 0, file }, repondue: true })).toBe(true);
    expect(heuteEnCours({ seance: { faites: 0, file }, repondue: false })).toBe(true);
    expect(heuteEnCours({ seance: { faites: 1, file }, repondue: null })).toBe(true);
    // La file est vide : la séance est finie.
    expect(heuteEnCours({ seance: { faites: 3, file: [] }, repondue: null })).toBe(false);
    expect(heuteEnCours({ seance: { faites: 0, file: [] }, repondue: true })).toBe(false);
  });

  it('des_points_montres_sont_en_cours_et_une_carte_retournee_non', () => {
    const avec = (niveau: string | undefined, retournee: boolean, file = ['u']) =>
      heuteEnCours({
        seance: { faites: 0, file },
        repondue: null,
        question: {
          genre: 'carte',
          etat: { retournee },
          ...(niveau === undefined ? {} : { haute: { niveau } }),
        },
      });
    expect(avec('expliquer', true)).toBe(true);
    expect(avec('transferer', true)).toBe(true);
    expect(avec('expliquer', false)).toBe(false);
    expect(avec('discerner', true)).toBe(false);
    expect(avec(undefined, true)).toBe(false);
    expect(avec('expliquer', true, [])).toBe(false);
  });

  it('une_descente_ouverte_est_en_cours_meme_file_vide', () => {
    const finie = { seance: { faites: 3, file: [] }, repondue: null };
    expect(heuteEnCours({ ...finie, descente: { ouverte: {} } })).toBe(true);
    expect(heuteEnCours({ ...finie, descente: { ouverte: null } })).toBe(false);
  });

  it('pretest_en_cours_apres_une_reponse_tant_qu_une_question_reste', () => {
    const questions = ['a', 'b', 'c'];
    expect(pretestEnCours(null)).toBe(false);
    expect(pretestEnCours({ faites: 0, rang: 0, questions })).toBe(false);
    expect(pretestEnCours({ faites: 1, rang: 0, questions })).toBe(true);
    // La dernière question répondue, avant « Weiter » : la question reste encore à l'écran.
    expect(pretestEnCours({ faites: 3, rang: 2, questions })).toBe(true);
    // À la fin.
    expect(pretestEnCours({ faites: 3, rang: 3, questions })).toBe(false);
  });

  it('etape_du_jour_en_cours_apres_une_reponse_ou_le_modele_montre', () => {
    expect(etapeDuJourEnCours(null)).toBe(false);
    expect(etapeDuJourEnCours({ genre: 'regle', faites: 0 })).toBe(false);
    expect(etapeDuJourEnCours({ genre: 'regle', faites: 1 })).toBe(true);
    expect(etapeDuJourEnCours({ genre: 'parler', montree: false })).toBe(false);
    expect(etapeDuJourEnCours({ genre: 'parler', montree: true })).toBe(true);
  });

  it('examen_remis_n_est_plus_une_seance', () => {
    expect(examenEnCours({ resultat: { note: 4 } })).toBe(false);
    expect(examenEnCours({ resultat: null })).toBe(true);
    expect(examenEnCours(null)).toBe(false);
  });

  it('feuille_sans_reponse_ou_finie_n_est_pas_une_seance', () => {
    expect(feuilleEnCours({ resultats: {}, rang: 0 }, 3)).toBe(false);
    expect(feuilleEnCours({ resultats: { a: true }, rang: 3 }, 3)).toBe(false);
    expect(feuilleEnCours({ resultats: { a: true }, rang: 1 }, 3)).toBe(true);
    expect(feuilleEnCours(null, 3)).toBe(false);
  });

  it('tache_entamee_a_la_valeur_pres', () => {
    // Les formes des tâches : un choix, des cases à remplir, un terme et son rang dans la réserve.
    const initiaux = { a: null, b: ['', ''], c: { place: null, rang: 0.5 } };
    expect(tacheEntamee(initiaux, initiaux)).toBe(false);
    // Un état revenu à l'initial, mais refait : la valeur compte, pas l'objet.
    expect(tacheEntamee({ a: null, b: ['', ''], c: { place: null, rang: 0.5 } }, initiaux)).toBe(
      false,
    );
    expect(tacheEntamee({ ...initiaux, a: 'r' }, initiaux)).toBe(true);
    expect(tacheEntamee({ ...initiaux, b: ['Herz', ''] }, initiaux)).toBe(true);
    expect(tacheEntamee({ ...initiaux, b: [''] }, initiaux)).toBe(true);
    expect(tacheEntamee({ ...initiaux, c: { place: 'x', rang: 0.5 } }, initiaux)).toBe(true);
    expect(tacheEntamee({ ...initiaux, c: { place: null } }, initiaux)).toBe(true);
    expect(tacheEntamee({ ...initiaux, c: [null, 0.5] }, initiaux)).toBe(true);
  });

  it('texte_sans_reponse_ou_au_bilan_n_est_pas_une_seance', () => {
    expect(texteEnCours(null)).toBe(false);
    expect(texteEnCours({ phase: 'jetons', resultats: [], reponses: [] })).toBe(false);
    expect(texteEnCours({ phase: 'jetons', resultats: [true], reponses: [] })).toBe(true);
    // Un texte sans terme commence par ses questions.
    expect(texteEnCours({ phase: 'questions', resultats: [], reponses: [false] })).toBe(true);
    expect(texteEnCours({ phase: 'bilan', resultats: [true], reponses: [false] })).toBe(false);
  });
});
