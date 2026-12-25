import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { exempleDeCours, valeursDeNoticeDExemple } from '../../domaine/contenu/exemple.fixture.js';
import { cheminDuSon, sonsDuCours } from '../../domaine/ecoute/sons.js';
import { chargerContenus, estUnDossier, lireFichiersContenus } from './chargeur.js';
import {
  creerDepotTemporaire,
  creerLien,
  dossierDuContenu,
  supprimerDepotsTemporaires,
} from './depot-temporaire.fixture.js';
import { coursDExemple, DOSSIER_EXEMPLE } from './exemple.disque.fixture.js';

afterEach(supprimerDepotsTemporaires);

describe('lireFichiersContenus', () => {
  it('lit_un_dossier_avec_des_chemins_en_barres', () => {
    const attendu = exempleDeCours();
    const racine = creerDepotTemporaire(attendu);

    const fichiers = lireFichiersContenus(dossierDuContenu(racine));

    expect([...fichiers.keys()].sort()).toEqual([...attendu.keys()].sort());
    expect(fichiers.get('essai/schemas/muster.svg')).toBe(attendu.get('essai/schemas/muster.svg'));
    expect(fichiers.get('essai/cours.yaml')).toBe(attendu.get('essai/cours.yaml'));
  });
});

describe('les sons', () => {
  const SON = 'essai/sons/0123456789abcdef.mp3';

  it('un_son_est_nomme_sans_etre_lu', () => {
    const racine = creerDepotTemporaire(new Map([...exempleDeCours(), [SON, 'octets']]));
    const dossier = dossierDuContenu(racine);

    expect(lireFichiersContenus(dossier).get(SON)).toBe('');
    const { cours, erreurs } = chargerContenus(dossier);
    expect(erreurs).toEqual([]);
    expect([...(cours[0].sons ?? [])]).toEqual(['0123456789abcdef']);
  });

  it('un_cours_sans_son_ne_le_dit_pas', () => {
    const racine = creerDepotTemporaire(exempleDeCours());
    expect(chargerContenus(dossierDuContenu(racine)).cours[0]).not.toHaveProperty('sons');
  });

  it('un_autre_fichier_du_dossier_des_sons_est_refuse', () => {
    for (const intrus of [
      'essai/sons/notes.txt',
      'essai/sons/0123.mp3',
      'essai/0123456789abcdef.mp3',
    ]) {
      const racine = creerDepotTemporaire(new Map([...exempleDeCours(), [intrus, 'x']]));
      expect(chargerContenus(dossierDuContenu(racine)).erreurs).toEqual([
        { fichier: intrus, lieu: '', message: expect.stringMatching(/non référencé/) },
      ]);
    }
  });

  it('les_sons_de_l_exemple_sont_tous_la_et_se_mettent_bout_a_bout', () => {
    const exemple = coursDExemple();
    expect(sonsDuCours(exemple)).toMatchObject({ manquants: [], enTrop: [] });
    for (const cle of exemple.sons ?? []) {
      const son = fs.readFileSync(path.join(DOSSIER_EXEMPLE, cheminDuSon(exemple.dossier, cle)));
      // Des trames de 96 octets, 24 kHz mono à 32 kbit/s, sans en-tête Xing ni étiquette (E1-D3).
      expect(son.length % 96).toBe(0);
      for (let i = 0; i < son.length; i += 96) {
        expect([son[i], son[i + 1], son[i + 2]]).toEqual([0xff, 0xf3, 0x44]);
      }
      expect(son.includes('Xing') || son.includes('Info')).toBe(false);
    }
  });
});

describe('estUnDossier', () => {
  it('distingue_un_dossier_d_un_fichier_et_d_un_absent', () => {
    const racine = creerDepotTemporaire(new Map([['a.txt', 'x']]));

    expect(estUnDossier(dossierDuContenu(racine))).toBe(true);
    expect(estUnDossier(path.join(dossierDuContenu(racine), 'a.txt'))).toBe(false);
    expect(estUnDossier(path.join(dossierDuContenu(racine), 'nulle-part'))).toBe(false);
  });
});

describe('chargerContenus', () => {
  it('lien_symbolique_refuse', (contexte) => {
    const racine = creerDepotTemporaire(new Map([['a.txt', 'x']]));
    const dossier = dossierDuContenu(racine);
    if (!creerLien(path.join(dossier, 'a.txt'), path.join(dossier, 'lien.txt'))) contexte.skip();

    expect(() => lireFichiersContenus(dossier)).toThrow(/lien symbolique/);
    expect(chargerContenus(dossier).erreurs).toEqual([
      { fichier: 'lien.txt', lieu: '', message: expect.stringMatching(/lien symbolique/) },
    ]);
  });

  it('analyse_un_dossier_valide', () => {
    const racine = creerDepotTemporaire(exempleDeCours());

    const resultat = chargerContenus(dossierDuContenu(racine));

    expect(resultat.erreurs).toEqual([]);
    expect(resultat.cours.map((cours) => cours.dossier)).toEqual(['essai']);
  });

  it('la_notice_de_l_exemple_sur_le_disque_est_celle_de_la_fixture', () => {
    // La notice d'exemple est écrite deux fois : `exemple-contenu/notice.yaml`, que le serveur sert
    // hors de la prod, et la constante `NOTICE` d'`exemple.fixture.ts`. Analysées par le schéma de
    // `notice.yaml`, elles donnent la même date, les mêmes valeurs dans les deux langues et les
    // mêmes liens.
    const surLeDisque = chargerContenus(DOSSIER_EXEMPLE);

    expect(surLeDisque.erreurs).toEqual([]);
    expect(surLeDisque.notice).toEqual(valeursDeNoticeDExemple());
  });

  it('dossier_absent_donne_une_erreur', () => {
    const racine = creerDepotTemporaire(new Map());
    const absent = path.join(dossierDuContenu(racine), 'nulle-part');

    const resultat = chargerContenus(absent);

    expect(resultat.cours).toEqual([]);
    expect(resultat.identifiants.size).toBe(0);
    expect(resultat.erreurs).toEqual([
      {
        fichier: '.',
        lieu: '',
        message: `dossier de contenus introuvable : ${path.resolve(absent)}`,
      },
    ]);
  });
});
