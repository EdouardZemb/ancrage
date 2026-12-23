// La porte des survivants (lot G1, ancrage#113) : lit le rapport JSON de Stryker et refuse tout
// mutant que rien ne tue et qu'aucune raison écrite n'accompagne.
//
//   node scripts/survivants.ts [reports/mutation/mutation.json]
//
// Un survivant se tue par un test, ou s'annote sur sa ligne, avec sa raison :
//   // Stryker disable next-line <mutateur>: <raison>
// La raison se juge contre la promesse écrite (un commentaire, une décision, un coût), jamais contre
// le seul résultat. La porte vérifie qu'elle existe ; la revue juge si elle est vraie.
//
// Code 0 : rien à redire. Code 1 : un refus par ligne, ou un rapport qui ne se lit pas.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const RAPPORT = 'reports/mutation/mutation.json';

/** Les états d'un mutant qui n'a pas survécu, ou que Stryker n'a pas pu éprouver. */
const ETATS_ADMIS: readonly unknown[] = ['Killed', 'Timeout', 'CompileError', 'RuntimeError'];

/** Une annotation de Stryker, telle qu'il la lit : la portée, les mutateurs, puis la raison. */
const ANNOTATION = /(?:\/\/|\/\*)\s?Stryker disable(?: (next-line))? ([a-zA-Z, ]+)(?::(.+)?)?/g;

interface Annotation {
  ligne: number;
  /** Elle ne vaut que pour la ligne qui suit (`next-line`). */
  uneLigne: boolean;
  /** En minuscules, comme Stryker les compare. */
  mutateurs: string[];
  raison: string;
}

interface Mutant {
  status?: unknown;
  statusReason?: unknown;
  mutatorName: string;
  location: { start: { line: number } };
}

interface Fichier {
  source: string;
  mutants: Mutant[];
}

export interface Lecture {
  mutants: number;
  annotes: number;
  /** Une ligne par refus, au format des annotations de GitHub. */
  refus: string[];
}

const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> =>
  typeof valeur === 'object' && valeur !== null;

function refuser(fichier: string, ligne: number, message: string): string {
  return `::error file=${fichier.replaceAll('\\', '/')},line=${ligne}::${message}`;
}

function annotationsDe(source: string): Annotation[] {
  return [...source.matchAll(ANNOTATION)].map(([, portee, mutateurs, raison = ''], rang, tout) => ({
    ligne: source.slice(0, tout[rang].index).split('\n').length,
    uneLigne: portee !== undefined,
    mutateurs: mutateurs.split(',').map((nom) => nom.trim().toLowerCase()),
    raison: raison.replace(/\*\/.*$/, '').trim(),
  }));
}

/** Ce qui fait qu'une annotation tait plus que sa ligne et ses mutateurs, ou `undefined`. */
function defautDeLAnnotation({ uneLigne, mutateurs }: Annotation): string | undefined {
  if (!uneLigne) return "l'annotation vaut pour la suite du fichier : écrire « next-line ».";
  if (mutateurs.includes('all')) {
    return "l'annotation tait tous les mutateurs : nommer ceux qu'elle vise.";
  }
  return undefined;
}

/** Ce qui manque à un mutant, ou `undefined` s'il passe. */
function defautDuMutant(mutant: Mutant, annotations: Annotation[]): string | undefined {
  const { status, statusReason, mutatorName, location } = mutant;
  if (status === 'Survived' || status === 'NoCoverage') {
    const etat = status === 'Survived' ? 'survit' : "n'est atteint par aucun test";
    return `un mutant ${mutatorName} ${etat} : le tuer par un test, ou l'annoter sur sa ligne avec sa raison.`;
  }
  if (status === 'Ignored') {
    // La raison du rapport doit venir d'une annotation de la source : Stryker en écrit aussi pour une
    // annotation qui n'en a pas, et pour un mutant que sa configuration tait.
    const ecrite = annotations.some(
      ({ ligne, mutateurs, raison }) =>
        raison !== '' &&
        raison === statusReason &&
        ligne <= location.start.line &&
        mutateurs.includes(mutatorName.toLowerCase()),
    );
    if (ecrite) return undefined;
    return `un mutant ${mutatorName} est tu sans raison écrite : « // Stryker disable next-line ${mutatorName}: <raison> ».`;
  }
  if (ETATS_ADMIS.includes(status)) return undefined;
  return `un mutant ${mutatorName} a un état inattendu : ${String(status)}.`;
}

/** Lit un rapport de Stryker. Lève si ce n'en est pas un, ou s'il ne porte aucun mutant. */
export function lireLeRapport(texte: string): Lecture {
  const rapport: unknown = JSON.parse(texte);
  if (!estUnObjet(rapport) || !estUnObjet(rapport.files)) throw new Error('pas de clé « files ».');
  const lecture: Lecture = { mutants: 0, annotes: 0, refus: [] };
  for (const [nom, fichier] of Object.entries(rapport.files)) {
    if (
      !estUnObjet(fichier) ||
      typeof fichier.source !== 'string' ||
      !Array.isArray(fichier.mutants)
    ) {
      throw new Error(`« ${nom} » n'a pas de source ou de mutants.`);
    }
    const { source, mutants } = fichier as unknown as Fichier;
    const annotations = annotationsDe(source);
    for (const annotation of annotations) {
      const defaut = defautDeLAnnotation(annotation);
      if (defaut !== undefined) lecture.refus.push(refuser(nom, annotation.ligne, defaut));
    }
    for (const mutant of mutants) {
      lecture.mutants++;
      if (mutant.status === 'Ignored') lecture.annotes++;
      const defaut = defautDuMutant(mutant, annotations);
      if (defaut !== undefined)
        lecture.refus.push(refuser(nom, mutant.location.start.line, defaut));
    }
  }
  if (lecture.mutants === 0) throw new Error('aucun mutant.');
  return lecture;
}

function principal(chemin: string): number {
  let lecture: Lecture;
  try {
    lecture = lireLeRapport(readFileSync(chemin, 'utf8'));
  } catch (e) {
    console.log(`::error::Rapport de mutation illisible (${chemin}) : ${(e as Error).message}`);
    return 1;
  }
  const { mutants, annotes, refus } = lecture;
  for (const ligne of refus) console.log(ligne);
  console.log(`survivants : ${mutants} mutants, ${annotes} annoté(s), ${refus.length} refus.`);
  return refus.length === 0 ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = principal(process.argv[2] ?? RAPPORT);
}
