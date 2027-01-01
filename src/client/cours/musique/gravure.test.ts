// @vitest-environment happy-dom
/*
 * La gravure, avec la vraie bibliothèque : happy-dom ne mesure pas un dessin, on regarde donc ce qui est
 * dessiné (les marques que VexFlow pose), pas où. Le rendu se vérifie dans le parcours de bout en bout.
 */

import { Accidental, Dot, Stave, StaveNote } from 'vexflow/bravura';
import { afterEach, expect, it, vi } from 'vitest';
import { type Extrait, lireExtrait } from '../../../domaine/musique/extrait.js';
import { graver, groupesLies, tonDeLArmure } from './gravure.js';

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function gravee(extrait: Extrait, largeur?: number): HTMLElement {
  const lu = lireExtrait(extrait);
  if (!lu.ok) throw new Error(lu.fautes.join(' ; '));
  const cible = document.createElement('div');
  if (largeur !== undefined) Object.defineProperty(cible, 'clientWidth', { value: largeur });
  document.body.append(cible);
  graver(cible, lu.extrait);
  return cible;
}

const nombre = (cible: HTMLElement, classe: string) => cible.querySelectorAll(`.${classe}`).length;
const largeurDe = (cible: HTMLElement) => Number(cible.querySelector('svg')?.getAttribute('width'));

it('une_note_seule_se_dessine_sur_une_portee_avec_sa_cle', () => {
  const cible = gravee({ portee: 'sol', notes: 'C' });
  expect(cible.querySelectorAll('svg')).toHaveLength(1);
  expect(nombre(cible, 'vf-stave')).toBe(1);
  expect(nombre(cible, 'vf-clef')).toBe(1);
  expect(nombre(cible, 'vf-stavenote')).toBe(1);
  expect(nombre(cible, 'vf-keysignature')).toBe(0);
  expect(nombre(cible, 'vf-timesignature')).toBe(0);
  expect(nombre(cible, 'vf-beam')).toBe(0);
});

it('l_armure_et_la_mesure_ne_se_dessinent_que_si_l_extrait_les_porte', () => {
  const cible = gravee({ portee: 'fa', armure: '3b', mesure: '3/4', notes: 'C, D, E,' });
  expect(nombre(cible, 'vf-keysignature')).toBe(1);
  expect(nombre(cible, 'vf-timesignature')).toBe(1);
  expect(nombre(cible, 'vf-stavenote')).toBe(3);
});

it('le_dessin_prend_la_couleur_du_texte_et_se_tait_pour_un_lecteur_d_ecran', () => {
  const svg = gravee({ portee: 'sol', notes: 'C D' }).querySelector('svg') as SVGElement;
  expect(svg.getAttribute('aria-hidden')).toBe('true');
  expect(svg.innerHTML).toContain('currentColor');
  // Aucun nom de note dans le dessin : ni texte, ni titre.
  expect(svg.querySelector('title')).toBeNull();
  expect(svg.textContent?.trim()).toBe('');
});

it('la_cle_a_l_octave_inferieure_porte_son_huit', () => {
  const sans = gravee({ portee: 'sol', notes: 'C' }).querySelector('.vf-clef')?.innerHTML.length;
  const avec = gravee({ portee: 'sol-8', notes: 'C' }).querySelector('.vf-clef')?.innerHTML.length;
  expect(avec).toBeGreaterThan(sans as number);
});

it('les_notes_collees_sont_liees_et_une_note_seule_ne_l_est_pas', () => {
  expect(nombre(gravee({ portee: 'sol', notes: 'C/D/ E/F/' }), 'vf-beam')).toBe(2);
  expect(nombre(gravee({ portee: 'sol', notes: 'C/ D/ E' }), 'vf-beam')).toBe(0);
  expect(nombre(gravee({ portee: 'sol', notes: 'C/4D/4E/4F/4' }), 'vf-beam')).toBe(1);
});

/** Ce que la gravure demande à VexFlow pour chaque note : ses hauteurs, ses altérations par rang, ses points. */
function demandes(extrait: Extrait) {
  const alterations: [number, string][] = [];
  vi.spyOn(StaveNote.prototype, 'addModifier').mockImplementation(function (
    this: StaveNote,
    modificateur,
    rang,
  ) {
    if (modificateur instanceof Accidental) {
      alterations.push([rang ?? 0, (modificateur as unknown as { type: string }).type]);
    }
    return this;
  });
  const points = vi.spyOn(Dot, 'buildAndAttach');
  const hampes: number[] = [];
  const dessiner = StaveNote.prototype.draw;
  const notes: string[][] = [];
  vi.spyOn(StaveNote.prototype, 'draw').mockImplementation(function (this: StaveNote) {
    notes.push(this.getKeys());
    if (!this.isRest()) hampes.push(this.getStemDirection());
    dessiner.call(this);
  });
  const cles = vi.spyOn(Stave.prototype, 'addClef');
  const armures = vi.spyOn(Stave.prototype, 'addKeySignature');
  gravee(extrait);
  return {
    alterations,
    points: points.mock.calls.length,
    hampes,
    notes,
    cles: cles.mock.calls.map((appel) => appel.slice(0, 3)),
    armures: armures.mock.calls.map(([ton]) => ton),
  };
}

it('un_silence_un_accord_une_alteration_et_un_point_se_dessinent', () => {
  const cible = gravee({ portee: 'sol', mesure: '4/4', notes: '[^Ce_B]3/2 z/ =F2' });
  expect(nombre(cible, 'vf-stavenote')).toBe(3);
  // Les trois notes de l'accord, le silence et la blanche.
  expect(nombre(cible, 'vf-notehead')).toBe(5);
});

it('chaque_alteration_va_a_sa_note_de_l_accord_une_fois_range_du_grave_a_l_aigu', () => {
  // Écrit dans le désordre : mi aigu, do dièse, si bémol ; rangé, le do est au rang 0, le si au rang 1.
  const vu = demandes({ portee: 'sol', mesure: '4/4', notes: '[e^C_B]3/2 z/ =F2' });
  expect(vu.notes).toEqual([['c/4', 'b/4', 'e/5'], ['b/4'], ['f/4']]);
  expect(vu.alterations).toEqual([
    [0, '#'],
    [1, 'b'],
    [0, 'n'],
  ]);
  // Un point pour la noire pointée, aucun pour la croche ni la blanche.
  expect(vu.points).toBe(1);
});

it('sans_alteration_ni_point_rien_n_est_ajoute_a_la_note', () => {
  const vu = demandes({ portee: 'sol', notes: 'C D2' });
  expect(vu.alterations).toEqual([]);
  expect(vu.points).toBe(0);
});

it('la_cle_et_l_armure_demandees_sont_celles_de_l_extrait', () => {
  expect(demandes({ portee: 'fa', armure: '3b', notes: 'C,' })).toMatchObject({
    cles: [['bass']],
    armures: ['Eb'],
  });
  vi.restoreAllMocks();
  expect(demandes({ portee: 'sol-8', armure: '7#', notes: 'C' })).toMatchObject({
    cles: [['treble', 'default', '8vb']],
    armures: ['C#'],
  });
  vi.restoreAllMocks();
  expect(demandes({ portee: 'piano', haut: 'c', bas: 'C,' }).cles).toEqual([['treble'], ['bass']]);
});

it('les_notes_d_une_barre_ont_toutes_leur_hampe_du_meme_cote', () => {
  // Seules, la première aurait sa hampe en haut et la seconde en bas.
  for (const notes of ['A/c/ z', 'G/B/ z', 'E/4F/4G/4d/4']) {
    const { hampes } = demandes({ portee: 'sol', notes });
    expect(new Set(hampes).size, notes).toBe(1);
    vi.restoreAllMocks();
  }
});

it('a_deux_voix_la_premiere_a_ses_hampes_en_haut_et_la_seconde_en_bas', () => {
  expect(demandes({ portee: 'sol', notes: 'e/f/ g & C/D/ E' }).hampes).toEqual([
    1, 1, 1, -1, -1, -1,
  ]);
});

it('deux_mesures_sont_separees_par_une_barre', () => {
  expect(nombre(gravee({ portee: 'sol', mesure: '2/4', notes: 'C D' }), 'vf-barnote')).toBe(0);
  expect(nombre(gravee({ portee: 'sol', mesure: '2/4', notes: 'C D | E2' }), 'vf-barnote')).toBe(1);
});

it('le_piano_a_deux_portees_et_quatre_voix', () => {
  const cible = gravee({
    portee: 'piano',
    armure: '2#',
    mesure: '4/4',
    haut: 'f2 e2 & A2 A G',
    bas: 'D2 C2 & D,2 A,,2',
  });
  expect(cible.querySelectorAll('svg')).toHaveLength(1);
  expect(nombre(cible, 'vf-stave')).toBe(2);
  expect(nombre(cible, 'vf-clef')).toBe(2);
  expect(nombre(cible, 'vf-keysignature')).toBe(2);
  expect(nombre(cible, 'vf-timesignature')).toBe(2);
  expect(nombre(cible, 'vf-stavenote')).toBe(9);
});

it('le_dessin_a_la_largeur_de_sa_boite_entre_280_et_560', () => {
  expect(largeurDe(gravee({ portee: 'sol', notes: 'C' }, 100))).toBe(280);
  expect(largeurDe(gravee({ portee: 'sol', notes: 'C' }, 400))).toBe(400);
  expect(largeurDe(gravee({ portee: 'sol', notes: 'C' }, 900))).toBe(560);
});

it('un_extrait_serre_se_dessine_plus_large_que_sa_boite', () => {
  const seize = 'c/4d/4e/4f/4 g/4a/4b/4c/4 c/4b/4a/4g/4 f/4e/4d/4c/4';
  const serre = gravee(
    { portee: 'piano', armure: '7b', mesure: '4/4', haut: seize, bas: 'C,4' },
    280,
  );
  expect(largeurDe(serre)).toBeGreaterThan(280);
  expect(nombre(serre, 'vf-stavenote')).toBe(17);
});

it('graver_a_nouveau_remplace_le_dessin', () => {
  const lu = lireExtrait({ portee: 'sol', notes: 'C D' });
  if (!lu.ok) throw new Error('extrait attendu');
  const cible = document.createElement('div');
  graver(cible, lu.extrait);
  graver(cible, lu.extrait);
  expect(cible.querySelectorAll('svg')).toHaveLength(1);
});

it('les_groupes_lies_ont_deux_notes_au_moins_plus_courtes_qu_une_noire', () => {
  const groupes = (notes: string) => {
    const lu = lireExtrait({ portee: 'sol', notes });
    if (!lu.ok) throw new Error(lu.fautes.join(' ; '));
    return groupesLies(lu.extrait.portees[0].voix[0][0]);
  };
  expect(groupes('C/D/ E/F/')).toEqual([
    [0, 1],
    [2, 3],
  ]);
  expect(groupes('C/ D/')).toEqual([]);
  // Une noire, un silence ou une espace coupent la barre.
  expect(groupes('C/D/ED/E/')).toEqual([
    [0, 1],
    [3, 4],
  ]);
  expect(groupes('C/D/z/E/F/')).toEqual([
    [0, 1],
    [3, 4],
  ]);
  expect(groupes('CD/E/')).toEqual([[1, 2]]);
  expect(groupes('C/D')).toEqual([]);
  expect(groupes('C/4D/4E/4F/4G/')).toEqual([[0, 1, 2, 3, 4]]);
});

it('l_armure_porte_le_nom_de_son_ton_majeur', () => {
  expect([0, 1, 2, 3, 4, 5, 6, 7].map(tonDeLArmure)).toEqual([
    'C',
    'G',
    'D',
    'A',
    'E',
    'B',
    'F#',
    'C#',
  ]);
  expect([-1, -2, -3, -4, -5, -6, -7].map(tonDeLArmure)).toEqual([
    'F',
    'Bb',
    'Eb',
    'Ab',
    'Db',
    'Gb',
    'Cb',
  ]);
});
