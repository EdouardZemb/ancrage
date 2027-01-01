/*
 * La gravure d'un extrait de musique (lot MU1, MU1-D6) : VexFlow dessine la portée en SVG. Ce module
 * est le seul à importer la bibliothèque, et ne se charge qu'à la première carte à extrait
 * (`Portee.tsx`). L'extrait arrive déjà contrôlé : une mesure incomplète ferait lever VexFlow.
 */
import {
  Accidental,
  BarNote,
  Beam,
  Dot,
  Formatter,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  type StemmableNote,
  Voice,
} from 'vexflow/bravura';
import type { ExtraitLu, PorteeLue } from '../../../domaine/musique/extrait.js';
import type { Evenement } from '../../../domaine/musique/notation.js';

const LARGEUR_MINIMALE = 280;
const LARGEUR_MAXIMALE = 560;
/** La place d'une portée, lignes supplémentaires comprises, avant le recadrage. */
const HAUTEUR_D_UNE_PORTEE = 110;
const MARGE = 6;
/** Ce qu'on laisse aux notes au-delà de leur largeur la plus serrée. */
const SERRAGE = 0.62;

/** La durée VexFlow d'un nombre de doubles croches. */
function duree(doublesCroches: number): string {
  const durees: Record<number, string> = {
    1: '16',
    2: '8',
    3: '8d',
    4: 'q',
    6: 'qd',
    8: 'h',
    12: 'hd',
    16: 'w',
  };
  return durees[doublesCroches];
}

/** Le ton majeur qui porte cette armure : c'est ainsi que VexFlow la nomme. */
export function tonDeLArmure(armure: number): string {
  const dieses = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
  const bemols = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'];
  return armure >= 0 ? dieses[armure] : bemols[-armure];
}

function noteGravee(evenement: Evenement, cle: 'treble' | 'bass', hampe: 1 | -1 | undefined) {
  const silence = evenement.notes.length === 0;
  const rang = (lettre: string, octave: number) => octave * 7 + 'cdefgab'.indexOf(lettre);
  // VexFlow veut les notes d'un accord du grave à l'aigu.
  const notes = evenement.notes.toSorted(
    (a, b) => rang(a.lettre, a.octave) - rang(b.lettre, b.octave),
  );
  const note = new StaveNote({
    clef: cle,
    keys: silence
      ? [cle === 'treble' ? 'b/4' : 'd/3']
      : notes.map(({ lettre, octave }) => `${lettre}/${octave}`),
    duration: `${duree(evenement.duree)}${silence ? 'r' : ''}`,
    ...(hampe === undefined ? { auto_stem: true } : { stem_direction: hampe }),
  });
  notes.forEach(({ alteration }, i) => {
    if (alteration !== undefined) {
      note.addModifier(new Accidental(['b', 'n', '#'][alteration + 1]), i);
    }
  });
  if ([3, 6, 12].includes(evenement.duree)) Dot.buildAndAttach([note], { all: true });
  return note;
}

/** Les groupes de notes liées par une barre : deux au moins, plus courtes qu'une noire, sans silence. */
export function groupesLies(evenements: readonly Evenement[]): number[][] {
  const groupes: number[][] = [];
  let groupe: number[] = [];
  evenements.forEach((evenement, rang) => {
    const liable = evenement.duree < 4 && evenement.notes.length > 0;
    if (!liable || !evenement.liee) {
      groupes.push(groupe);
      groupe = [];
    }
    if (liable) groupe.push(rang);
  });
  groupes.push(groupe);
  return groupes.filter((x) => x.length >= 2);
}

interface VoixGravee {
  voix: Voice;
  barres: Beam[];
}

function voixGravee(mesures: readonly Evenement[][], cle: 'treble' | 'bass', hampe?: 1 | -1) {
  const voix = new Voice().setMode(Voice.Mode.SOFT);
  const barres: Beam[] = [];
  mesures.forEach((evenements, numero) => {
    if (numero > 0) voix.addTickable(new BarNote());
    const notes = evenements.map((evenement) => noteGravee(evenement, cle, hampe));
    voix.addTickables(notes);
    for (const groupe of groupesLies(evenements)) {
      // Sans sens imposé, la barre en choisit un pour tout le groupe : des hampes opposées ne se lient pas.
      barres.push(
        new Beam(
          groupe.map((rang) => notes[rang] as StemmableNote),
          hampe === undefined,
        ),
      );
    }
  });
  return { voix, barres };
}

function voixDeLaPortee({ cle, voix }: PorteeLue): VoixGravee[] {
  const vexflow = cle === 'fa' ? 'bass' : 'treble';
  if (voix.length === 1) return [voixGravee(voix[0], vexflow)];
  return voix.map((mesures, rang) => voixGravee(mesures, vexflow, rang === 0 ? 1 : -1));
}

/**
 * Dessine `extrait` dans `cible`, à sa largeur. Le trait prend la couleur du texte : le dessin suit
 * le thème. Le SVG est ensuite recadré sur ce qui est dessiné, lignes supplémentaires comprises.
 */
export function graver(cible: HTMLElement, extrait: ExtraitLu): void {
  cible.replaceChildren();
  const boite = Math.min(
    LARGEUR_MAXIMALE,
    Math.max(LARGEUR_MINIMALE, Math.floor(cible.clientWidth)),
  );
  const double = extrait.portees.length > 1;
  const gauche = double ? 22 : MARGE;
  const portees = extrait.portees.map(({ cle }, rang) => {
    const portee = new Stave(gauche, 20 + rang * HAUTEUR_D_UNE_PORTEE, boite - gauche - MARGE);
    if (cle === 'sol-8') portee.addClef('treble', 'default', '8vb');
    else portee.addClef(cle === 'fa' ? 'bass' : 'treble');
    if (extrait.armure !== 0) portee.addKeySignature(tonDeLArmure(extrait.armure));
    if (extrait.mesure !== undefined) portee.addTimeSignature(extrait.mesure.join('/'));
    return portee;
  });
  // Les notes des deux portées partent du même endroit : ce qui sonne ensemble s'aligne.
  const depart = Math.max(...portees.map((portee) => portee.getNoteStartX()));
  const gravees = extrait.portees.map(voixDeLaPortee);
  const formateur = new Formatter();
  for (const voix of gravees) formateur.joinVoices(voix.map((x) => x.voix));
  const toutes = gravees.flat().map((x) => x.voix);
  // Un extrait serré se dessine plus large que sa boîte, puis se réduit : rien ne déborde.
  const place = Math.max(
    boite - depart - MARGE - 12,
    Math.ceil(formateur.preCalculateMinTotalWidth(toutes) * SERRAGE),
  );
  const largeur = depart + place + MARGE + 12;
  for (const portee of portees) portee.setWidth(largeur - gauche - MARGE);

  const rendu = new Renderer(cible as HTMLDivElement, Renderer.Backends.SVG);
  rendu.resize(largeur, HAUTEUR_D_UNE_PORTEE * portees.length + 40);
  const contexte = rendu.getContext();
  contexte.setFillStyle('currentColor');
  contexte.setStrokeStyle('currentColor');
  for (const portee of portees) portee.setNoteStartX(depart).setContext(contexte).draw();
  if (double) {
    const [haut, bas] = portees;
    for (const sorte of ['brace', 'singleLeft', 'singleRight'] as const) {
      new StaveConnector(haut, bas).setType(sorte).setContext(contexte).draw();
    }
  }
  formateur.format(toutes, place);
  gravees.forEach((voix, rang) => {
    for (const { voix: gravee, barres } of voix) {
      gravee.draw(contexte, portees[rang]);
      for (const barre of barres) barre.setContext(contexte).draw();
    }
  });
  recadrer(cible);
}

/** Le SVG prend la largeur de sa boîte, et sa hauteur suit ce qui est dessiné. */
function recadrer(cible: HTMLElement): void {
  const svg = cible.querySelector('svg');
  if (svg === null) return;
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  // Sans moteur de rendu (les tests), il n'y a rien à mesurer : le dessin garde sa taille.
  if (typeof svg.getBBox !== 'function') return;
  const boite = svg.getBBox();
  if (boite.width === 0 || boite.height === 0) return;
  const largeur = Number(svg.getAttribute('width'));
  const haut = Math.floor(boite.y) - MARGE;
  const hauteur = Math.ceil(boite.height) + 2 * MARGE;
  svg.setAttribute('viewBox', `0 ${haut} ${largeur} ${hauteur}`);
  svg.setAttribute('height', String(hauteur));
  svg.style.width = '100%';
  svg.style.height = 'auto';
}
