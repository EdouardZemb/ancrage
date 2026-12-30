/*
 * La copie serrée du journal d'un cours (H2-D2), pour l'ouvrir vite après des mois de réponses : lire
 * le magasin `evenements` coûte une ligne par réponse, la copie n'en est qu'une. Le magasin reste seul à
 * faire foi (invariant 5) ; la copie n'est qu'un raccourci, que l'on peut effacer sans rien perdre.
 *
 * **Elle ne sert que si elle est juste.** Une lecture prend dans la copie les événements anciens, et au
 * magasin ceux dont l'`id` vient après le dernier de la copie. Leur somme doit être le nombre
 * d'événements du cours au magasin. Le magasin ne fait que grandir et un événement n'y change jamais :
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

/** La copie se refait quand plus de ce nombre d'événements n'y sont pas (H2-D3) : tous les deux ou trois jours. */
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
  /** Un `Contenu` en JSON : une seule chaîne se lit bien plus vite que ses milliers d'objets. */
  contenu: string;
}

const parId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : 1);

function serrer(evenements: readonly EvenementDuJournal[]): CopieRangee {
  const rangs = new Map<string, number>();
  const lignes = [...evenements].sort(parId).map(({ id, repondu_a, ...reste }) => {
    const texte = JSON.stringify(reste);
    const rang = rangs.get(texte) ?? rangs.size;
    rangs.set(texte, rang);
    return [id, repondu_a, rang];
  });
  const restes = [...rangs.keys()].join(',');
  return { forme: FORME, contenu: `{"restes":[${restes}],"lignes":${JSON.stringify(lignes)}}` };
}

/** Les événements de la copie, dans l'ordre des `id` ; aucun si elle manque ou ne se lit pas. */
function desserrer(rangee: unknown): EvenementDuJournal[] {
  const copie = rangee as CopieRangee | undefined;
  if (copie?.forme !== FORME) return [];
  try {
    const { restes, lignes } = JSON.parse(copie.contenu) as Contenu;
    return lignes.map(
      ([id, repondu_a, reste]) => ({ ...restes[reste], id, repondu_a }) as EvenementDuJournal,
    );
  } catch {
    return [];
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
  const copies = desserrer(rangee?.valeur);
  const dernier = copies.at(-1)?.id;
  const rangees =
    dernier === undefined
      ? await index.getAll([personne, cours])
      : await magasin.getAll(IDBKeyRange.bound([personne, dernier], clesDe(personne).upper, true));
  const apres = rangees.flatMap(({ cours: sien, evenement }) =>
    sien === cours ? [evenement] : [],
  );
  const juste = copies.length + apres.length === nombre;
  const evenements = juste
    ? [...copies, ...apres]
    : (await index.getAll([personne, cours])).map(({ evenement }) => evenement);
  await tx.done;
  if ((juste ? apres.length : nombre) > HORS_COPIE_MAX) {
    planifierLaCopie(base, personne, cours, evenements);
  }
  return evenements;
}

/**
 * Range la copie de `evenements`, le journal entier tel qu'il vient d'être lu. Rien ne s'écrit si le
 * journal a été effacé depuis (déconnexion, autre personne, droit retiré) : la copie ne lui survit pas.
 */
export async function ecrireLaCopie(
  base: BaseLocale,
  personne: string,
  cours: string,
  evenements: readonly EvenementDuJournal[],
): Promise<void> {
  const copie = serrer(evenements);
  const tx = base.transaction(['evenements', 'etat'], 'readwrite');
  const nombre = await tx.objectStore('evenements').index('par_cours').count([personne, cours]);
  if (nombre >= evenements.length) {
    await tx.objectStore('etat').put({ cle: cleDeLaCopie(personne, cours), valeur: copie });
  }
  await tx.done;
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

function planifierLaCopie(
  base: BaseLocale,
  personne: string,
  cours: string,
  evenements: readonly EvenementDuJournal[],
): void {
  const cle = cleDeLaCopie(personne, cours);
  const attendues = planifiees.get(base) ?? new Set();
  planifiees.set(base, attendues);
  if (attendues.has(cle)) return;
  attendues.add(cle);
  auRepos(() => {
    ecrireLaCopie(base, personne, cours, evenements)
      // La base est fermée, ou le stockage plein : on s'en passe, le journal reste entier.
      .catch(() => {})
      .finally(() => attendues.delete(cle));
  });
}
