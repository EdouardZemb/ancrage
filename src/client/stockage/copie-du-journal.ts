/*
 * La copie serrée du journal d'un cours (H2-D2), pour l'ouvrir vite après des mois de réponses : lire
 * le magasin `evenements` coûte une ligne par réponse, la copie n'en est qu'une. Le magasin reste seul à
 * faire foi (invariant 5) ; la copie n'est qu'un raccourci, que l'on peut effacer sans rien perdre.
 *
 * **Elle ne sert que si elle est juste.** Une lecture prend dans la copie les événements anciens, et au
 * magasin ceux dont l'`id` vient après sa borne : le dernier `id` de la personne, tous cours compris,
 * quand la copie a été faite. Ainsi un cours resté calme ne relit pas ce qui se répond ailleurs. La somme
 * des deux doit être le nombre d'événements du cours au magasin. Le magasin ne fait que grandir et un événement n'y change jamais :
 * si le nombre est le bon, rien ne manque. Sinon (une réponse plus ancienne, venue d'un autre appareil ;
 * un journal effacé, puis relu), tout se relit au magasin, et la copie se refait.
 *
 * Elle vit dans `etat`, dont la version précédente de l'application ignore la clé : celle-ci continue
 * d'écrire au magasin, et la copie se complète ou se refait ensuite.
 */
import type { EvenementDuJournal } from '../../domaine/journal/evenement.js';
import { type BaseLocale, cleDeLaCopie, clesDe } from './base-locale.js';

/** La forme de la copie : une autre forme prend un autre numéro, et l'ancienne ne se lit plus. */
const FORME = 1;

/** La copie se refait quand une lecture a pris plus de lignes que cela au magasin (H2-D3), de ce cours ou d'un autre. */
export const HORS_COPIE_MAX = 500;

/** Sans `requestIdleCallback` (Safari), le délai avant d'écrire la copie. */
const ATTENTE_MS = 3_000;

/** Ce qu'un événement partage avec d'autres : tout, sauf son `id` et son heure. */
type Reste = Omit<EvenementDuJournal, 'id' | 'repondu_a'>;

interface Contenu {
  /** Les restes différents, une fois chacun. */
  restes: Reste[];
  /** Un événement : son `id`, son heure, et le rang de son reste. Dans l'ordre des `id`. */
  lignes: [id: string, reponduA: string, reste: number][];
}

export interface CopieRangee {
  forme: number;
  /** Le dernier `id` de la personne au magasin, tous cours compris, quand le journal a été lu. */
  borne: string;
  /** Un `Contenu` en JSON : une seule chaîne se lit bien plus vite que ses milliers d'objets. */
  contenu: string;
}

/** Un journal entier, tel qu'une seule lecture l'a vu, et la borne de cet instant. */
export interface JournalLu {
  evenements: readonly EvenementDuJournal[];
  borne: string;
}

const parId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : 1);

function serrer({ evenements, borne }: JournalLu): CopieRangee {
  const rangs = new Map<string, number>();
  const lignes = [...evenements].sort(parId).map(({ id, repondu_a, ...reste }) => {
    const texte = JSON.stringify(reste);
    const rang = rangs.get(texte) ?? rangs.size;
    rangs.set(texte, rang);
    return [id, repondu_a, rang];
  });
  const restes = [...rangs.keys()].join(',');
  return {
    forme: FORME,
    borne,
    contenu: `{"restes":[${restes}],"lignes":${JSON.stringify(lignes)}}`,
  };
}

/** Les événements de la copie, dans l'ordre des `id`  ; rien si elle manque ou ne se lit pas. */
function desserrer(rangee: unknown): JournalLu | undefined {
  const copie = rangee as CopieRangee | undefined;
  if (copie?.forme !== FORME) return undefined;
  try {
    const { restes, lignes } = JSON.parse(copie.contenu) as Contenu;
    const evenements = lignes.map(
      ([id, repondu_a, reste]) => ({ ...restes[reste], id, repondu_a }) as EvenementDuJournal,
    );
    return { evenements, borne: copie.borne };
  } catch {
    return undefined;
  }
}

/** Tout le journal de `personne` dans `cours`, sans ordre promis, par la copie si elle est juste. */
export async function lireLeJournal(
  base: BaseLocale,
  personne: string,
  cours: string,
): Promise<EvenementDuJournal[]> {
  const tx = base.transaction(['evenements', 'etat'], 'readonly');
  const magasin = tx.objectStore('evenements');
  const index = magasin.index('par_cours');
  const [rangee, nombre] = await Promise.all([
    tx.objectStore('etat').get(cleDeLaCopie(personne, cours)),
    index.count([personne, cours]),
  ]);
  const copie = desserrer(rangee?.valeur);
  const lireTout = () => index.getAll([personne, cours]);
  const duCours = (rangees: Awaited<ReturnType<typeof lireTout>>) =>
    rangees.flatMap(({ cours: sien, evenement }) => (sien === cours ? [evenement] : []));
  let lues = 0;
  let evenements: EvenementDuJournal[] | undefined;
  if (copie !== undefined) {
    const apres = IDBKeyRange.bound([personne, copie.borne], clesDe(personne).upper, true);
    const rangees = await magasin.getAll(apres);
    lues = rangees.length;
    const ensemble = [...copie.evenements, ...duCours(rangees)];
    if (ensemble.length === nombre) evenements = ensemble;
  }
  if (evenements === undefined) {
    evenements = duCours(await lireTout());
    lues = nombre;
  }
  if (lues > HORS_COPIE_MAX) {
    const dernier = await magasin.openKeyCursor(clesDe(personne), 'prev');
    if (dernier) planifierLaCopie(base, personne, cours, { evenements, borne: dernier.key[1] });
  }
  await tx.done;
  return evenements;
}

/**
 * Range la copie de `lu`, le journal entier tel qu'il vient d'être lu. Rien ne s'écrit si le
 * journal a été effacé depuis (déconnexion, autre personne, droit retiré) : la copie ne lui survit pas.
 */
export async function ecrireLaCopie(
  base: BaseLocale,
  personne: string,
  cours: string,
  lu: JournalLu,
): Promise<void> {
  const copie = serrer(lu);
  const tx = base.transaction(['evenements', 'etat'], 'readwrite');
  const nombre = await tx.objectStore('evenements').index('par_cours').count([personne, cours]);
  if (nombre >= lu.evenements.length) {
    const etat = tx.objectStore('etat');
    // Avec la fin de la transaction : un stockage plein ne rejette qu'une fois.
    await Promise.all([etat.put({ cle: cleDeLaCopie(personne, cours), valeur: copie }), tx.done]);
  } else await tx.done;
}

/** Les copies qui attendent le repos de l'écran, par base : une seule à la fois par cours. */
const planifiees = new WeakMap<BaseLocale, Set<string>>();

function auRepos(geste: () => void): void {
  const { requestIdleCallback } = globalThis as {
    requestIdleCallback?: (geste: () => void) => unknown;
  };
  if (requestIdleCallback === undefined) setTimeout(geste, ATTENTE_MS);
  else requestIdleCallback(geste);
}

function planifierLaCopie(base: BaseLocale, personne: string, cours: string, lu: JournalLu): void {
  const cle = cleDeLaCopie(personne, cours);
  const attendues = planifiees.get(base) ?? new Set();
  planifiees.set(base, attendues);
  if (attendues.has(cle)) return;
  attendues.add(cle);
  auRepos(() => {
    ecrireLaCopie(base, personne, cours, lu)
      // La base est fermée, ou le stockage plein : on s'en passe, le journal reste entier.
      .catch(() => {})
      .finally(() => attendues.delete(cle));
  });
}
