import { expect, it } from 'vitest';
import { type Extrait, empreinte, lireExtrait, sonsDe } from './extrait.js';

/* Extraits inventés, écrits à la main. Ce fichier est muté : pas de `describe`. */

function fautes(extrait: Extrait): string[] {
  const lu = lireExtrait(extrait);
  return lu.ok ? [] : lu.fautes;
}

function sons(extrait: Extrait): [number, number, number][] {
  const lu = lireExtrait(extrait);
  if (!lu.ok) throw new Error(lu.fautes.join(' ; '));
  return sonsDe(lu.extrait).map((x) => [x.debut, x.duree, x.hauteur]);
}

it('une_portee_simple_se_lit_avec_sa_cle_son_armure_et_sa_mesure', () => {
  expect(lireExtrait({ portee: 'fa', armure: '2b', mesure: '3/4', notes: 'C, D, E,' })).toEqual({
    ok: true,
    extrait: {
      armure: -2,
      mesure: [3, 4],
      portees: [
        {
          cle: 'fa',
          voix: [
            [
              [
                { notes: [{ lettre: 'c', octave: 3 }], duree: 4, liee: false },
                { notes: [{ lettre: 'd', octave: 3 }], duree: 4, liee: false },
                { notes: [{ lettre: 'e', octave: 3 }], duree: 4, liee: false },
              ],
            ],
          ],
        },
      ],
    },
  });
});

it('sans_armure_ni_mesure_l_extrait_n_en_a_pas', () => {
  const lu = lireExtrait({ portee: 'sol-8', notes: 'C' });
  expect(lu.ok && lu.extrait.armure).toBe(0);
  expect(lu.ok && 'mesure' in lu.extrait).toBe(false);
  expect(lu.ok && lu.extrait.portees.map((x) => x.cle)).toEqual(['sol-8']);
  const diese = lireExtrait({ portee: 'sol', armure: '7#', notes: 'C' });
  expect(diese.ok && diese.extrait.armure).toBe(7);
});

it('le_piano_a_deux_portees_la_cle_de_sol_en_haut', () => {
  const lu = lireExtrait({ portee: 'piano', haut: 'c2 & E2', bas: 'C,2' });
  expect(lu.ok && lu.extrait.portees.map((x) => [x.cle, x.voix.length])).toEqual([
    ['sol', 2],
    ['fa', 1],
  ]);
});

it('les_notes_s_ecrivent_dans_la_cle_de_leur_portee', () => {
  expect(fautes({ portee: 'piano', notes: 'C' })).toEqual([
    'une portée « piano » s’écrit dans « haut » et « bas », sans « notes »',
  ]);
  expect(fautes({ portee: 'piano', haut: 'C' })).toEqual([
    'une portée « piano » s’écrit dans « haut » et « bas », sans « notes »',
  ]);
  expect(fautes({ portee: 'piano', haut: 'C', bas: 'C', notes: 'C' })).toEqual([
    'une portée « piano » s’écrit dans « haut » et « bas », sans « notes »',
  ]);
  expect(fautes({ portee: 'piano', bas: 'C' })).toHaveLength(1);
  for (const portee of ['sol', 'sol-8', 'fa'] as const) {
    const faute = `une portée « ${portee} » s’écrit dans « notes », sans « haut » ni « bas »`;
    expect(fautes({ portee })).toEqual([faute]);
    expect(fautes({ portee, notes: 'C', haut: 'C' })).toEqual([faute]);
    expect(fautes({ portee, notes: 'C', bas: 'C' })).toEqual([faute]);
  }
});

it('une_notation_refusee_dit_sa_cle_sa_place_et_sa_raison', () => {
  expect(fautes({ portee: 'sol', notes: 'C D H' })).toEqual([
    '« notes », position 5 : caractère inattendu « H »',
  ]);
  expect(fautes({ portee: 'piano', haut: 'C (', bas: '' })).toEqual([
    '« haut », position 3 : caractère inattendu « ( »',
    '« bas », position 1 : aucune note',
  ]);
});

it('une_portee_inconnue_est_refusee', () => {
  expect(fautes({ portee: 'ut' as 'sol', notes: 'C' })).toEqual(['portée inconnue « ut »']);
  expect(fautes({ portee: 'ut' as 'sol', haut: 'C', bas: 'C' })).toEqual([
    'portée inconnue « ut »',
  ]);
});

it('une_valeur_qui_n_est_pas_un_texte_est_refusee_sans_panne', () => {
  const ecrit = (extrait: object) => fautes(extrait as Extrait);
  expect(ecrit({ portee: 'sol', notes: 12 })).toEqual([
    'une portée « sol » s’écrit dans « notes », sans « haut » ni « bas »',
  ]);
  expect(ecrit({ portee: 'sol', notes: 'C', armure: 2 })).toEqual(['armure inconnue « 2 »']);
  expect(ecrit({ portee: 'sol', notes: 'C', mesure: 4 })).toEqual(['mesure inconnue « 4 »']);
  expect(ecrit({ portee: 'sol', notes: 'C', mode: 'muet' })).toEqual(['mode inconnu « muet »']);
  for (const mode of ['vue', 'oreille', 'les-deux']) {
    expect(ecrit({ portee: 'sol', notes: 'C', mode })).toEqual([]);
  }
});

it('une_armure_ou_une_mesure_inconnue_est_refusee', () => {
  expect(fautes({ portee: 'sol', armure: '8#', notes: 'C' })).toEqual(['armure inconnue « 8# »']);
  expect(fautes({ portee: 'sol', armure: '0b', notes: 'C' })).toEqual(['armure inconnue « 0b »']);
  expect(fautes({ portee: 'sol', armure: '2', notes: 'C' })).toEqual(['armure inconnue « 2 »']);
  expect(fautes({ portee: 'sol', armure: 'x2b', notes: 'C' })).toEqual(['armure inconnue « x2b »']);
  expect(fautes({ portee: 'sol', armure: '2bx', notes: 'C' })).toEqual(['armure inconnue « 2bx »']);
  expect(fautes({ portee: 'sol', mesure: '5/4', notes: 'C' })).toEqual(['mesure inconnue « 5/4 »']);
  for (const [mesure, notes] of [
    ['2/4', 'C2'],
    ['3/4', 'C3'],
    ['4/4', 'C4'],
    ['2/2', 'C4'],
    ['3/8', 'C3/2'],
    ['6/8', 'C3'],
    ['9/8', 'C3 C3/2'],
    ['12/8', 'C3 C3'],
  ]) {
    expect(fautes({ portee: 'sol', mesure, notes }), mesure).toEqual([]);
  }
});

it('avec_une_mesure_chaque_mesure_est_complete', () => {
  expect(fautes({ portee: 'sol', mesure: '3/4', notes: 'C D | E F G' })).toEqual([
    '« notes », voix 1, mesure 1 : 2 noires au lieu de 3',
  ]);
  expect(fautes({ portee: 'sol', mesure: '6/8', notes: 'C3 & C D/ E' })).toEqual([
    '« notes », voix 2, mesure 1 : 2,5 noires au lieu de 3',
  ]);
  expect(fautes({ portee: 'piano', mesure: '2/4', haut: 'C D', bas: 'C, D, E,' })).toEqual([
    '« bas », voix 1, mesure 1 : 3 noires au lieu de 2',
  ]);
});

it('un_extrait_fait_deux_mesures_au_plus_et_ses_voix_en_ont_autant', () => {
  expect(fautes({ portee: 'sol', mesure: '2/4', notes: 'C2 | C2 | C2' })).toEqual([
    '« notes » : plus de deux mesures',
  ]);
  expect(fautes({ portee: 'sol', mesure: '2/4', notes: 'C2 | C2' })).toEqual([]);
  expect(fautes({ portee: 'sol', mesure: '2/4', notes: 'C2 & C2 | C2 | C2' })).toEqual([
    '« notes » : plus de deux mesures',
  ]);
  expect(fautes({ portee: 'sol', mesure: '2/4', notes: 'C2 | C2 & C2' })).toEqual([
    'les voix n’ont pas toutes la même durée',
  ]);
  expect(fautes({ portee: 'piano', mesure: '2/4', haut: 'C2 | C2', bas: 'C2' })).toEqual([
    'les voix n’ont pas toutes la même durée',
  ]);
});

it('sans_mesure_un_extrait_n_a_pas_de_barre_et_dure_huit_noires_au_plus', () => {
  expect(fautes({ portee: 'sol', notes: 'C | D' })).toEqual([
    '« notes » : une barre demande une « mesure »',
  ]);
  expect(fautes({ portee: 'sol', notes: 'C D & C | D' })).toEqual([
    '« notes » : une barre demande une « mesure »',
  ]);
  expect(fautes({ portee: 'sol', notes: 'C & C4 C4 C' })).toEqual([
    '« notes » : plus de huit noires sans « mesure »',
  ]);
  expect(fautes({ portee: 'sol', notes: 'C4 C4' })).toEqual([]);
  expect(fautes({ portee: 'sol', notes: 'C4 C4 C/4' })).toEqual([
    '« notes » : plus de huit noires sans « mesure »',
  ]);
  expect(fautes({ portee: 'sol', notes: 'C4 & C2' })).toEqual([
    'les voix n’ont pas toutes la même durée',
  ]);
  expect(fautes({ portee: 'piano', haut: 'C4', bas: 'C, D,' })).toEqual([
    'les voix n’ont pas toutes la même durée',
  ]);
});

it('un_extrait_qui_n_a_que_des_silences_est_refuse', () => {
  expect(fautes({ portee: 'sol', notes: 'z z2' })).toEqual(['aucune note, que des silences']);
  expect(fautes({ portee: 'piano', haut: 'z & z', bas: 'z' })).toEqual([
    'aucune note, que des silences',
  ]);
  expect(fautes({ portee: 'piano', haut: 'z & z', bas: 'C' })).toEqual([]);
  expect(fautes({ portee: 'piano', haut: 'z & C', bas: 'z' })).toEqual([]);
  expect(fautes({ portee: 'sol', mesure: '2/4', notes: 'z2 | z C' })).toEqual([]);
});

it('une_voix_porte_seize_notes_au_plus', () => {
  const seize = Array(16).fill('C/4').join('');
  expect(fautes({ portee: 'sol', notes: seize })).toEqual([]);
  expect(fautes({ portee: 'sol', notes: `${seize}C/4 & C4 C/4` })).toEqual([
    '« notes », voix 1 : plus de seize notes',
  ]);
  expect(fautes({ portee: 'sol', mesure: '4/4', notes: `${seize} | C4` })).toEqual([
    '« notes », voix 1 : plus de seize notes',
  ]);
});

it('les_fautes_de_forme_passent_avant_les_fautes_de_duree', () => {
  expect(fautes({ portee: 'piano', armure: '9b', mesure: '2/4', haut: 'C', bas: 'H' })).toEqual([
    'armure inconnue « 9b »',
    '« bas », position 1 : caractère inattendu « H »',
  ]);
});

it('une_note_sonne_a_sa_hauteur_en_demi_tons_et_a_sa_place_en_noires', () => {
  expect(sons({ portee: 'sol', notes: 'C D/ E/ z F2 G A B' })).toEqual([
    [0, 1, 60],
    [1, 0.5, 62],
    [1.5, 0.5, 64],
    [3, 2, 65],
    [5, 1, 67],
    [6, 1, 69],
    [7, 1, 71],
  ]);
  expect(sons({ portee: 'fa', notes: 'C, A,,' })).toEqual([
    [0, 1, 48],
    [1, 1, 45],
  ]);
});

it('la_cle_a_l_octave_inferieure_sonne_une_octave_plus_bas', () => {
  expect(sons({ portee: 'sol-8', notes: 'C e' })).toEqual([
    [0, 1, 48],
    [1, 1, 64],
  ]);
});

it('l_armure_altere_sa_lettre_a_toutes_les_octaves', () => {
  const gamme = 'C D E F G A B c';
  const hauteurs = (armure: string) =>
    sons({ portee: 'sol', armure, notes: gamme }).map((x) => x[2]);
  expect(hauteurs('1#')).toEqual([60, 62, 64, 66, 67, 69, 71, 72]);
  expect(hauteurs('2#')).toEqual([61, 62, 64, 66, 67, 69, 71, 73]);
  expect(hauteurs('3#')).toEqual([61, 62, 64, 66, 68, 69, 71, 73]);
  expect(hauteurs('4#')).toEqual([61, 63, 64, 66, 68, 69, 71, 73]);
  expect(hauteurs('5#')).toEqual([61, 63, 64, 66, 68, 70, 71, 73]);
  expect(hauteurs('6#')).toEqual([61, 63, 65, 66, 68, 70, 71, 73]);
  expect(hauteurs('7#')).toEqual([61, 63, 65, 66, 68, 70, 72, 73]);
  expect(hauteurs('1b')).toEqual([60, 62, 64, 65, 67, 69, 70, 72]);
  expect(hauteurs('2b')).toEqual([60, 62, 63, 65, 67, 69, 70, 72]);
  expect(hauteurs('3b')).toEqual([60, 62, 63, 65, 67, 68, 70, 72]);
  expect(hauteurs('4b')).toEqual([60, 61, 63, 65, 67, 68, 70, 72]);
  expect(hauteurs('5b')).toEqual([60, 61, 63, 65, 66, 68, 70, 72]);
  expect(hauteurs('6b')).toEqual([59, 61, 63, 65, 66, 68, 70, 71]);
  expect(hauteurs('7b')).toEqual([59, 61, 63, 64, 66, 68, 70, 71]);
});

it('une_alteration_ecrite_vaut_jusqu_a_la_barre_pour_sa_note_a_son_octave', () => {
  expect(
    sons({ portee: 'sol', armure: '1#', mesure: '4/4', notes: '=F F f ^G | F G _B B' }).map(
      (x) => x[2],
    ),
  ).toEqual([65, 65, 78, 68, 66, 67, 70, 70]);
  expect(sons({ portee: 'sol', notes: '[^F_B] [FB]' }).map((x) => x[2])).toEqual([66, 70, 66, 70]);
});

it('une_alteration_ne_passe_pas_d_une_voix_a_l_autre', () => {
  expect(sons({ portee: 'sol', notes: '^f f & F F' })).toEqual([
    [0, 1, 65],
    [0, 1, 78],
    [1, 1, 65],
    [1, 1, 78],
  ]);
});

it('les_deux_portees_du_piano_sonnent_ensemble_dans_l_ordre_du_temps_puis_du_grave', () => {
  expect(sons({ portee: 'piano', mesure: '2/4', haut: 'e2 & c G', bas: '[C,E,]2' })).toEqual([
    [0, 2, 48],
    [0, 2, 52],
    [0, 1, 72],
    [0, 2, 76],
    [1, 1, 67],
  ]);
});

it('deux_extraits_ont_la_meme_empreinte_s_ils_s_ecrivent_pareil_aux_espaces_pres', () => {
  const base: Extrait = { portee: 'sol', armure: '1#', mesure: '2/4', notes: 'C D' };
  expect(empreinte({ ...base, notes: '  C   D ', mode: 'oreille' })).toBe(empreinte(base));
  expect(empreinte({ ...base, notes: 'CD' })).not.toBe(empreinte(base));
  expect(empreinte({ ...base, notes: 'C E' })).not.toBe(empreinte(base));
  expect(empreinte({ ...base, portee: 'fa' })).not.toBe(empreinte(base));
  expect(empreinte({ ...base, armure: '1b' })).not.toBe(empreinte(base));
  expect(empreinte({ portee: 'sol', mesure: '2/4', notes: 'C D' })).not.toBe(empreinte(base));
  expect(empreinte({ ...base, mesure: '2/2' })).not.toBe(empreinte(base));
  expect(empreinte({ portee: 'sol', armure: '1#', notes: 'C D' })).not.toBe(empreinte(base));
  const piano: Extrait = { portee: 'piano', haut: 'C', bas: 'D' };
  expect(empreinte({ portee: 'piano', haut: 'D', bas: 'C' })).not.toBe(empreinte(piano));
  expect(empreinte({ portee: 'piano', haut: 'C', bas: 'E' })).not.toBe(empreinte(piano));
  // Ce qui se dessine pareil a la même empreinte, quelle que soit l'écriture.
  expect(empreinte({ ...base, notes: 'C/ D/2' })).toBe(empreinte({ ...base, notes: 'C/2 D/' }));
  expect(empreinte({ ...base, notes: '[Gce] [^F=B,]' })).toBe(
    empreinte({ ...base, notes: '[ecG] [=B,^F]' }),
  );
  expect(empreinte({ ...base, notes: '[CE]' })).not.toBe(empreinte({ ...base, notes: '[CG]' }));
  expect(empreinte({ ...base, notes: '[CE]' })).not.toBe(empreinte({ ...base, notes: '[Ce]' }));
  expect(empreinte({ ...base, notes: '^C' })).not.toBe(empreinte({ ...base, notes: '=C' }));
  expect(empreinte({ ...base, notes: '=C' })).not.toBe(empreinte({ ...base, notes: 'C' }));
  expect(empreinte({ ...base, notes: 'C' })).not.toBe(empreinte({ ...base, notes: 'C2' }));
  expect(empreinte({ ...base, notes: 'C | D' })).not.toBe(empreinte({ ...base, notes: 'C D' }));
  expect(empreinte({ ...base, notes: 'C & D' })).not.toBe(empreinte({ ...base, notes: 'C D' }));
  // Un extrait mal écrit garde son texte, aux espaces près.
  expect(empreinte({ portee: 'sol', notes: ' C  H ' })).toBe('sol|||C H||');
  expect(empreinte({ portee: 'sol', notes: 'C H' })).not.toBe(
    empreinte({ portee: 'sol', notes: 'C' }),
  );
});
