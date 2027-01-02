/*
 * Ce qu'un cours de langue fait entendre hors d'une séance d'écoute (lot LG3) : les mots affichés, et le
 * côté d'une carte dans la langue apprise. Chaque son se cherche sur l'appareil, puis au serveur, et se
 * garde. Sans réseau et jamais chargé, il manque : rien ici ne rejette, et rien ne bloque un écran.
 */
import { createContext } from 'preact';
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { CoursPrepare } from '../../../domaine/cours/prepare.js';
import { formeDuMot, type TableDesMots } from '../../../domaine/ecoute/mots.js';
import { lireLesMots, lireUnPaquet } from '../../api.js';
import { sessionVerifiee } from '../../session-verifiee.js';
import { baseDeLaPage } from '../../stockage/base-de-la-page.js';
import { type SonsGardes, sonsGardes } from '../../stockage/sons-locaux.js';
import type { LireSon } from './charger.js';
import { jouer } from './lecteur.js';

/** Un mot de la table : son paquet, et la place de son son dans ce paquet. */
interface MotServi {
  ambigu: boolean;
  paquet: string;
  debut: number;
  fin: number;
}

/** Les mots du cours, et leurs paquets dans l'ordre servi. */
export interface MotsServis {
  table: ReadonlyMap<string, MotServi>;
  paquets: readonly string[];
}

/** La table servie, ou `undefined` si elle n'a pas la forme attendue (un serveur d'une autre version). */
export function lireLaTable(servie: unknown): MotsServis | undefined {
  const paquets = (servie as { paquets?: unknown } | null | undefined)?.paquets;
  if (!Array.isArray(paquets)) return undefined;
  const table = new Map<string, MotServi>();
  for (const { nom, mots } of paquets) {
    if (typeof nom !== 'string' || !Array.isArray(mots)) return undefined;
    let debut = 0;
    for (const [forme, octets, ambigu] of mots) {
      if (typeof forme !== 'string' || !Number.isInteger(octets)) return undefined;
      table.set(forme, { ambigu: ambigu === true, paquet: nom, debut, fin: debut + octets });
      debut += octets;
    }
  }
  return { table, paquets: paquets.map(({ nom }) => nom) };
}

/** Le côté d'une carte dans la langue apprise : sa question, ou sa réponse dans l'autre sens. */
export const coteAppris = (unite: UniteDeCarte): 'question' | 'reponse' =>
  unite.sens === 'direct' ? 'question' : 'reponse';

/** Ce que les écrans d'un cours de langue demandent ; absent d'un autre cours, et pendant un examen. */
export interface Oreille {
  table: TableDesMots;
  /** Dit un mot ; vrai s'il s'est entendu jusqu'au bout. */
  direLeMot(mot: string): Promise<boolean>;
  /** Le son du côté appris d'une unité. */
  sonDe(unite: UniteDeCarte): Promise<Uint8Array | undefined>;
  /** L'unité dont le côté appris est ce texte, pour une option d'un choix. */
  uniteDuTexte(texte: string): UniteDeCarte | undefined;
  /** Charge d'avance les sons de ces cartes, et oublie ceux des autres. */
  preparer(unites: readonly UniteDeCarte[]): void;
}

export const ContexteDeLOreille = createContext<Oreille | undefined>(undefined);
export const useOreille = (): Oreille | undefined => useContext(ContexteDeLOreille);

/** Le téléphone demande d'économiser les données : seul part ce qui est demandé. */
const econome = (): boolean =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

const sansRejeter = async <T>(promesse: Promise<T>): Promise<T | undefined> => {
  try {
    return await promesse;
  } catch {
    return undefined;
  }
};

/** Ce que l'oreille lit au serveur. */
export interface SourcesDesSons {
  mots(): Promise<unknown>;
  paquet(nom: string): Promise<Uint8Array | undefined>;
  son: LireSon;
}

/** Les gestes de l'oreille, sur ce que l'appareil garde et ce que le serveur rend. */
export function gestesDeLOreille(gardes: SonsGardes, serveur: SourcesDesSons) {
  const enMemoire = new Map<string, Promise<Uint8Array | undefined>>();
  /** L'appareil, puis le serveur ; un espace plein n'empêche pas d'entendre. */
  const chercher = (
    nom: string,
    surLAppareil: () => Promise<Uint8Array | undefined>,
    auServeur: () => Promise<Uint8Array | undefined>,
    garder: (sons: Uint8Array) => Promise<void>,
  ): Promise<Uint8Array | undefined> => {
    const connue = enMemoire.get(nom);
    if (connue !== undefined) return connue;
    const cherchee = (async () => {
      const gardee = await sansRejeter(surLAppareil());
      if (gardee !== undefined) return gardee;
      const lue = await sansRejeter(auServeur());
      if (lue === undefined) {
        // Peut-être le réseau : la prochaine demande réessaiera.
        enMemoire.delete(nom);
        return undefined;
      }
      await sansRejeter(garder(lue));
      return lue;
    })();
    enMemoire.set(nom, cherchee);
    return cherchee;
  };
  const paquet = (nom: string) =>
    chercher(
      `paquet/${nom}`,
      () => gardes.lireUnPaquet(nom),
      () => serveur.paquet(nom),
      (sons) => gardes.garderUnPaquet(nom, sons),
    );
  const sonDe = (unite: UniteDeCarte) => {
    const cote = coteAppris(unite);
    const nom = unite.carte;
    const texte = unite[cote];
    return chercher(
      `carte/${nom}/${texte}`,
      () => gardes.lireUneCarte(nom, texte),
      () => serveur.son(unite.id, cote),
      (son) => gardes.garderUneCarte(nom, texte, son),
    );
  };
  return {
    paquet,
    sonDe,
    /** La table gardée, puis celle du serveur si elle a changé ; `surTable` reçoit l'une et l'autre. */
    async chargerLaTable(surTable: (mots: MotsServis) => void): Promise<MotsServis | undefined> {
      const gardee = await sansRejeter(gardes.lireLaTable());
      const connue = lireLaTable(gardee);
      if (connue !== undefined) surTable(connue);
      const servie = await sansRejeter(serveur.mots());
      const neuve = lireLaTable(servie);
      if (neuve === undefined || JSON.stringify(servie) === JSON.stringify(gardee)) return connue;
      surTable(neuve);
      await sansRejeter(gardes.garderLaTable(servie, neuve.paquets));
      return neuve;
    },
    /** Un son après l'autre, sans gêner ce que la personne demande ; `encore` dit si on continue. */
    async chargerDAvance(unites: readonly UniteDeCarte[], encore: () => boolean): Promise<void> {
      await sansRejeter(gardes.neGarderQueLesCartes(new Set(unites.map(({ carte }) => carte))));
      for (const unite of unites) {
        if (!encore()) return;
        await sonDe(unite);
      }
    },
  };
}

/** L'oreille d'un cours ouvert ; `undefined` tant que sa table n'est pas lue, ou s'il n'en a pas. */
export function useOreilleDuCours(
  personne: string,
  cours: CoursPrepare,
  lireSon: LireSon,
): Oreille | undefined {
  const { id, langueApprise } = cours.cours;
  const [mots, setMots] = useState<MotsServis>();
  const gestes = useMemo(
    () =>
      langueApprise === undefined
        ? undefined
        : gestesDeLOreille(sonsGardes(baseDeLaPage, personne, id), {
            mots: () => sessionVerifiee().then(() => lireLesMots(id, personne)),
            paquet: (nom) => sessionVerifiee().then(() => lireUnPaquet(id, nom, personne)),
            son: lireSon,
          }),
    // Un contenu neuf peut avoir d'autres mots : la table se relit.
    [personne, id, langueApprise, cours, lireSon],
  );
  useEffect(() => {
    if (gestes === undefined) return setMots(undefined);
    let monte = true;
    void (async () => {
      const lus = await gestes.chargerLaTable((table) => {
        if (monte) setMots(table);
      });
      for (const nom of lus?.paquets ?? []) {
        if (!monte || econome()) return;
        await gestes.paquet(nom);
      }
    })();
    return () => {
      monte = false;
    };
  }, [gestes]);
  return useMemo(() => {
    if (gestes === undefined || mots === undefined) return undefined;
    const parTexte = new Map(
      cours.unites.filter(({ sens }) => sens === 'direct').map((unite) => [unite.question, unite]),
    );
    let preparation = 0;
    return {
      table: mots.table,
      async direLeMot(mot) {
        const servi = mots.table.get(formeDuMot(mot));
        if (servi === undefined) return false;
        // Le lecteur tient l'attente : un autre son, ou l'écran quitté pendant le chargement, l'annule.
        return jouer(gestes.paquet(servi.paquet).then((s) => s?.subarray(servi.debut, servi.fin)));
      },
      sonDe: gestes.sonDe,
      uniteDuTexte: (texte) => parTexte.get(texte),
      preparer(unites) {
        preparation += 1;
        const mienne = preparation;
        if (!econome()) void gestes.chargerDAvance(unites, () => mienne === preparation);
      },
    };
  }, [gestes, mots, cours]);
}

/** Au plus ce qu'une séance pose : au-delà, les sons viennent avec leur carte. */
const CARTES_D_AVANCE = 60;

/** Charge d'avance les sons d'une file de cartes ; elle se vide sans rien relancer. */
export function usePreparation(unites: readonly UniteDeCarte[]): void {
  const oreille = useOreille();
  const pretes = useRef<{ oreille: Oreille; cartes: ReadonlySet<string> } | undefined>(undefined);
  useEffect(() => {
    if (oreille === undefined || unites.length === 0) return;
    const debut = unites.slice(0, CARTES_D_AVANCE);
    const connues = pretes.current?.oreille === oreille ? pretes.current.cartes : undefined;
    if (connues !== undefined && debut.every(({ carte }) => connues.has(carte))) return;
    pretes.current = { oreille, cartes: new Set(debut.map(({ carte }) => carte)) };
    oreille.preparer(debut);
  });
}

/**
 * Les sons des options d'un choix, dans leur ordre, si toutes en ont un. Une seule qui manque, et aucune n'en
 * a : la bonne réponse serait sinon, parfois, la seule à avoir un haut-parleur (LG3-D10).
 */
export function useSonsDesOptions(options: readonly string[]): readonly Uint8Array[] | undefined {
  const oreille = useOreille();
  const cle = JSON.stringify(options);
  const [lus, setLus] = useState<{ cle: string; sons: readonly Uint8Array[] }>();
  useEffect(() => {
    const unites = (JSON.parse(cle) as string[]).map((texte) => oreille?.uniteDuTexte(texte));
    if (oreille === undefined || !unites.every((unite) => unite !== undefined)) return;
    let monte = true;
    void Promise.all(unites.map((unite) => oreille.sonDe(unite))).then((sons) => {
      if (monte && sons.every((son) => son !== undefined)) setLus({ cle, sons });
    });
    return () => {
      monte = false;
    };
  }, [oreille, cle]);
  return oreille !== undefined && lus?.cle === cle ? lus.sons : undefined;
}

/** Le son du côté appris d'une unité, chargé dès qu'elle est à l'écran ; `undefined` s'il manque. */
export function useSonDe(unite: UniteDeCarte | undefined): Uint8Array | undefined {
  const oreille = useOreille();
  const [lu, setLu] = useState<{ unite: UniteDeCarte; son: Uint8Array | undefined }>();
  useEffect(() => {
    if (oreille === undefined || unite === undefined) return;
    let monte = true;
    void oreille.sonDe(unite).then((son) => {
      if (monte) setLu({ unite, son });
    });
    return () => {
      monte = false;
    };
  }, [oreille, unite]);
  return oreille !== undefined && lu?.unite === unite ? lu?.son : undefined;
}
