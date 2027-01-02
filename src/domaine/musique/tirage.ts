/*
 * Le tirage d'une carte (lot MU2, MU2-D1 à D5) : au lieu de notes fixes, une étendue où tirer des
 * notes l'une après l'autre, pendant une durée écrite. On contrôle ici ce qu'écrit le cours, on tire
 * la note suivante avec un hasard donné, et l'on rend le bilan d'une série. Rien ici ne lit
 * l'horloge ni ne garde d'état : l'écran s'en charge.
 */
import { lireArmure } from './extrait.js';
import { type Lettre, lireLesVoix, type NoteEcrite } from './notation.js';

/** Le tirage tel que l'écrit un cours. */
export interface Tirage {
  portee: 'sol' | 'sol-8' | 'fa';
  armure?: string;
  /** La note la plus basse et la plus haute, dans la notation courte. */
  de: string;
  a: string;
  secondes: number;
  /** En notes justes par minute. */
  seuil: number;
}

export interface TirageLu {
  cle: 'sol' | 'sol-8' | 'fa';
  /** Le nombre de dièses ; négatif, de bémols. */
  armure: number;
  /** Toutes les notes de l'étendue, de la plus basse à la plus haute. */
  degres: NoteEcrite[];
  secondes: number;
  seuil: number;
}

export type LectureDeTirage = { ok: true; tirage: TirageLu } | { ok: false; fautes: string[] };

/** La plus grande vitesse qu'une réponse porte au journal. */
export const VITESSE_MAXIMUM = 240;

const DEGRES_MINIMUM = 5;
/** Quatre lignes supplémentaires, en degrés. */
const AU_DELA_DE_LA_PORTEE = 8;

/**
 * Les sept lettres, de do à si. Écrites dans une fonction : une table bâtie au chargement du module
 * ferait des mutants statiques, dont chacun relance toute la suite.
 */
function lettres(): readonly Lettre[] {
  return ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
}

/** Le rang d'une note dans la suite des degrés : do, ré, mi… d'octave en octave. */
function rang({ lettre, octave }: NoteEcrite): number {
  return octave * 7 + lettres().indexOf(lettre);
}

function noteDeRang(x: number): NoteEcrite {
  return { lettre: lettres()[x % 7], octave: Math.floor(x / 7) };
}

/** La ligne du bas et la ligne du haut de chaque portée. La clé à l'octave inférieure s'écrit comme la clé de sol. */
function lignes(cle: TirageLu['cle']): [number, number] {
  return cle === 'fa'
    ? [rang({ lettre: 'g', octave: 2 }), rang({ lettre: 'a', octave: 3 })]
    : [rang({ lettre: 'e', octave: 4 }), rang({ lettre: 'f', octave: 5 })];
}

/** La seule note qu'écrit `texte`, sans altération ni durée, ou rien. */
function lireUneBorne(texte: unknown): NoteEcrite | undefined {
  if (typeof texte !== 'string' || !/^[A-Ga-g][,']*$/.test(texte)) return undefined;
  // La notation refuse encore une octave hors de ses bornes.
  const lecture = lireLesVoix(texte);
  return lecture.ok ? lecture.voix[0][0][0].notes[0] : undefined;
}

function estUnEntierEntre(x: unknown, bas: number, haut: number): x is number {
  // `Number.isInteger` refuse déjà ce qui n'est pas un nombre.
  return Number.isInteger(x) && (x as number) >= bas && (x as number) <= haut;
}

/** Le tirage lu, ou tout ce qui le fait refuser. */
export function lireTirage(tirage: Tirage): LectureDeTirage {
  const fautes: string[] = [];
  const cle = (['sol', 'sol-8', 'fa'] as const).find((x) => x === tirage.portee);
  if (cle === undefined) fautes.push('« portee » : attendu « sol », « sol-8 » ou « fa »');
  // Une liste d'un texte se lirait comme lui : seul un texte, ou rien, est une armure.
  const ecrite: unknown = tirage.armure;
  const armure =
    ecrite === undefined || typeof ecrite === 'string' ? lireArmure(ecrite) : undefined;
  if (armure === undefined) {
    fautes.push('« armure » : attendu de « 1# » à « 7# » ou de « 1b » à « 7b »');
  }
  const de = lireUneBorne(tirage.de);
  const a = lireUneBorne(tirage.a);
  if (de === undefined) fautes.push('« de » : une seule note, sans altération ni durée');
  if (a === undefined) fautes.push('« a » : une seule note, sans altération ni durée');
  const degres: NoteEcrite[] = [];
  if (de !== undefined && a !== undefined) {
    for (let x = rang(de); x <= rang(a); x++) degres.push(noteDeRang(x));
    if (rang(de) >= rang(a)) fautes.push('« de » n’est pas plus basse que « a »');
    else if (degres.length < DEGRES_MINIMUM) fautes.push('l’étendue a moins de cinq degrés');
    else if (cle !== undefined) {
      const [bas, haut] = lignes(cle);
      if (rang(de) < bas - AU_DELA_DE_LA_PORTEE || rang(a) > haut + AU_DELA_DE_LA_PORTEE) {
        fautes.push('l’étendue dépasse quatre lignes supplémentaires');
      }
    }
  }
  const { secondes, seuil } = tirage;
  if (!estUnEntierEntre(secondes, 30, 120)) fautes.push('« secondes » : un entier de 30 à 120');
  if (!estUnEntierEntre(seuil, 5, 120)) fautes.push('« seuil » : un entier de 5 à 120');
  if (fautes.length > 0) return { ok: false, fautes };
  // Sans faute, la clé et l'armure sont lues.
  return {
    ok: true,
    tirage: { cle: cle as TirageLu['cle'], armure: armure as number, degres, secondes, seuil },
  };
}

/** Le nom d'une note sous lequel l'appareil la garde : « c4 » est le do du milieu. */
export function cleDeNote({ lettre, octave }: NoteEcrite): string {
  return `${lettre}${octave}`;
}

/** Ce que l'armure fait d'un nom de note : dièse (1), bémol (−1) ou rien (MU2-D3). */
export function alterationDite(lettre: Lettre, armure: number): -1 | 0 | 1 {
  // L'ordre des dièses.
  const place = (['f', 'c', 'g', 'd', 'a', 'e', 'b'] as const).indexOf(lettre);
  if (place < armure) return 1;
  // Les bémols arrivent dans l'ordre des dièses, lu à l'envers.
  if (6 - place < -armure) return -1;
  return 0;
}

/**
 * La note suivante d'une série (MU2-D4) : jamais celle d'avant, et une note de `manquees` (leurs
 * `cleDeNote`) pèse trois fois. `hasard` rend un nombre de 0 à 1.
 */
export function noteSuivante(
  degres: readonly NoteEcrite[],
  avant: NoteEcrite | undefined,
  manquees: ReadonlySet<string>,
  hasard: () => number,
): NoteEcrite {
  const sortie = avant === undefined ? undefined : cleDeNote(avant);
  const candidates = degres.filter((note) => cleDeNote(note) !== sortie);
  const poids = candidates.map((note) => (manquees.has(cleDeNote(note)) ? 3 : 1));
  const total = poids.reduce((somme, x) => somme + x, 0);
  let reste = hasard() * total;
  const tiree = candidates.find((_, i) => {
    reste -= poids[i];
    return reste < 0;
  });
  // Un hasard qui rend un ne tombe dans aucune part : la dernière note.
  return tiree ?? candidates[candidates.length - 1];
}

export interface BilanDeSerie {
  /** En notes justes par minute, entière. */
  vitesse: number;
  /** La part de justes parmi les notes répondues, de 0 à 1. */
  taux: number;
  juste: boolean;
}

/** Le bilan d'une série finie (MU2-D5). */
export function bilanDeSerie(serie: {
  justes: number;
  repondues: number;
  secondes: number;
  seuil: number;
}): BilanDeSerie {
  const { justes, repondues, secondes, seuil } = serie;
  const vitesse = Math.min(VITESSE_MAXIMUM, Math.round((justes * 60) / secondes));
  const taux = repondues === 0 ? 0 : justes / repondues;
  // En entiers : neuf dixièmes ne s'écrivent pas exactement en virgule flottante.
  // Sans réponse, la vitesse est nulle, sous tout seuil admis.
  const juste = vitesse >= seuil && justes * 10 >= repondues * 9;
  return { vitesse, taux, juste };
}

/** La note dans la notation courte : « C » est le do du milieu, « c » celui d'au-dessus. */
export function noteEnTexte({ lettre, octave }: NoteEcrite): string {
  return octave >= 5
    ? `${lettre}${"'".repeat(octave - 5)}`
    : `${lettre.toUpperCase()}${','.repeat(4 - octave)}`;
}

/** Ce que la portée dessine pour une note de la série : la clé, l'armure s'il y en a une, la note. */
export function extraitDeLaNote(
  tirage: Tirage,
  note: NoteEcrite,
): { portee: Tirage['portee']; armure?: string; notes: string } {
  return {
    portee: tirage.portee,
    ...(tirage.armure === undefined ? {} : { armure: tirage.armure }),
    notes: noteEnTexte(note),
  };
}

/** La dernière vitesse et la meilleure (MU2-D9), dans l'ordre du journal ; rien sans série. */
export function vitessesRetenues(
  vitesses: readonly number[],
): { derniere: number; meilleure: number } | undefined {
  if (vitesses.length === 0) return undefined;
  return { derniere: vitesses[vitesses.length - 1], meilleure: Math.max(...vitesses) };
}
