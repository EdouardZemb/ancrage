/*
 * Les sons d'un cours de langue que l'appareil garde (LG3-D7) : la table des mots, leurs paquets, et les
 * sons des cartes du jour. Dans le magasin `etat`, sous `cleDUnSon(personne, cours, …)`, sans changer la
 * version de la base. Ils partent avec le cours, à la déconnexion et au changement de personne.
 */
import { type BaseLocale, cleDUnSon, clesDebutantPar } from './base-locale.js';

const TABLE = 'table';
const PAQUETS = 'paquet/';
const CARTES = 'carte/';

/** Ce que l'appareil garde des sons d'un cours, pour une personne. Tout y rejette comme la base. */
export interface SonsGardes {
  lireLaTable(): Promise<unknown>;
  /** Range la table, et oublie les paquets qu'elle ne nomme plus. */
  garderLaTable(table: unknown, paquets: readonly string[]): Promise<void>;
  lireUnPaquet(nom: string): Promise<Uint8Array | undefined>;
  garderUnPaquet(nom: string, sons: Uint8Array): Promise<void>;
  /** Le son gardé d'une carte, s'il dit encore `texte`. */
  lireUneCarte(nom: string, texte: string): Promise<Uint8Array | undefined>;
  garderUneCarte(nom: string, texte: string, son: Uint8Array): Promise<void>;
  /** Ne garde que les sons de ces cartes. */
  neGarderQueLesCartes(noms: ReadonlySet<string>): Promise<void>;
}

export function sonsGardes(
  base: () => Promise<BaseLocale>,
  personne: string,
  cours: string,
): SonsGardes {
  const cle = (nom: string) => cleDUnSon(personne, cours, nom);
  const lire = async (nom: string): Promise<unknown> =>
    (await (await base()).get('etat', cle(nom)))?.valeur;
  const garder = async (nom: string, valeur: unknown) => {
    await (await base()).put('etat', { cle: cle(nom), valeur });
  };
  const neGarderQue = async (genre: string, noms: ReadonlySet<string>) => {
    const tx = (await base()).transaction('etat', 'readwrite');
    const debut = cle(genre);
    const cles = await tx.store.getAllKeys(clesDebutantPar(debut));
    const enTrop = cles.filter((chacune) => !noms.has(chacune.slice(debut.length)));
    await Promise.all([...enTrop.map((chacune) => tx.store.delete(chacune)), tx.done]);
  };
  return {
    lireLaTable: () => lire(TABLE),
    async garderLaTable(table, paquets) {
      await garder(TABLE, table);
      await neGarderQue(PAQUETS, new Set(paquets));
    },
    async lireUnPaquet(nom) {
      const garde = await lire(PAQUETS + nom);
      return garde instanceof Uint8Array ? garde : undefined;
    },
    garderUnPaquet: (nom, sons) => garder(PAQUETS + nom, sons),
    async lireUneCarte(nom, texte) {
      const garde = (await lire(CARTES + nom)) as { texte?: unknown; son?: unknown } | undefined;
      return garde?.texte === texte && garde.son instanceof Uint8Array ? garde.son : undefined;
    },
    garderUneCarte: (nom, texte, son) => garder(CARTES + nom, { texte, son }),
    neGarderQueLesCartes: (noms) => neGarderQue(CARTES, noms),
  };
}
