import { expect, it } from 'vitest';
import { TEXTES_COURS } from './cours/textes-cours.js';
import {
  AUTRES_NOMS,
  classerUnNom,
  estUneCleChoisie,
  nomsCites,
  rendreLesNoms,
} from './noms-cites.js';
import { NOUVEAUTES } from './nouveautes.js';
import { type Langue, textes } from './textes.js';

const LANGUES: readonly Langue[] = ['de', 'fr'];

/** Un écran : les langues de ses cours, et celle de la personne. */
const ecran = (cours: readonly Langue[], application: Langue) => ({ cours, application });

it('les_noms_cites_se_lisent_sous_les_deux_formes_de_guillemets', () => {
  expect(nomsCites('Unter «Konto» wählst du «Hell» oder «Wie das Gerät».')).toEqual([
    'Konto',
    'Hell',
    'Wie das Gerät',
  ]);
  expect(nomsCites('Dans « Compte », tu choisis « Clair ».')).toEqual(['Compte', 'Clair']);
  expect(nomsCites('Rien n’est cité ici.')).toEqual([]);
});

it('dans_un_cours_un_nom_de_l_application_prend_la_langue_de_la_personne', () => {
  // L'encart d'un cours en allemand, pour une personne dont l'interface est en français : le lien
  // du compte est affiché en français dans l'en-tête, les onglets en allemand.
  expect(
    rendreLesNoms('«Konto» steht oben rechts, neben «Suchen».', 'de', ecran(['de'], 'fr')),
  ).toBe('«Compte» steht oben rechts, neben «Suchen».');
  // Et l'inverse : un cours en français, une interface en allemand.
  expect(
    rendreLesNoms('« Compte » est en haut, à côté de « Chercher ».', 'fr', ecran(['fr'], 'de')),
  ).toBe('« Konto » est en haut, à côté de « Chercher ».');
});

it('a_l_accueil_un_nom_d_un_cours_prend_la_langue_des_cours', () => {
  // La ligne est dans la langue de la personne ; ses cours sont tous dans l'autre.
  expect(
    rendreLesNoms('Dans « Aujourd’hui », touche « Compte ».', 'fr', ecran(['de', 'de'], 'fr')),
  ).toBe('Dans « Heute », touche « Compte ».');
  expect(rendreLesNoms('In «Heute» steht «Konto».', 'de', ecran(['fr'], 'de'))).toBe(
    'In «Aujourd’hui» steht «Konto».',
  );
});

it('des_cours_de_deux_langues_donnent_le_nom_dans_les_deux', () => {
  // Celle de la ligne d'abord, l'autre entre parenthèses, sous la même forme de guillemets.
  expect(rendreLesNoms('Dans « Aujourd’hui », tout y est.', 'fr', ecran(['fr', 'de'], 'fr'))).toBe(
    'Dans « Aujourd’hui » (« Heute »), tout y est.',
  );
  expect(rendreLesNoms('In «Heute» steht alles.', 'de', ecran(['de', 'fr'], 'de'))).toBe(
    'In «Heute» («Aujourd’hui») steht alles.',
  );
  // Un nom de l'application n'a qu'une langue, celle de la personne.
  expect(rendreLesNoms('Touche « Compte ».', 'fr', ecran(['fr', 'de'], 'fr'))).toBe(
    'Touche « Compte ».',
  );
});

it('la_meme_langue_des_deux_cotes_sans_cours_ou_un_nom_inconnu_ne_changent_rien', () => {
  const ligne = '«Konto» steht neben «Suchen», und «Irgendwas» bleibt.';
  expect(rendreLesNoms(ligne, 'de', ecran(['de'], 'de'))).toBe(ligne);
  // Sans cours, un nom d'un cours n'a pas de langue où aller.
  expect(rendreLesNoms(ligne, 'de', ecran([], 'de'))).toBe(ligne);
  // Un nom inconnu reste tel quel, même quand ses voisins changent.
  expect(rendreLesNoms(ligne, 'de', ecran(['fr'], 'fr'))).toBe(
    '«Compte» steht neben «Chercher», und «Irgendwas» bleibt.',
  );
  expect(rendreLesNoms('Aucun nom cité.', 'fr', ecran(['de'], 'de'))).toBe('Aucun nom cité.');
});

it('un_mot_hors_des_guillemets_ne_change_pas', () => {
  expect(rendreLesNoms('Heute lernst du in «Heute».', 'de', ecran(['fr'], 'de'))).toBe(
    'Heute lernst du in «Aujourd’hui».',
  );
});

it('un_nom_que_plusieurs_cles_portent_suit_la_cle_ecrite_a_la_main', () => {
  // « Weiter » est le mot d'une carte, d'une question et de la descente, traduits autrement : la
  // nouveauté cite celui de la descente.
  expect(classerUnNom('Weiter', 'de')).toEqual({ dictionnaire: 'cours', cle: 'descente_weiter' });
  expect(classerUnNom('Continuer', 'fr')).toEqual({
    dictionnaire: 'cours',
    cle: 'descente_weiter',
  });
  expect(rendreLesNoms('Geh mit «Weiter» zur nächsten Karte.', 'de', ecran(['fr'], 'de'))).toBe(
    'Geh mit «Continuer» zur nächsten Karte.',
  );
  expect(rendreLesNoms('Passe par « Continuer ».', 'fr', ecran(['de'], 'fr'))).toBe(
    'Passe par « Weiter ».',
  );
});

it('un_nom_ambigu_sans_cle_choisie_ne_se_remplace_pas', () => {
  // « Weitermachen » et « Weiter » donnent « Continuer » ; « Suivant » n'est qu'à une clé. Un texte
  // que deux clés portent avec deux traductions, sans clé choisie, reste tel quel.
  const ambigus = Object.values(TEXTES_COURS.de).filter(
    (texte) => classerUnNom(texte, 'de') === 'ambigu',
  );
  expect(ambigus).toContain('Zurück');
  for (const texte of new Set(ambigus)) {
    expect(rendreLesNoms(`«${texte}»`, 'de', ecran(['fr'], 'fr')), texte).toBe(`«${texte}»`);
  }
});

it('chaque_nom_cite_par_une_nouveaute_est_classe', () => {
  // La porte (U2-D26) : une nouveauté qui cite un nom inconnu ou ambigu échoue ici. Un libellé
  // renommé, que cite une entrée publiée, rejoint `AUTRES_NOMS`.
  for (const langue of LANGUES) {
    const cites = new Set(NOUVEAUTES.flatMap(({ lignes }) => lignes[langue].flatMap(nomsCites)));
    for (const nom of cites) {
      const classe = classerUnNom(nom, langue);
      if (AUTRES_NOMS[langue].includes(nom)) {
        expect(classe, `${langue} ${nom}`).toBeUndefined();
      } else {
        expect(
          classe,
          `${langue} ${nom} : ni un texte d'un écran, ni dans AUTRES_NOMS`,
        ).toBeDefined();
        expect(classe, `${langue} ${nom} : plusieurs clés, à trancher dans CLES_CHOISIES`).not.toBe(
          'ambigu',
        );
      }
      // Un nom qui est à la fois un texte d'un cours et un texte de l'application veut une clé
      // choisie : sans elle, le cours l'emporterait sans que personne l'ait décidé.
      const duCours = Object.values(TEXTES_COURS[langue]).includes(nom);
      const deLApplication = Object.values(textes[langue]).includes(nom);
      if (duCours && deLApplication) {
        expect(
          estUneCleChoisie(nom, langue),
          `${langue} ${nom} : dans les deux dictionnaires`,
        ).toBe(true);
      }
    }
    // Chaque nom de la liste des autres est encore cité : elle ne garde rien de mort.
    expect([...AUTRES_NOMS[langue]].filter((nom) => !cites.has(nom))).toEqual([]);
  }
});

it('un_nom_que_plusieurs_cles_portent_avec_la_meme_traduction_se_remplace', () => {
  // « Abgeben » est le bouton d'un examen et celui d'une fiche, tous deux « Rendre ».
  const cles = Object.entries(TEXTES_COURS.de).filter(([, texte]) => texte === 'Abgeben');
  expect(cles.length).toBeGreaterThan(1);
  expect(
    new Set(cles.map(([cle]) => TEXTES_COURS.fr[cle as keyof typeof TEXTES_COURS.fr])),
  ).toEqual(new Set(['Rendre']));
  expect(rendreLesNoms('Tippe auf «Abgeben».', 'de', ecran(['fr'], 'de'))).toBe(
    'Tippe auf «Rendre».',
  );
});

it('un_nom_des_deux_dictionnaires_est_d_abord_celui_d_un_cours', () => {
  // « Abbrechen » est un bouton d'un cours et un bouton de l'application : sans clé choisie, c'est
  // celui d'un cours. La porte des nouveautés demande une clé choisie avant qu'une entrée le cite.
  expect(Object.values(textes.de)).toContain('Abbrechen');
  expect(classerUnNom('Abbrechen', 'de')).toMatchObject({ dictionnaire: 'cours' });
});

it('un_nom_qui_est_une_propriete_de_tout_objet_reste_tel_quel', () => {
  expect(classerUnNom('constructor', 'de')).toBeUndefined();
  expect(rendreLesNoms('«constructor» und «toString»', 'de', ecran(['fr'], 'fr'))).toBe(
    '«constructor» und «toString»',
  );
});

it('la_phrase_de_la_notice_cite_un_nom_de_l_application', () => {
  for (const langue of LANGUES) {
    const [nom] = nomsCites(textes[langue].nouveautes_notice);
    expect(classerUnNom(nom, langue)).toEqual({ dictionnaire: 'application', cle: 'notice_lien' });
  }
  expect(rendreLesNoms(textes.de.nouveautes_notice, 'de', ecran(['de'], 'fr'))).toBe(
    'Auch die Seite «Confidentialité» hat sich geändert.',
  );
});
