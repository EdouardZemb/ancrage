import { describe, expect, it } from 'vitest';
import { listeAVerifier } from '../../serveur/contenus/a-verifier.js';
import { textesDuCours } from '../../serveur/contenus/client.js';
import { calculerReference } from '../../serveur/contenus/reference.js';
import { coursServiUtilisable, versCoursServi } from '../cours/servi.js';
import { analyserContenus } from './analyse.js';
import {
  exempleAvecFicheAVenir,
  exempleDeCours,
  FICHE_A_VENIR_D_ESSAI,
} from './exemple.fixture.js';
import { siteDuLien } from './lien.js';

/* Le lien d'une tâche de fiche (ancrage#495), du fichier à ce que reçoit l'écran. */

const FEUILLE = 'essai/feuille.yaml';
const LIEN = { texte: 'Rezept ansehen', adresse: 'https://example.org/rezept?teil=1#anfang' };

/** L'exemple, dont la première tâche de `fichier` gagne ces lignes sous sa consigne. */
function avecLignes(lignes: readonly string[], fichier = FEUILLE, exemple = exempleDeCours()) {
  const texte = exemple.get(fichier) ?? '';
  const consigne = /^( *)consigne: .*$/m.exec(texte);
  if (consigne === null) throw new Error(`pas de consigne dans ${fichier}`);
  const ajout = lignes.map((ligne) => `\n${consigne[1]}${ligne}`).join('');
  exemple.set(
    fichier,
    texte.replace(consigne[0], () => consigne[0] + ajout),
  );
  return exemple;
}

const lignesDuLien = (texte: string, adresse: string) => [
  'lien:',
  `  texte: ${JSON.stringify(texte)}`,
  `  adresse: ${JSON.stringify(adresse)}`,
];

const avecLeLien = () => avecLignes(lignesDuLien(LIEN.texte, LIEN.adresse));

function coursDe(fichiers: Map<string, string>) {
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  return cours[0];
}

describe('siteDuLien', () => {
  it.each([
    ['https://example.org', 'example.org'],
    ['https://www.example.org/a/b?c=d#e', 'www.example.org'],
    // Un nom en lettres étrangères se montre sous sa forme réelle, qui ne trompe pas.
    ['https://exаmple.org/', 'xn--exmple-4nf.org'],
  ])('le_site_d_une_adresse_https : %s', (adresse, site) => {
    expect(siteDuLien(adresse)).toBe(site);
  });

  it.each([
    'http://example.org',
    'HTTPS:example.org',
    'javascript:alert(1)//https://example.org',
    'data:text/html,https://example.org',
    '//example.org',
    'example.org',
    'https://',
    'https://exa mple.org',
    ' https://example.org',
    'https://example.org\n',
    'https://example.org\\@autre.example',
    'https://example.org@autre.example/',
    'https://:secret@example.org/',
    '',
    undefined,
    null,
    12,
  ])('toute_autre_adresse_est_refusee : %j', (adresse) => {
    expect(siteDuLien(adresse)).toBeUndefined();
  });
});

describe('le lien dans le contenu', () => {
  it('le_lien_va_du_fichier_au_cours_servi_et_a_l_instantane', () => {
    const cours = coursDe(avecLeLien());
    const servi = JSON.parse(JSON.stringify(versCoursServi(cours)));
    expect(coursServiUtilisable(servi)).toBe(true);
    const feuille = servi.modules.find((module: { type: string }) => module.type === 'feuille');
    for (const fiche of [feuille, calculerReference(cours).feuilles[0]]) {
      const [avec, sans] = fiche.parties[0].taches;
      expect(avec.lien).toEqual(LIEN);
      expect(Object.hasOwn(sans, 'lien')).toBe(false);
    }
  });

  it('sans_lien_rien_ne_change', () => {
    const cours = coursDe(exempleDeCours());
    const ecrit = JSON.stringify([versCoursServi(cours), calculerReference(cours)]);
    expect(ecrit).not.toContain('"lien"');
  });

  it('le_lien_est_un_texte_du_cours_et_se_relit_avec_la_consigne', () => {
    const exemple = avecLeLien();
    const texte = exemple.get(FEUILLE) ?? '';
    exemple.set(FEUILLE, texte.replace(/^statut: .*$/m, 'statut: "à vérifier"'));
    const cours = coursDe(exemple);
    expect(textesDuCours(cours)).toEqual(expect.arrayContaining([LIEN.texte, LIEN.adresse]));
    const liens = listeAVerifier(cours)
      .flatMap(({ elements }) => elements)
      .flatMap(({ champs }) => champs.slice(0, 2))
      .filter(({ libelle }) => libelle === 'Link');
    expect(liens.length).toBeGreaterThan(0);
    expect(JSON.stringify(liens[0])).toContain(`${LIEN.texte} (${LIEN.adresse})`);
  });

  it.each([
    ['une_adresse_sans_https', lignesDuLien('Rezept', 'http://example.org'), 'lien.adresse'],
    ['un_texte_vide', lignesDuLien('', LIEN.adresse), 'lien.texte'],
    ['une_adresse_absente', ['lien:', '  texte: "Rezept"'], 'lien.adresse'],
    ['une_cle_de_plus', [...lignesDuLien('Rezept', LIEN.adresse), '  bild: "x"'], 'lien.bild'],
  ])('est_refuse_avec_son_lieu : %s', (_nom, lignes, lieu) => {
    const { erreurs } = analyserContenus(avecLignes(lignes));
    expect(erreurs).toMatchObject([{ fichier: FEUILLE, lieu: `parties[0].taches[0].${lieu}` }]);
    // Aucun message ne cite le texte du cours.
    expect(erreurs[0].message).not.toMatch(/Rezept|example/);
  });

  it('une_fiche_a_venir_n_admet_pas_de_lien', () => {
    const lignes = lignesDuLien(LIEN.texte, LIEN.adresse);
    const fichiers = avecLignes(lignes, FICHE_A_VENIR_D_ESSAI, exempleAvecFicheAVenir());
    expect(analyserContenus(fichiers).erreurs).toMatchObject([
      { fichier: FICHE_A_VENIR_D_ESSAI, lieu: 'parties[0].taches[0].lien' },
    ]);
  });
});
