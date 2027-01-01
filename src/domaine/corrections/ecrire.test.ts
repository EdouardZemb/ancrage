import { expect, it } from 'vitest';
import { analyserContenus } from '../contenu/analyse.js';
import { exempleDeCours, modifier } from '../contenu/exemple.fixture.js';
import type { Carte } from '../contenu/modele.js';
import { valeursDe } from './champs.js';
import { type CarteCorrigee, ecrireCorrections } from './ecrire.js';

const FICHIER = 'essai/cartes/01-grundbegriffe.yaml';
const AUTRE_FICHIER = 'essai/cartes/02-vorsilben.yaml';
const CARTE = 'ed3d8me1';
const RELUE = 'zaq3f32b';

const corrigee = (suite: Partial<CarteCorrigee>): CarteCorrigee => ({
  fichier: FICHIER,
  carte: CARTE,
  valeurs: {},
  verifieLe: null,
  ...suite,
});

/** Les cartes du contenu écrit, qui passe le contrôle. */
function cartesDe(fichiers: ReadonlyMap<string, string>): Map<string, Carte> {
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  const modules = cours[0].modules.filter((module) => module.type === 'cartes');
  return new Map(modules.flatMap(({ cartes }) => cartes).map((carte) => [carte.id, carte]));
}

it('les_lignes_des_autres_cartes_ne_bougent_pas', () => {
  const fichiers = exempleDeCours();
  const ecrits = ecrireCorrections(fichiers, [corrigee({ valeurs: { verso: 'Neu' } })]);
  expect(ecrits.get(FICHIER)).toBe(
    fichiers
      .get(FICHIER)
      ?.replace(
        'verso: "Erfundenes Organ für Übungszwecke"',
        'verso: "Neu"\n    statut: "à vérifier"',
      ),
  );
  for (const [chemin, texte] of fichiers) {
    if (chemin !== FICHIER) expect(ecrits.get(chemin)).toBe(texte);
  }
  expect(fichiers).toEqual(exempleDeCours());
});

it.each([
  ['espacees', '{ recto: [ "Testlappen" ] }'],
  ['serrees', '{recto: ["Testlappen"]}'],
])('les_accolades_%s_d_une_autre_carte_ne_bougent_pas', (_nom, flux) => {
  const fichiers = modifier(
    exempleDeCours(),
    FICHIER,
    'verso: "Teil des Musterorgans"',
    `verso: "Teil des Musterorgans"\n    distracteurs: ${flux}`,
  );
  const ecrit = ecrireCorrections(fichiers, [corrigee({ valeurs: { verso: 'Neu' } })]);
  expect(ecrit.get(FICHIER)).toContain(`distracteurs: ${flux}\n`);
});

it.each([
  'Wert: 1.0',
  '12',
  'true',
  'null',
  '- Strich',
  '"Zitat" und \'Zitat\'',
  '# keine Notiz',
  'C:\\Pfad\\neu',
  '🫀 {a: b} [c] & *d',
  `${'sehr lang '.repeat(60)}Ende`,
])('un_texte_ecrit_se_relit_a_l_identique %#', (texte) => {
  const valeurs = { verso: texte, reponses: [texte] };
  const carte = cartesDe(ecrireCorrections(exempleDeCours(), [corrigee({ valeurs })])).get(CARTE);
  expect(carte).toMatchObject(valeurs);
});

it('chaque_champ_s_ecrit_et_se_relit', () => {
  const valeurs = {
    recto: 'Kessel',
    verso: 'Ein grosser Topf',
    aide: 'Er pfeift.',
    reponses: ['der Kessel'],
    definition: {
      indispensables: ['gross', 'aus Metall'],
      enPlus: ['mit Griff'],
      aNePasDire: [{ texte: 'flach', pourquoi: 'So ist die Pfanne.' }],
    },
    distracteurs: { recto: ['Pfanne'], verso: ['Ein Teller'] },
  };
  const cartes = cartesDe(ecrireCorrections(exempleDeCours(), [corrigee({ valeurs })]));
  const carte = cartes.get(CARTE);
  expect(carte && valeursDe(carte)).toStrictEqual(valeurs);
});

it('une_definition_sans_ses_listes_facultatives', () => {
  const valeurs = { definition: { indispensables: ['gross', 'rund'] } };
  const cartes = cartesDe(ecrireCorrections(exempleDeCours(), [corrigee({ valeurs })]));
  expect(cartes.get(CARTE)?.definition).toStrictEqual(valeurs.definition);
});

it('une_valeur_nulle_retire_la_cle', () => {
  const ecrits = ecrireCorrections(exempleDeCours(), [
    { fichier: AUTRE_FICHIER, carte: '4g84caqa', valeurs: { reponses: null }, verifieLe: null },
  ]);
  expect(ecrits.get(AUTRE_FICHIER)).not.toContain('reponses');
});

it('le_statut_suit_la_relecture', () => {
  const statut = (carte: string, verifieLe: string | null) => {
    const ecrits = ecrireCorrections(exempleDeCours(), [
      corrigee({ carte, verifieLe, valeurs: { aide: 'x' } }),
    ]);
    const lue = cartesDe(ecrits).get(carte);
    return [lue?.statut, lue?.verifieLe];
  };
  expect(statut(CARTE, null)).toEqual(['à vérifier', undefined]);
  expect(statut(CARTE, '2027-01-02')).toEqual(['vérifié', '2027-01-02']);
  expect(statut(RELUE, null)).toEqual(['à vérifier', undefined]);
});

it('deux_cartes_d_un_fichier_et_une_d_un_autre', () => {
  const cartes = cartesDe(
    ecrireCorrections(exempleDeCours(), [
      corrigee({ valeurs: { recto: 'Eins' } }),
      { fichier: AUTRE_FICHIER, carte: 'rzbyrqna', valeurs: { verso: 'Drei' }, verifieLe: null },
      corrigee({ carte: RELUE, valeurs: { recto: 'Zwei' } }),
    ]),
  );
  expect([CARTE, RELUE].map((id) => cartes.get(id)?.recto)).toEqual(['Eins', 'Zwei']);
  expect(cartes.get('rzbyrqna')?.verso).toBe('Drei');
});

it.each([
  ['une carte inconnue', corrigee({ carte: 'inconnue' })],
  ['un fichier absent', corrigee({ fichier: 'essai/absent.yaml' })],
])('leve_une_erreur_pour %s', (_nom, absente) => {
  expect(() => ecrireCorrections(exempleDeCours(), [absente])).toThrow(
    `${absente.fichier} : carte corrigée introuvable`,
  );
});
