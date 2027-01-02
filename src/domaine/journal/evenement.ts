import { z } from 'zod';
import { FORMAT_IDENTIFIANT } from '../contenu/identifiants.js';
import { VITESSE_MAXIMUM } from '../musique/tirage.js';
import { NIVEAUX_HAUTS, type NiveauHaut } from '../niveaux.js';
import { codeDeFaute } from '../phrases/faute.js';
import { estDateIso, horodatage, joursEntre } from './temps.js';

/*
 * L'événement du journal de progression (ADR-0004, invariant 5) : une réponse, un examen remis, une
 * absence annoncée (ADR-0018), qui n'entre dans aucune dérivation, l'annulation d'une réponse
 * (ADR-0021), que rien ne compte alors plus, ou un réglage du programme (ADR-0022) : un objectif coché,
 * des étapes décalées, une étape ouverte ou le temps prévu par jour (ADR-0028).
 * Le journal ne fait que grandir, et tout état (boîtes, échéances, séries) en est dérivé par des
 * fonctions pures (`progression/etat.ts`).
 *
 * Champs remplis par le téléphone. Le serveur ajoute `personne`, tirée de la session et jamais du
 * message, et `recu_a` : `schemaEvenement` refuse tout champ en plus (invariant 6).
 *
 * Le texte saisi par la personne n'entre jamais dans un événement (ADR-0007).
 */

/**
 * Le format des événements ; il n'évolue que par ajouts de champs facultatifs. `v` reste à 1 : un
 * serveur d'avant refuse tout autre `v`, et un ajout facultatif (le `mode` d'une réponse, ADR-0013)
 * n'a pas besoin d'un nouveau numéro pour que les événements d'avant restent valides.
 */
export const VERSION_EVENEMENT = 1;

/**
 * Le mode d'une carte révisée à l'écoute (ADR-0019). La `v0.32.0` est la première à l'accepter : le
 * serveur ne redescend plus sous elle (`docs/exploitation.md`).
 */
export const MODE_ECOUTEE = 'ecoutee';

/**
 * Le geste par lequel une réponse a été donnée (ADR-0013), et non l'onglet où elle l'a été :
 * `retournee` (carte retournée, jugée par la personne), `saisie` (réponse tapée, jugée par
 * l'application), `corrigee` (saisie jugée fausse, puis déclarée juste par la personne), `choix`
 * (une proposition parmi plusieurs), `assemblage` (tuiles d'un mot), `pointage` (un point touché
 * sur un dessin), `association` (appariement, classement), `montree` (réponse montrée puis jugée
 * par la personne), `lecture` (le bilan d'un texte), `ecoutee` (carte entendue, jugée par la personne,
 * ADR-0019). Ce sont les modes d'une révision.
 */
export const MODES_DE_REVISION = [
  'retournee',
  'saisie',
  'corrigee',
  'choix',
  'assemblage',
  'pointage',
  'association',
  'montree',
  'lecture',
  MODE_ECOUTEE,
] as const;

/** Le mode d'une réponse de pré-test (ADR-0014) : un choix, donné avant d'avoir appris. */
export const MODE_PRETEST = 'pretest';

/**
 * Le mode d'une réponse anticipée (ADR-0015) : donnée sur une fiche avant sa correction, et jugée à
 * l'arrivée des réponses.
 */
export const MODE_ANTICIPEE = 'anticipee';

/**
 * Tous les modes qu'une réponse peut porter : les gestes d'une révision, puis `pretest` et
 * `anticipee`, qui disent un moment et non un geste, et qu'aucune dérivation ne compte comme une
 * révision (`horsDesRevisions`).
 */
export const MODES_DE_REPONSE = [...MODES_DE_REVISION, MODE_PRETEST, MODE_ANTICIPEE] as const;

export type ModeDeReponse = (typeof MODES_DE_REPONSE)[number];

/** Les modes d'une révision : tous, sauf `pretest` et `anticipee`. */
export type ModeDeRevision = (typeof MODES_DE_REVISION)[number];

export interface ResultatReponse {
  juste: boolean;
  /** Absent des réponses d'avant l'ADR-0013, et de toute réponse que l'appareil n'a pas qualifiée. */
  mode?: ModeDeReponse;
  /**
   * Le niveau de la question posée (ADR-0020), quand elle est au-dessus de la définition. Absent : la
   * définition, donc toute réponse d'avant. « Heute » seule l'écrit (N3-D10).
   */
  niveau?: NiveauHaut;
  /**
   * La vitesse d'une série de notes tirées (ADR-0026), en notes justes par minute. Présente : la
   * réponse est une série, et non un choix parmi des propositions.
   */
  vitesse?: number;
  /**
   * Le code de la faute prévue, dans la réponse fausse à une phrase composée (ADR-0027) : il est écrit au
   * cours, et ne dit ni la phrase ni la saisie.
   */
  faute?: string;
}

export interface ResultatExamen {
  /** Les bonnes réponses. */
  points: number;
  /** Les questions posées. */
  questions: number;
  /** La note suisse, de 1 à 6, par demi-points. */
  note: number;
  /** La durée, arrondie, d'au moins une minute. */
  minutes: number;
  /** Le nombre de chapitres de l'examen. */
  chapitres: number;
  /** Le palier du programme que cet examen juge (ADR-0022). Absent : un examen libre. */
  palier?: string;
}

interface Commun {
  /** UUIDv7 en minuscules, créé sur l'appareil (`creerIdEvenement`). */
  id: string;
  cours: string;
  /**
   * L'unité qui reçoit la réponse : `<id>` ou `<id>:inverse` pour une carte, l'identifiant du
   * module pour un examen, celui du cours pour une absence ou un décalage, celle de la réponse pour son
   * annulation, celui de l'objectif pour une coche, celui de l'étape ou du palier pour une ouverture.
   */
  unite: string;
  /** L'heure locale de l'appareil, avec son décalage : `AAAA-MM-JJTHH:MM:SS.mmm±HH:MM`. */
  repondu_a: string;
  /** Un UUID tiré au hasard sur l'appareil. */
  appareil: string;
  v: 1;
}

export type Evenement =
  | (Commun & { type: 'reponse'; resultat: ResultatReponse })
  | (Commun & { type: 'examen'; resultat: ResultatExamen });

/**
 * Le réglage entier des jours sans révision (ADR-0018), tel qu'il vaut à partir du jour où
 * l'événement est posé, jusqu'au suivant.
 */
export interface ReglageDAbsence {
  /** Le jour libre de chaque semaine, de 1 (lundi) à 7 ; `null` : aucun. */
  libre: number | null;
  /** Une pause, du premier au dernier jour compris (`AAAA-MM-JJ`) ; `null` : aucune. */
  pause: { du: string; au: string } | null;
}

/** Une absence annoncée (ADR-0018) : le jour libre et la pause que la personne a choisis. */
export type Absence = Commun & { type: 'absence'; resultat: ReglageDAbsence };

/**
 * L'annulation d'une réponse (ADR-0021) : `reponse` est l'`id` de l'événement annulé, seul à le
 * désigner. La réponse reste au journal ; rien ne la compte plus (`progressionDe`).
 */
export type Annulation = Commun & { type: 'annulation'; resultat: { reponse: string } };

/** Un objectif coché ou décoché (ADR-0022) : `unite` est le sien, et le dernier du journal vaut. */
export type Coche = Commun & { type: 'objectif'; resultat: { atteint: boolean } };

/** Une poussée du programme : tout ce qui n'était pas ouvert à la fin du jour `depuis` recule. */
export interface Decalage {
  /** Le jour du geste, `AAAA-MM-JJ`. */
  depuis: string;
  /** De 1 à 4. */
  semaines: number;
}

/** Les décalages du programme (ADR-0022), le réglage entier, dans l'ordre où ils s'appliquent. */
export type DecalageDuProgramme = Commun & {
  type: 'decalage';
  resultat: { decalages: Decalage[] };
};

/**
 * Une étape du programme ouverte, ou l'examen d'un palier (ADR-0028) : `unite` est la sienne, et `depuis`
 * le jour de l'ouverture. Le premier de ces jours vaut : rien ne la referme.
 */
export type Ouverture = Commun & { type: 'etape'; resultat: { depuis: string } };

/** Le temps prévu par jour (ADR-0028), en minutes ; `null` : autant que d'habitude. Le dernier vaut. */
export type TempsPrevu = Commun & { type: 'rythme'; resultat: { minutes: number | null } };

/**
 * Tout ce que le journal range, envoie et relit. Le domaine n'en dérive la progression que par
 * `progressionDe` : les réponses et les examens qui comptent.
 */
export type EvenementDuJournal =
  Evenement | Absence | Annulation | Coche | DecalageDuProgramme | Ouverture | TempsPrevu;

/**
 * Vrai pour une réponse ou un examen, et pour eux seuls : une absence, une annulation, ou le type d'une
 * version à venir, qu'un appareil range sans le valider, n'est pas une progression.
 */
export function estDeLaProgression(evenement: EvenementDuJournal): evenement is Evenement {
  return evenement.type === 'reponse' || evenement.type === 'examen';
}

const AUCUNE_ANNULEE: ReadonlySet<string> = new Set();

/** Les `id` que nomment les annulations de `evenements` (ADR-0021). */
export function reponsesAnnulees(evenements: readonly EvenementDuJournal[]): ReadonlySet<string> {
  return new Set(
    evenements.flatMap((evenement) =>
      evenement.type === 'annulation' ? [evenement.resultat.reponse] : [],
    ),
  );
}

/** Une réponse que nomme une annulation. Un examen ne s'annule pas. */
export function estAnnulee(evenement: Evenement, annulees: ReadonlySet<string>): boolean {
  return evenement.type === 'reponse' && annulees.has(evenement.id);
}

/**
 * Ce dont la progression se dérive : les réponses et les examens de `evenements`, dans leur ordre, sans
 * les réponses annulées, que leur annulation soit dans `evenements`, avant ou après elles, ou déjà
 * connue (`annulees`). Rend le même tableau quand rien n'en sort : un journal rangé le reste.
 */
export function progressionDe(
  evenements: readonly EvenementDuJournal[],
  annulees: ReadonlySet<string> = AUCUNE_ANNULEE,
): readonly Evenement[] {
  const nommees = reponsesAnnulees(evenements);
  const gardes = evenements
    .filter(estDeLaProgression)
    .filter((evenement) => !estAnnulee(evenement, annulees) && !estAnnulee(evenement, nommees));
  return gardes.length === evenements.length ? (evenements as readonly Evenement[]) : gardes;
}

/** Une réponse de pré-test : rien de ce qui se dérive du journal ne la compte (B-D9, ADR-0014). */
export function estPretest(evenement: Evenement): boolean {
  return evenement.type === 'reponse' && evenement.resultat.mode === MODE_PRETEST;
}

/**
 * Une réponse que rien de ce qui se dérive du journal ne compte comme une révision : un pré-test
 * (ADR-0014) ou une réponse anticipée (ADR-0015).
 */
export function horsDesRevisions(evenement: Evenement): boolean {
  if (evenement.type !== 'reponse') return false;
  const { mode } = evenement.resultat;
  return mode === MODE_PRETEST || mode === MODE_ANTICIPEE;
}

/**
 * Une faute à la question d'un niveau haut (ADR-0020) : elle ne dit rien de la définition. Elle laisse
 * neuve une notion jamais répondue, et n'est pas sa découverte.
 */
export function estUneFauteHaute(evenement: Evenement): boolean {
  return (
    // Stryker disable next-line ConditionalExpression: équivalent, le résultat d'un examen n'a pas de niveau : la condition ne sert que le typage
    evenement.type === 'reponse' &&
    evenement.resultat.niveau !== undefined &&
    !evenement.resultat.juste
  );
}

/** La vitesse que porte l'événement, s'il est une série de notes tirées (ADR-0026). */
function vitesseDe(evenement: Evenement): number | undefined {
  // Stryker disable next-line ConditionalExpression: équivalent, le résultat d'un examen n'a pas de vitesse : la condition ne sert que le typage
  if (evenement.type !== 'reponse') return undefined;
  return evenement.resultat.vitesse;
}

/** Les vitesses des séries de `unite`, dans l'ordre de `evenements` (MU2-D9). */
export function vitessesDeLaCarte(evenements: readonly Evenement[], unite: string): number[] {
  return evenements.flatMap((evenement) => {
    const vitesse = vitesseDe(evenement);
    return vitesse !== undefined && evenement.unite === unite ? [vitesse] : [];
  });
}

/** Le mode d'une série de notes tirées (ADR-0026). */
export const MODE_DE_SERIE = 'choix';

/**
 * Une série de notes tirées (ADR-0026) : sa réponse porte une vitesse. Elle compte dans la mémoire de
 * sa carte, pas parmi les choix d'un quiz.
 */
export function estUneSerie(evenement: Evenement): boolean {
  return vitesseDe(evenement) !== undefined;
}

const SUFFIXE_INVERSE = ':inverse';

const FORMAT_ID_EVENEMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const FORMAT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** `AAAA-MM-JJTHH:MM:SS.mmm±HH:MM`, le décalage en trois groupes : signe, heures, minutes. */
// Stryker disable next-line Regex: seul le retrait de `$` est équivalent, l'horodatage refait a la longueur du format. Celui de `^` est tué par « repondu_a_sans_decalage_refuse », les autres par « evenement_valide_accepte ».
const FORMAT_REPONDU_A = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}([+-])(\d{2}):(\d{2})$/;

const MINUTES_PAR_HEURE = 60;

function estUnite(valeur: string): boolean {
  const identifiant = valeur.endsWith(SUFFIXE_INVERSE)
    ? valeur.slice(0, -SUFFIXE_INVERSE.length)
    : valeur;
  return FORMAT_IDENTIFIANT.test(identifiant);
}

/**
 * Le texte a le format de `repondu_a` et désigne un instant qui existe. Un 30 février, une 24e
 * heure ou un décalage de 60 minutes passent le format. Le moteur JavaScript les accepte parfois
 * (le 30 février devient le 2 mars) mais ne les rend jamais tels quels : on refait l'horodatage de
 * l'instant lu, et il doit être identique au texte reçu. Cela refuse aussi `-00:00`, que
 * l'appareil n'écrit jamais.
 */
export function estHorodatage(texte: string): boolean {
  const lu = FORMAT_REPONDU_A.exec(texte);
  if (lu === null) return false;
  const instant = Date.parse(texte);
  if (Number.isNaN(instant)) return false;
  const [, signe, heures, minutes] = lu;
  const decalage =
    (signe === '-' ? -1 : 1) * (Number(heures) * MINUTES_PAR_HEURE + Number(minutes));
  return horodatage(instant, decalage) === texte;
}

const commun = {
  id: z.string().regex(FORMAT_ID_EVENEMENT),
  cours: z.string().regex(FORMAT_IDENTIFIANT),
  unite: z.string().refine(estUnite),
  repondu_a: z.string().refine(estHorodatage),
  appareil: z.string().regex(FORMAT_UUID),
  v: z.literal(VERSION_EVENEMENT),
};

const resultatReponse = z
  .strictObject({
    juste: z.boolean(),
    mode: z.enum(MODES_DE_REPONSE).optional(),
    niveau: z.enum(NIVEAUX_HAUTS).optional(),
    vitesse: z.int().min(0).max(VITESSE_MAXIMUM).optional(),
    faute: codeDeFaute.optional(),
  })
  // Une série est une réponse de mode `choix`, sans niveau (ADR-0026) : rien d'autre ne porte de vitesse.
  .refine(
    ({ mode, niveau, vitesse }) =>
      vitesse === undefined || (mode === MODE_DE_SERIE && niveau === undefined),
  )
  // Une faute prévue est celle d'une réponse fausse (ADR-0027).
  .refine(({ juste, faute }) => faute === undefined || !juste);

const resultatExamen = z
  .strictObject({
    points: z.int().min(0),
    questions: z.int().min(1),
    note: z
      .number()
      .min(1)
      .max(6)
      .refine((note) => Number.isInteger(note * 2)),
    minutes: z.int().min(1),
    chapitres: z.int().min(0),
    palier: z.string().regex(FORMAT_IDENTIFIANT).optional(),
  })
  .refine((resultat) => resultat.points <= resultat.questions);

/** Le plus long d'une pause, son premier et son dernier jour compris. */
export const JOURS_DE_PAUSE_MAX = 14;

const date = z.string().refine(estDateIso);

const resultatAbsence = z.strictObject({
  libre: z.int().min(1).max(7).nullable(),
  pause: z
    .strictObject({ du: date, au: date })
    .refine(({ du, au }) => {
      const jours = joursEntre(du, au) + 1;
      return jours >= 1 && jours <= JOURS_DE_PAUSE_MAX;
    })
    .nullable(),
});

const resultatAnnulation = z.strictObject({ reponse: z.string().regex(FORMAT_ID_EVENEMENT) });

const resultatCoche = z.strictObject({ atteint: z.boolean() });

/** Le plus long d'un décalage, en semaines, et le plus de décalages d'un programme (M26-D7). */
export const SEMAINES_DE_DECALAGE_MAX = 4;
export const DECALAGES_MAX = 12;

const resultatDecalage = z.strictObject({
  decalages: z
    .array(
      z.strictObject({
        depuis: date,
        semaines: z.int().min(1).max(SEMAINES_DE_DECALAGE_MAX),
      }),
    )
    .max(DECALAGES_MAX),
});

const resultatOuverture = z.strictObject({ depuis: date });

/** Les bornes du temps prévu par jour, en minutes (LG7-D9). */
export const MINUTES_PREVUES_MIN = 5;
export const MINUTES_PREVUES_MAX = 240;

const resultatTempsPrevu = z.strictObject({
  minutes: z.int().min(MINUTES_PREVUES_MIN).max(MINUTES_PREVUES_MAX).nullable(),
});

/**
 * Un événement, tel que le téléphone l'envoie : des objets stricts, sans aucun champ en plus.
 *
 * Un `z.union` et non un `z.discriminatedUnion`, pour Stryker : sous `discriminatedUnion`, des
 * mutants (le discriminant `'type'` vidé, une branche vidée) font planter zod au chargement du
 * module ; aucun test ne se charge alors, et Stryker les compte vivants alors qu'ils seraient tués.
 * `type` étant un littéral dans chaque branche, la validation est la même ; seule l'erreur d'un
 * événement refusé est plus bavarde (`invalid_union`).
 */
export const schemaEvenement: z.ZodType<EvenementDuJournal> = z.union([
  z.strictObject({ ...commun, type: z.literal('reponse'), resultat: resultatReponse }),
  z.strictObject({ ...commun, type: z.literal('examen'), resultat: resultatExamen }),
  z.strictObject({ ...commun, type: z.literal('absence'), resultat: resultatAbsence }),
  z.strictObject({ ...commun, type: z.literal('annulation'), resultat: resultatAnnulation }),
  z.strictObject({ ...commun, type: z.literal('objectif'), resultat: resultatCoche }),
  z.strictObject({ ...commun, type: z.literal('decalage'), resultat: resultatDecalage }),
  z.strictObject({ ...commun, type: z.literal('etape'), resultat: resultatOuverture }),
  z.strictObject({ ...commun, type: z.literal('rythme'), resultat: resultatTempsPrevu }),
]);

const OCTETS_ALEATOIRES = 10;
const INSTANT_MAX = 2 ** 48;

const sur2 = (octet: number): string => octet.toString(16).padStart(2, '0');

/**
 * Un UUIDv7 (RFC 9562) : les 48 premiers bits sont l'instant en millisecondes, donc les `id`
 * croissent avec le temps, et les 74 bits suivants sont aléatoires. `aleatoire` porte 10 octets
 * tirés par l'appelant (le domaine n'a pas d'accès au hasard) : 4 bits de l'octet 0 et 6 bits de
 * l'octet 2 cèdent la place à la version (7) et à la variante (10).
 */
export function creerIdEvenement(instantMs: number, aleatoire: Uint8Array): string {
  if (!Number.isSafeInteger(instantMs) || instantMs < 0 || instantMs >= INSTANT_MAX) {
    throw new RangeError("L'instant d'un identifiant d'événement tient sur 48 bits, sans signe.");
  }
  if (aleatoire.length !== OCTETS_ALEATOIRES) {
    throw new RangeError(
      `Un identifiant d'événement demande ${OCTETS_ALEATOIRES} octets aléatoires.`,
    );
  }
  const instant = instantMs.toString(16).padStart(12, '0');
  const queue = [
    0x70 | (aleatoire[0] & 0x0f),
    aleatoire[1],
    0x80 | (aleatoire[2] & 0x3f),
    ...aleatoire.subarray(3),
  ]
    .map(sur2)
    .join('');
  return [
    instant.slice(0, 8),
    instant.slice(8),
    queue.slice(0, 4),
    queue.slice(4, 8),
    queue.slice(8),
  ].join('-');
}

/** Ce que compare l'ordre du journal : l'instant d'un événement (`Date.parse`), puis son `id`. */
export interface PositionDansLeJournal {
  instant: number;
  id: string;
}

/**
 * L'ordre du journal : l'instant, puis l'`id` ; 0 si les deux sont égaux (un doublon, hors
 * contrat : `fusionnerEvenements` dédoublonne). Exporté pour être testé seul, pour Stryker : à
 * travers le tri, on ne voit pas ce qu'il rend quand le premier est le plus grand (sur une petite
 * liste, le tri de V8 ne lit que le signe négatif), et les mutants de cette branche resteraient
 * vivants.
 */
export function comparerPositions(a: PositionDansLeJournal, b: PositionDansLeJournal): number {
  return a.instant - b.instant || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Les événements dans l'ordre du journal (`comparerPositions`) : par instant (`Date.parse`, qui
 * tient compte du décalage), puis par `id`. Deux appareils qui ont les mêmes événements les rangent
 * de la même façon. Rend une nouvelle liste.
 */
export function trierEvenements<E extends EvenementDuJournal>(evenements: readonly E[]): E[] {
  return evenements
    .map((evenement) => ({
      evenement,
      instant: Date.parse(evenement.repondu_a),
      id: evenement.id,
    }))
    .sort(comparerPositions)
    .map(({ evenement }) => evenement);
}

/**
 * L'union de deux journaux, sans doublon et dans l'ordre du journal. Un `id` déjà vu est ignoré :
 * à `id` égal, l'événement de `a` fait foi (le premier reçu, comme le serveur). Le renvoi d'un
 * même événement est donc sans effet.
 */
export function fusionnerEvenements<E extends EvenementDuJournal>(
  a: readonly E[],
  b: readonly E[],
): E[] {
  const parId = new Map<string, E>();
  for (const evenement of [...a, ...b]) {
    if (!parId.has(evenement.id)) parId.set(evenement.id, evenement);
  }
  return trierEvenements([...parId.values()]);
}

/** Les tableaux que `rangerLeJournal`, `placerDansLeJournal` et `retirerDuJournal` ont fabriqués (M11-D1). */
const JOURNAUX_RANGES = new WeakSet<readonly Evenement[]>();

/**
 * Vrai si les événements sont déjà dans l'ordre du journal, chaque `id` une seule fois : le journal
 * lu sur l'appareil l'est, et n'a pas à être trié une seconde fois (H2-D2).
 */
function dansLOrdre(evenements: readonly Evenement[]): boolean {
  if (new Set(evenements.map(({ id }) => id)).size !== evenements.length) return false;
  let avant: PositionDansLeJournal | undefined;
  return evenements.every((evenement) => {
    const position = positionDe(evenement);
    // Stryker disable next-line EqualityOperator: deux `id` différents n'ont jamais la même position, `< 0` et `<= 0` disent la même chose
    const apres = avant === undefined || comparerPositions(avant, position) <= 0;
    avant = position;
    return apres;
  });
}

/**
 * Un journal rangé (M11) : sans doublon, dans l'ordre du journal (`comparerPositions`), reconnu par
 * un `WeakSet` du module. Seules ces fonctions en fabriquent ; `journalSansDoublon` le rend tel
 * quel, sans le trier de nouveau. Une copie (`[...journal]`, `slice`) n'est pas rangée. Il n'est
 * pas figé : le type `readonly` en interdit l'écriture (un tableau figé ralentit `filter`, `slice`
 * et `forEach` de V8).
 */
export function rangerLeJournal(evenements: readonly Evenement[]): readonly Evenement[] {
  if (JOURNAUX_RANGES.has(evenements)) return evenements;
  const journal = dansLOrdre(evenements) ? [...evenements] : fusionnerEvenements(evenements, []);
  JOURNAUX_RANGES.add(journal);
  return journal;
}

/** Vrai pour un tableau rendu par ces trois fonctions, et pour lui seul. */
export function estUnJournalRange(evenements: readonly Evenement[]): boolean {
  return JOURNAUX_RANGES.has(evenements);
}

/**
 * Le journal rangé `journal`, sans les événements de ces `id` : lui-même s'il n'y en a aucun à
 * retirer. Refuse un journal qui n'est pas rangé, comme `placerDansLeJournal`.
 */
export function retirerDuJournal(
  journal: readonly Evenement[],
  ids: ReadonlySet<string>,
): readonly Evenement[] {
  if (!estUnJournalRange(journal)) throw new RangeError("Le journal n'est pas rangé.");
  if (ids.size === 0) return journal;
  const reste = journal.filter(({ id }) => !ids.has(id));
  JOURNAUX_RANGES.add(reste);
  return reste;
}

const positionDe = (evenement: Evenement): PositionDansLeJournal => ({
  instant: Date.parse(evenement.repondu_a),
  id: evenement.id,
});

interface Placement extends PositionDansLeJournal {
  evenement: Evenement;
}

/**
 * Le journal rangé `journal`, augmenté de `nouveaux`, chacun à sa place. Refuse d'abord un journal
 * qui n'est pas rangé, même quand `nouveaux` est vide : `RangeError`, « Le journal n'est pas
 * rangé. ». Un événement dont la position (instant et `id`) est déjà dans le journal, ou déjà
 * placée, est ignoré. Les `id` de `nouveaux` sont absents de `journal` et distincts ; sinon le
 * résultat n'est plus sans doublon (`apresNouveaux` le garantit).
 *
 * O(n + k log n) pour `k` nouveaux dans un journal de `n` : chaque nouveau trouve sa place par
 * recherche dichotomique, et le résultat s'assemble en une seule passe.
 */
export function placerDansLeJournal(
  journal: readonly Evenement[],
  nouveaux: readonly Evenement[],
): readonly Evenement[] {
  if (!estUnJournalRange(journal)) throw new RangeError("Le journal n'est pas rangé.");
  if (nouveaux.length === 0) return journal;
  const tries: Placement[] = nouveaux
    .map((evenement) => ({ evenement, ...positionDe(evenement) }))
    .sort(comparerPositions);
  const aPlacer: { indice: number; evenement: Evenement }[] = [];
  let depuis = 0;
  for (const [rang, nouveau] of tries.entries()) {
    if (rang > 0 && comparerPositions(nouveau, tries[rang - 1]) === 0) continue;
    // Le premier indice, à partir de `depuis`, dont l'événement n'est pas avant `nouveau`.
    let bas = depuis;
    let haut = journal.length;
    let egal = false;
    while (bas < haut) {
      // Stryker disable next-line BitwiseOperator: équivalent, `>>` ne diffère de `>>>` qu'à partir de 2^31, et la somme de deux indices d'un journal n'y arrive jamais
      const milieu = (bas + haut) >>> 1;
      const ordre = comparerPositions(positionDe(journal[milieu]), nouveau);
      if (ordre === 0) egal = true;
      // Stryker disable next-line EqualityOperator: seul `<=` est équivalent : à égalité, `egal` fait sauter la pose, et les nouveaux qui suivent sont strictement après. `>=` est tué par `placer_dans_le_journal_met_chaque_evenement_a_sa_place`
      if (ordre < 0) bas = milieu + 1;
      else haut = milieu;
    }
    depuis = bas;
    if (egal) continue;
    aPlacer.push({ indice: bas, evenement: nouveau.evenement });
  }
  const resultat: Evenement[] = [];
  let lus = 0;
  for (const { indice, evenement } of aPlacer) {
    while (lus < indice) resultat.push(journal[lus++]);
    resultat.push(evenement);
  }
  while (lus < journal.length) resultat.push(journal[lus++]);
  JOURNAUX_RANGES.add(resultat);
  return resultat;
}
