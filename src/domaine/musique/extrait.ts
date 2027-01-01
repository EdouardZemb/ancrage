/*
 * Un extrait de musique (lot MU1, MU1-D2 à D5) : une portée, ou les deux du piano, une armure, une
 * mesure facultative et des notes dans la notation courte. On le contrôle ici, et l'on en tire les
 * sons à jouer : la note écrite n'est pas la note entendue, que changent l'armure, une altération
 * écrite plus tôt dans la mesure, et la clé à l'octave inférieure.
 */
import { type Evenement, type Lettre, lireLesVoix } from './notation.js';

export type Portee = 'sol' | 'sol-8' | 'fa' | 'piano';

/** L'extrait tel que l'écrit un cours. */
export interface Extrait {
  portee: Portee;
  armure?: string;
  mesure?: string;
  notes?: string;
  haut?: string;
  bas?: string;
  mode?: 'vue' | 'oreille' | 'les-deux';
}

export interface PorteeLue {
  cle: 'sol' | 'sol-8' | 'fa';
  /** Une ou deux voix, chacune en mesures. */
  voix: Evenement[][][];
}

export interface ExtraitLu {
  portees: PorteeLue[];
  /** Le nombre de dièses ; négatif, de bémols. */
  armure: number;
  mesure?: [number, number];
}

/** Un son à jouer : `debut` et `duree` en noires, `hauteur` en demi-tons (60 est le do du milieu). */
export interface Son {
  debut: number;
  duree: number;
  hauteur: number;
}

const MESURES_MAXIMUM = 2;
const NOTES_PAR_VOIX = 16;
/** Huit noires, en doubles croches. */
const DUREE_SANS_MESURE = 32;

type Cle = 'notes' | 'haut' | 'bas';

/** Le nombre de dièses d'une armure écrite (négatif, de bémols), ou rien si elle est mal écrite. */
export function lireArmure(ecrite: string | undefined): number | undefined {
  if (ecrite === undefined) return 0;
  const lue = /^([1-7])([#b])$/.exec(ecrite);
  if (lue === null) return undefined;
  return lue[2] === '#' ? Number(lue[1]) : -Number(lue[1]);
}

function lireMesure(ecrite: string | undefined): [number, number] | undefined {
  // Stryker disable next-line ConditionalExpression: équivalent, une mesure absente n'est pas dans la liste non plus
  if (ecrite === undefined) return undefined;
  if (!['2/4', '3/4', '4/4', '2/2', '3/8', '6/8', '9/8', '12/8'].includes(ecrite)) return undefined;
  const [temps, unite] = ecrite.split('/').map(Number);
  return [temps, unite];
}

function dureeDe(evenements: readonly Evenement[]): number {
  return evenements.reduce((somme, x) => somme + x.duree, 0);
}

function enNoires(doublesCroches: number): string {
  return String(doublesCroches / 4).replace('.', ',');
}

/** Les clés où s'écrivent les notes d'une portée, ou rien si l'extrait en porte d'autres. */
function clesDe(extrait: Extrait): Cle[] | undefined {
  // Ce qui n'est pas un texte ne compte pas : le client lit un cours servi sans rigueur.
  const ecrites = (['notes', 'haut', 'bas'] as const).filter(
    (cle) => typeof extrait[cle] === 'string',
  );
  const attendues: Cle[] = extrait.portee === 'piano' ? ['haut', 'bas'] : ['notes'];
  return ecrites.join() === attendues.join() ? attendues : undefined;
}

function fautesDeDuree(
  cle: Cle,
  voix: readonly Evenement[][][],
  mesure: [number, number] | undefined,
): string[] {
  const fautes: string[] = [];
  voix.forEach((mesures, rang) => {
    if (mesures.flat().length > NOTES_PAR_VOIX) {
      fautes.push(`« ${cle} », voix ${rang + 1} : plus de seize notes`);
    }
  });
  if (mesure === undefined) {
    if (voix.some((mesures) => mesures.length > 1)) {
      fautes.push(`« ${cle} » : une barre demande une « mesure »`);
    } else if (voix.some((mesures) => dureeDe(mesures[0]) > DUREE_SANS_MESURE)) {
      fautes.push(`« ${cle} » : plus de huit noires sans « mesure »`);
    }
    return fautes;
  }
  if (voix.some((mesures) => mesures.length > MESURES_MAXIMUM)) {
    fautes.push(`« ${cle} » : plus de deux mesures`);
  }
  const attendue = (mesure[0] * 16) / mesure[1];
  voix.forEach((mesures, rang) => {
    mesures.forEach((evenements, numero) => {
      const duree = dureeDe(evenements);
      if (duree !== attendue) {
        fautes.push(
          `« ${cle} », voix ${rang + 1}, mesure ${numero + 1} : ${enNoires(duree)} noires au lieu de ${enNoires(attendue)}`,
        );
      }
    });
  });
  return fautes;
}

/** L'extrait lu, ou tout ce qui le fait refuser. */
export function lireExtrait(
  extrait: Extrait,
): { ok: true; extrait: ExtraitLu } | { ok: false; fautes: string[] } {
  if (!['sol', 'sol-8', 'fa', 'piano'].includes(extrait.portee)) {
    return { ok: false, fautes: [`portée inconnue « ${extrait.portee} »`] };
  }
  const fautes: string[] = [];
  if (extrait.mode !== undefined && !['vue', 'oreille', 'les-deux'].includes(extrait.mode)) {
    fautes.push(`mode inconnu « ${extrait.mode} »`);
  }
  const armure = lireArmure(extrait.armure);
  if (armure === undefined) fautes.push(`armure inconnue « ${extrait.armure} »`);
  const mesure = lireMesure(extrait.mesure);
  if (extrait.mesure !== undefined && mesure === undefined) {
    fautes.push(`mesure inconnue « ${extrait.mesure} »`);
  }
  const cles = clesDe(extrait);
  if (cles === undefined) {
    fautes.push(
      extrait.portee === 'piano'
        ? 'une portée « piano » s’écrit dans « haut » et « bas », sans « notes »'
        : `une portée « ${extrait.portee} » s’écrit dans « notes », sans « haut » ni « bas »`,
    );
  }
  const lues: [Cle, Evenement[][][]][] = [];
  for (const cle of cles ?? []) {
    const lu = lireLesVoix(extrait[cle] as string);
    if (lu.ok) lues.push([cle, lu.voix]);
    else fautes.push(`« ${cle} », position ${lu.position + 1} : ${lu.raison}`);
  }
  // Les durées ne se comptent que dans un extrait bien écrit.
  if (fautes.length === 0) {
    if (lues.every(([, voix]) => voix.flat(2).every((x) => x.notes.length === 0))) {
      fautes.push('aucune note, que des silences');
    }
    fautes.push(...lues.flatMap(([cle, voix]) => fautesDeDuree(cle, voix, mesure)));
    const durees = lues.flatMap(([, voix]) => voix.map((mesures) => dureeDe(mesures.flat())));
    if (fautes.length === 0 && durees.some((x) => x !== durees[0])) {
      fautes.push('les voix n’ont pas toutes la même durée');
    }
  }
  if (fautes.length > 0) return { ok: false, fautes };
  const portees = lues.map(([cle, voix]): PorteeLue => {
    const portee = extrait.portee === 'piano' ? (cle === 'haut' ? 'sol' : 'fa') : extrait.portee;
    return { cle: portee, voix };
  });
  return {
    ok: true,
    extrait: { portees, armure: armure as number, ...(mesure === undefined ? {} : { mesure }) },
  };
}

/** Ce que l'armure fait à une lettre : un demi-ton de plus, de moins, ou rien. */
function alterationDeLArmure(armure: number, lettre: Lettre): number {
  // L'ordre des dièses ; celui des bémols est le même, lu à l'envers.
  const rang = 'fcgdaeb'.indexOf(lettre);
  if (rang < armure) return 1;
  if (rang >= 7 + armure) return -1;
  return 0;
}

function sonsDUneVoix(mesures: readonly Evenement[][], armure: number, decalage: number): Son[] {
  const sons: Son[] = [];
  let debut = 0;
  for (const evenements of mesures) {
    // Une altération écrite vaut jusqu'à la barre, pour sa note à son octave.
    const ecrites = new Map<string, number>();
    for (const { notes, duree } of evenements) {
      for (const note of notes) {
        const place = `${note.lettre}${note.octave}`;
        if (note.alteration !== undefined) ecrites.set(place, note.alteration);
        const alteration = ecrites.get(place) ?? alterationDeLArmure(armure, note.lettre);
        const demiTons = [0, 2, 4, 5, 7, 9, 11]['cdefgab'.indexOf(note.lettre)];
        const hauteur = 12 * (note.octave + 1) + demiTons + alteration + decalage;
        sons.push({ debut: debut / 4, duree: duree / 4, hauteur });
      }
      debut += duree;
    }
  }
  return sons;
}

/** Les sons d'un extrait, dans l'ordre du temps, puis du grave à l'aigu. */
export function sonsDe(extrait: ExtraitLu): Son[] {
  return extrait.portees
    .flatMap(({ cle, voix }) =>
      voix.flatMap((mesures) => sonsDUneVoix(mesures, extrait.armure, cle === 'sol-8' ? -12 : 0)),
    )
    .sort((a, b) => a.debut - b.debut || a.hauteur - b.hauteur);
}

function serre(texte: string): string {
  return texte.trim().replace(/\s+/g, ' ');
}

/** L'extrait en une ligne, pour qui relit le cours sur papier. */
export function enTexte(extrait: Extrait): string {
  const tete = [extrait.portee, extrait.armure, extrait.mesure, extrait.mode].filter(
    (x) => x !== undefined,
  );
  const notes = (['notes', 'haut', 'bas'] as const)
    .flatMap((cle) => (extrait[cle] === undefined ? [] : [serre(extrait[cle])]))
    .join(' / ');
  return `${tete.join(', ')} : ${notes}`;
}

/** Les voix d'une clé sous une seule écriture : les notes d'un accord dans un ordre fixe. */
function voixServees(texte: string | undefined): string {
  if (texte === undefined) return '';
  const lu = lireLesVoix(texte);
  if (!lu.ok) return serre(texte);
  return JSON.stringify(
    lu.voix.map((mesures) =>
      mesures.map((evenements) =>
        evenements.map(({ notes, duree, liee }) => [
          notes.map((x) => JSON.stringify([x.octave, x.lettre, x.alteration])).toSorted(),
          duree,
          liee,
        ]),
      ),
    ),
  );
}

/**
 * Ce qui distingue deux extraits : ce qui se dessine, et non la façon de l'écrire. Ni les espaces de
 * bord, ni l'ordre des notes d'un accord, ni les deux écritures de la croche ne comptent ; le mode non
 * plus. Un extrait mal écrit garde son texte.
 */
export function empreinte(extrait: Extrait): string {
  return [
    extrait.portee,
    extrait.armure ?? '',
    extrait.mesure ?? '',
    voixServees(extrait.notes),
    voixServees(extrait.haut),
    voixServees(extrait.bas),
  ].join('|');
}
