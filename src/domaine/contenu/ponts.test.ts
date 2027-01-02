import { expect, it } from 'vitest';
import { analyserContenus } from './analyse.js';
import { exempleDeCours, modifier } from './exemple.fixture.js';
import {
  contenuAvecPonts,
  exempleAvecPonts,
  ID_ESSAI,
  ID_POTAGER,
  LAPPEN,
  ORGAN,
  PAILLIS,
  PONT,
  PONT_RETOUR,
  PONTS_D_ESSAI,
  SEMIS,
} from './ponts.fixture.js';
import { comparerAttaches } from './ponts.js';

const refus = (fichiers: Map<string, string>) =>
  analyserContenus(fichiers).erreurs.map((e) => `${e.fichier} ${e.lieu} ${e.message}`);

/** Le refus de `ponts.yaml` où `avant` est devenu `apres`, une fois. */
const refusDe = (avant: string, apres: string) => {
  expect(PONTS_D_ESSAI).toContain(avant);
  return refus(exempleAvecPonts(PONTS_D_ESSAI.replace(avant, apres)));
};

it('les_ponts_se_lisent_dans_l_ordre_du_fichier', () => {
  const { ponts, identifiants } = analyserContenus(exempleAvecPonts());
  expect(ponts).toEqual([
    {
      id: PONT,
      cours: [ID_ESSAI, ID_POTAGER],
      notions: [ORGAN, SEMIS],
      question: "Qu'ont en commun l'organe inventé et le semis en ligne ?",
      points: ['Les deux sont inventés', 'Les deux servent aux essais'],
      aide: 'Pense aux essais.',
      statut: 'source',
    },
    {
      id: PONT_RETOUR,
      cours: [ID_POTAGER, ID_ESSAI],
      notions: [PAILLIS, LAPPEN],
      question: 'Que couvrent le paillis épais et le lobe inventé ?',
      points: ['Le paillis couvre le sol', "Le lobe couvre l'organe"],
      statut: 'source',
    },
  ]);
  expect(identifiants.get(PONT)).toBe('ponts.yaml:ponts[0].id');
  expect(refus(exempleAvecPonts())).toEqual([]);
});

it('sans_ponts_yaml_le_resultat_est_celui_d_avant', () => {
  expect(analyserContenus(exempleDeCours())).not.toHaveProperty('ponts');
});

it('un_pont_releve_du_verrou', () => {
  const sans = modifier(exempleAvecPonts(), 'ids.lock', `${PONT}\n`, '');
  expect(refus(sans)).toEqual([
    `ponts.yaml ponts[0].id L'identifiant ${PONT} est absent d'ids.lock : l'y ajouter avec « corepack pnpm contenus:verrouiller » avant de le publier.`,
  ]);
  // Il partage l'espace des cartes : le même identifiant ne sert pas deux fois.
  expect(refusDe(`id: "${PONT}"`, `id: "${SEMIS}"`)).toEqual(
    expect.arrayContaining([expect.stringContaining(`Identifiant ${SEMIS} en double`)]),
  );
});

it('un_pont_relie_deux_cours_qui_existent', () => {
  expect(refusDe(`["${ID_ESSAI}", "${ID_POTAGER}"]`, `["${ID_ESSAI}", "${ID_ESSAI}"]`)).toEqual([
    'ponts.yaml ponts[0].cours Un pont relie deux cours : le même est nommé deux fois.',
  ]);
  expect(refusDe(`["${ID_ESSAI}", "${ID_POTAGER}"]`, `["${ID_ESSAI}", "zzzzzzzz"]`)).toEqual([
    'ponts.yaml ponts[0].cours[1] Aucun cours de ce contenu ne porte cet identifiant.',
  ]);
});

it('une_notion_est_une_carte_du_cours_nomme_au_meme_rang', () => {
  const message = 'Ce terme ne désigne aucune carte du cours nommé au même rang.';
  expect(refusDe(`["${ORGAN}", "${SEMIS}"]`, `["${SEMIS}", "${ORGAN}"]`)).toEqual([
    `ponts.yaml ponts[0].notions[0] ${message}`,
    `ponts.yaml ponts[0].notions[1] ${message}`,
  ]);
});

it('un_cours_illisible_ne_fait_pas_accuser_le_pont', () => {
  const casse = modifier(
    exempleAvecPonts(),
    'potager/cartes/01-terre.yaml',
    'numero: 1',
    'numero: a',
  );
  expect(refus(casse).filter((erreur) => erreur.startsWith('ponts.yaml'))).toEqual([]);
});

it('deux_ponts_ne_relient_pas_les_memes_notions', () => {
  expect(
    refusDe(
      `    cours: ["${ID_POTAGER}", "${ID_ESSAI}"]\n    notions: ["${PAILLIS}", "${LAPPEN}"]`,
      `    cours: ["${ID_POTAGER}", "${ID_ESSAI}"]\n    notions: ["${SEMIS}", "${ORGAN}"]`,
    ),
  ).toEqual(['ponts.yaml ponts[1].notions Ces deux notions sont déjà reliées, en ponts[0].']);
});

it('les_points_sont_deux_au_moins_et_distincts', () => {
  const points = '["Les deux sont inventés", "Les deux servent aux essais"]';
  expect(refusDe(points, '["Les deux sont inventés"]')).toEqual([
    'ponts.yaml ponts[0].points Attendu au moins 2 points.',
  ]);
  expect(refusDe(points, '["Les deux sont inventés", "les deux sont inventés"]')).toEqual([
    'ponts.yaml ponts[0].points Points en double.',
  ]);
});

it('un_fichier_mal_forme_se_dit_en_francais', () => {
  expect(refus(exempleAvecPonts('format: 1\nponts: []\n'))).toEqual([
    'ponts.yaml ponts La liste est vide.',
  ]);
  expect(refusDe(`["${ID_ESSAI}", "${ID_POTAGER}"]`, `["${ID_ESSAI}"]`)).toEqual([
    'ponts.yaml ponts[0].cours Attendu deux identifiants, entre crochets.',
  ]);
  // Un fichier vide se lit `null`.
  expect(refus(exempleAvecPonts(''))).toEqual([
    'ponts.yaml  Attendu des clés et leurs valeurs, trouvé une valeur vide.',
  ]);
});

it('un_pont_verifie_dit_quand', () => {
  expect(refusDe('statut: "source"', 'statut: "vérifié"')).toEqual([
    'ponts.yaml ponts[0].statut Le statut « vérifié » exige verifie_le (AAAA-MM-JJ).',
  ]);
});

it('le_cours_d_attache_ne_change_pas', () => {
  const { ponts } = contenuAvecPonts();
  const [premier, second] = ponts;
  expect(comparerAttaches(ponts, ponts)).toEqual([]);
  expect(comparerAttaches([], ponts)).toEqual([]);
  expect(comparerAttaches(ponts, [premier])).toEqual([]);
  // Changer de second cours ne déplace aucune réponse.
  expect(comparerAttaches(ponts, [{ ...premier, cours: [ID_ESSAI, 'zzzzzzzz'] }])).toEqual([]);
  const tourne = { ...second, cours: [ID_ESSAI, ID_POTAGER] as [string, string] };
  expect(comparerAttaches(ponts, [premier, tourne])).toEqual([
    {
      fichier: 'ponts.yaml',
      lieu: 'ponts[1].cours[0]',
      message: expect.stringContaining(`Le cours d'attache du pont ${PONT_RETOUR} a changé`),
    },
  ]);
});
