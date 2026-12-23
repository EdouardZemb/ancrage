import { expect, it } from 'vitest';
import { analyserContenus } from './analyse.js';
import { exempleDeCours, modifier } from './exemple.fixture.js';

const COURS = 'essai/cours.yaml';
const CARTES_1 = 'essai/cartes/01-grundbegriffe.yaml';
const CARTES_2 = 'essai/cartes/02-vorsilben.yaml';

/** Les cinq cartes de l'exemple : le fichier, le verso, et l'identifiant. */
const ORGAN = { fichier: CARTES_1, verso: 'Erfundenes Organ für Übungszwecke', id: 'ed3d8me1' };
const LAPPEN = { fichier: CARTES_1, verso: 'Teil des Musterorgans', id: 'zaq3f32b' };
const PAAR = { fichier: CARTES_1, verso: 'Gegensatzpaar zum Üben', id: '586my7a4' };
const PROTO = { fichier: CARTES_2, verso: 'erfunden, nur zur Übung', id: '4g84caqa' };
const KONTRA = { fichier: CARTES_2, verso: 'gegen', id: 'rzbyrqna' };

type CarteDEssai = typeof ORGAN;

/** L'exemple, où chaque carte donnée emploie les identifiants qui la suivent. */
function avecLiens(...liens: [CarteDEssai, string[]][]): Map<string, string> {
  const fichiers = exempleDeCours();
  for (const [{ fichier, verso }, ids] of liens) {
    const ligne = `verso: "${verso}"`;
    modifier(fichiers, fichier, ligne, `${ligne}\n    emploie: ${JSON.stringify(ids)}`);
  }
  return fichiers;
}

function avecManifeste(cles: string, fichiers = exempleDeCours()): Map<string, string> {
  return modifier(fichiers, COURS, 'modules:\n', `${cles}\nmodules:\n`);
}

function refus(fichiers: Map<string, string>): string[] {
  return analyserContenus(fichiers).erreurs.map(
    ({ fichier, lieu, message }) => `${fichier} ${lieu} ${message}`,
  );
}

const CYCLE = 'Ce lien ferme un cycle : la carte visée mène déjà à celle-ci, par « emploie ».';
const INCONNUE = 'Ce terme ne désigne aucune carte de ce cours.';

it('emploie_recopie_dans_le_modele_d_un_module_plus_tot_ou_plus_tard', () => {
  const { cours, erreurs } = analyserContenus(
    avecLiens([ORGAN, [KONTRA.id, PAAR.id]], [PROTO, [LAPPEN.id]]),
  );
  expect(erreurs).toEqual([]);
  const cartes = cours[0].modules.flatMap((m) => (m.type === 'cartes' ? m.cartes : []));
  expect(cartes.map(({ id, emploie }) => [id, emploie])).toEqual([
    [ORGAN.id, [KONTRA.id, PAAR.id]],
    [LAPPEN.id, undefined],
    [PAAR.id, undefined],
    [PROTO.id, [LAPPEN.id]],
    [KONTRA.id, undefined],
  ]);
  expect(cartes[1]).not.toHaveProperty('emploie');
});

it('emploie_vide_refuse', () => {
  expect(refus(avecLiens([KONTRA, []]))).toEqual([
    `${CARTES_2} cartes[1].emploie La liste est vide.`,
  ]);
});

it('emploie_mal_forme_refuse', () => {
  expect(refus(avecLiens([KONTRA, ['x']]))).toEqual([
    expect.stringMatching(/cartes\[1\]\.emploie\[0\] Identifiant mal formé/),
  ]);
});

it('emploie_ce_qui_n_est_pas_une_carte_du_cours_refuse', () => {
  // Inconnu, un module, un morphème : le refus nomme le rang du lien.
  expect(refus(avecLiens([KONTRA, [ORGAN.id, 'zzzzzzzz', 'v1xmwpyr', 'w59xqe2s']]))).toEqual([
    `${CARTES_2} cartes[1].emploie[1] ${INCONNUE}`,
    `${CARTES_2} cartes[1].emploie[2] ${INCONNUE}`,
    `${CARTES_2} cartes[1].emploie[3] ${INCONNUE}`,
  ]);
});

it('emploie_la_carte_elle_meme_refuse_une_seule_fois', () => {
  expect(refus(avecLiens([PAAR, [PAAR.id]]))).toEqual([
    `${CARTES_1} cartes[2].emploie[0] Une carte ne peut pas s'employer elle-même.`,
  ]);
});

it('emploie_deux_fois_refuse', () => {
  expect(refus(avecLiens([PROTO, [ORGAN.id, PAAR.id, ORGAN.id]]))).toEqual([
    `${CARTES_2} cartes[0].emploie[2] Carte employée deux fois.`,
  ]);
});

it('un_cycle_de_deux_cartes_refuse_au_lien_qui_le_ferme', () => {
  expect(refus(avecLiens([ORGAN, [PROTO.id]], [PROTO, [PAAR.id, ORGAN.id]]))).toEqual([
    `${CARTES_2} cartes[0].emploie[1] ${CYCLE}`,
  ]);
});

it('un_cycle_de_trois_cartes_refuse_une_fois', () => {
  expect(refus(avecLiens([ORGAN, [LAPPEN.id]], [LAPPEN, [PAAR.id]], [PAAR, [ORGAN.id]]))).toEqual([
    `${CARTES_1} cartes[2].emploie[0] ${CYCLE}`,
  ]);
});

it('deux_cycles_refuses_chacun_a_son_lien', () => {
  expect(
    refus(
      avecLiens(
        [ORGAN, [LAPPEN.id]],
        [LAPPEN, [ORGAN.id]],
        [PROTO, [KONTRA.id]],
        [KONTRA, [PROTO.id]],
      ),
    ),
  ).toEqual([
    `${CARTES_1} cartes[1].emploie[0] ${CYCLE}`,
    `${CARTES_2} cartes[1].emploie[0] ${CYCLE}`,
  ]);
});

it('un_doublon_dans_un_cycle_n_est_pas_un_second_cycle', () => {
  expect(refus(avecLiens([ORGAN, [LAPPEN.id]], [LAPPEN, [ORGAN.id, ORGAN.id]]))).toEqual([
    `${CARTES_1} cartes[1].emploie[1] Carte employée deux fois.`,
    `${CARTES_1} cartes[1].emploie[0] ${CYCLE}`,
  ]);
});

it('un_losange_n_est_pas_un_cycle', () => {
  expect(
    refus(
      avecLiens(
        [ORGAN, [LAPPEN.id, PAAR.id]],
        [LAPPEN, [PROTO.id]],
        [PAAR, [PROTO.id]],
        [PROTO, [KONTRA.id]],
      ),
    ),
  ).toEqual([]);
});

it('un_graphe_dense_se_parcourt_une_fois_par_carte', () => {
  // Trente étages de deux cartes, chacune employant les deux de l'étage suivant : 2^30 chemins.
  const id = (i: number) => `aaaaaa${String(i).padStart(2, '0')}`;
  const cartes = Array.from({ length: 60 }, (_, i) => {
    const premier = i - (i % 2) + 2;
    const emploie = premier < 60 ? `\n    emploie: ["${id(premier)}", "${id(premier + 1)}"]` : '';
    return `  - id: "${id(i)}"\n    type: "b"\n    recto: "Karte ${i}"\n    verso: "x"${emploie}`;
  });
  const fichiers = modifier(
    exempleDeCours(),
    CARTES_1,
    'cartes:\n',
    `cartes:\n${cartes.join('\n')}\n`,
  );
  const erreurs = analyserContenus(fichiers).erreurs.filter(({ fichier }) => fichier === CARTES_1);
  expect(erreurs.filter(({ lieu }) => lieu.includes('emploie'))).toEqual([]);
});

it('un_module_introuvable_ou_illisible_ne_donne_pas_de_faux_refus', () => {
  const introuvable = modifier(
    avecLiens([ORGAN, [KONTRA.id]]),
    COURS,
    'cartes/02-vorsilben.yaml',
    'cartes/02-absent.yaml',
  );
  const illisible = modifier(avecLiens([ORGAN, [KONTRA.id]]), CARTES_2, 'numero: 2', 'numero: "2"');
  for (const fichiers of [introuvable, illisible]) {
    const erreurs = refus(fichiers);
    expect(erreurs).not.toEqual([]);
    expect(erreurs.filter((erreur) => erreur.includes('emploie'))).toEqual([]);
  }
});

it('public_et_acquis_recopies_et_absents_sans_eux', () => {
  const { cours, erreurs } = analyserContenus(
    avecManifeste('public: "Wer gerne übt"\nacquis: ["Organ", "Übung"]'),
  );
  expect(erreurs).toEqual([]);
  expect(cours[0]).toMatchObject({ public: 'Wer gerne übt', acquis: ['Organ', 'Übung'] });
  const [sans] = analyserContenus(exempleDeCours()).cours;
  expect(sans).not.toHaveProperty('public');
  expect(sans).not.toHaveProperty('acquis');
});

it('public_sans_acquis_admis', () => {
  expect(refus(avecManifeste('public: "Wer gerne übt"'))).toEqual([]);
});

it('public_ou_acquis_vide_refuse', () => {
  expect(refus(avecManifeste('public: ""'))).toHaveLength(1);
  expect(refus(avecManifeste('public: "Wer"\nacquis: []'))).toEqual([
    `${COURS} acquis La liste est vide.`,
  ]);
});

it('acquis_sans_public_refuse', () => {
  expect(refus(avecManifeste('acquis: ["Organ"]'))).toEqual([
    `${COURS} acquis acquis demande public : à qui sont-ils acquis ?`,
  ]);
});

it('acquis_en_double_refuse_a_la_forme_pres', () => {
  expect(refus(avecManifeste('public: "Wer"\nacquis: ["Organ", "Übung", "organ"]'))).toEqual([
    `${COURS} acquis[2] Acquis en double.`,
  ]);
  expect(refus(avecManifeste('public: "Wer"\nacquis: ["Brot Teig", "Brotteig"]'))).toEqual([]);
  expect(refus(avecManifeste('public: "Wer"\nacquis: ["C", "C++", "C#"]'))).toEqual([]);
});

it('acquis_qui_est_aussi_une_carte_refuse_quelle_que_soit_son_ecriture', () => {
  const avecRecto = (recto: string, acquis: string) =>
    refus(
      avecManifeste(
        `public: "Wer"\nacquis: ["Organ", "${acquis}"]`,
        modifier(exempleDeCours(), CARTES_1, 'recto: "Probelappen"', `recto: "${recto}"`),
      ),
    );
  const attendu = [
    `${COURS} acquis[1] Cet acquis est aussi une carte du cours : c'est l'un ou l'autre.`,
  ];
  for (const [recto, acquis] of [
    ['Probelappen', 'probelappen'],
    ['Garzeit (Küche)', 'Garzeit (Küche)'],
    ['Garzeit', 'Garzeit (Dauer)'],
    ['Heissluft/Umluft', 'Heissluft/Umluft'],
    ['Heissluft/Umluft', 'Umluft'],
    ['Küchenmaschine (KM)', 'KM'],
    ['Ei', 'Ei'],
    ['Umluft', 'Umluft/Grill'],
  ]) {
    expect(avecRecto(recto, acquis), `${recto} / ${acquis}`).toEqual(attendu);
  }
  expect(avecRecto('Garzeit (Dauer)', 'Dauer')).toEqual([]);
  // Une partie vide n'est pas une forme en commun.
  expect(avecRecto('Heissluft/', 'Umluft/')).toEqual([]);
});
