/*
 * La progression d'une personne dans un cours, côté écran : le journal local, l'état qui en dérive,
 * l'enregistrement des réponses et la synchronisation (ADR-0004, invariant 5).
 *
 * Au montage, le journal est lu dans IndexedDB (affichage immédiat), puis une synchronisation part,
 * une fois la session vérifiée (H1-D3, `session-verifiee.ts`).
 * Une réponse entre au journal local et dans la file d'envoi (`ajouterEvenements`) ; elle part à la
 * synchronisation suivante (décision 15, `declencheurs.ts`) : 3 s après la dernière réponse (ou
 * aussitôt si l'écran est quitté avant), en fin de séance (`finDeSeance`), au retour du réseau, au
 * passage en arrière-plan et au retour au premier plan (H3-D1). Si le réseau manque, le service worker est chargé de l'envoi
 * (`demanderSyncArrierePlan`).
 *
 * L'état en mémoire est une copie tenue (`EtatTenu`, M11) : le journal rangé, et l'état et les fautes
 * de chaque unité, dérivés de lui. Elle est refaite en entier par `charger` (le lancement : le journal
 * lu s'ajoute à ce qui est déjà là, la copie d'avant d'abord) et au changement de cours, de personne
 * ou de réglages. Ce qui arrive ensuite (réponse, examen, lecture après une synchronisation) passe par
 * `ajouter` : il s'ajoute par `apresNouveaux`, sans doublon d'`id`, et seules les unités qui reçoivent
 * une réponse nouvelle sont rejouées. Une lecture lente ne peut donc pas effacer une réponse donnée
 * entre-temps.
 *
 * Les réglages, absences annoncées (M24), objectifs cochés et programme décalé (M26), sont tenus à part
 * des réponses : rien de l'état d'une unité n'en dépend. Les absences donnent les jours libres, et une coche ne les
 * recalcule pas.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { idsDeTache } from '../../domaine/contenu/feuille.js';
import type { CoursPrepare, ModuleServiDe } from '../../domaine/cours/prepare.js';
import { modeDuPremierPassage } from '../../domaine/feuilles/premier-passage.js';
import { joursLibres, reglageDu } from '../../domaine/journal/absences.js';
import {
  type Absence,
  type Annulation,
  type Coche,
  creerIdEvenement,
  type Decalage,
  type DecalageDuProgramme,
  type Evenement,
  type EvenementDuJournal,
  fusionnerEvenements,
  MODE_ANTICIPEE,
  type ModeDeReponse,
  type ReglageDAbsence,
  type ResultatExamen,
  VERSION_EVENEMENT,
} from '../../domaine/journal/evenement.js';
import { horodatage, jourDe } from '../../domaine/journal/temps.js';
import { VITESSE_MAXIMUM } from '../../domaine/musique/tirage.js';
import type { NiveauHaut } from '../../domaine/niveaux.js';
import {
  apresNouveaux,
  type EtatTenu,
  etatTenu,
  pourLeRejeu,
} from '../../domaine/progression/etat-tenu.js';
import { decalagesDuJournal } from '../../domaine/seances/decalage.js';
import { posablesDuCours } from '../../domaine/seances/heute.js';
import { objectifsAtteints } from '../../domaine/seances/paliers.js';
import { identifiantAppareil } from '../appareil.js';
import {
  demanderSyncArrierePlan,
  installerDeclencheurs,
  planifierApresReponse,
  retirerSynchroProgrammee,
} from '../declencheurs.js';
import { surRetourUnAutreJour } from '../retour-du-jour.js';
import { sessionVerifiee } from '../session-verifiee.js';
import { baseDeLaPage } from '../stockage/base-de-la-page.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import {
  ajouterEvenements,
  fileDuCours,
  finDuJournal,
  journalDuCours,
  positionDuCours,
} from '../stockage/journal-local.js';
import {
  effacerLesSaisies,
  fichesAvecSaisies,
  type Jugee,
  jugerEtRanger,
} from '../stockage/saisies-locales.js';
import { type EtatSynchro, synchroniserCours } from '../synchro.js';
import type { ContexteCours } from './contexte-cours.js';
import { rejeuDuCours } from './ordonnanceur-du-cours.js';
import { etatsEtales } from './points-du-cours.js';
import { rebellesDuCours } from './rebelles-du-cours.js';

export type Progression = Pick<
  ContexteCours,
  | 'evenements'
  | 'etats'
  | 'aujourdhui'
  | 'fautes'
  | 'rebelles'
  | 'ecartes'
  | 'enregistrer'
  | 'annuler'
  | 'enregistrerExamen'
  | 'rendreLaFiche'
  | 'finDeSeance'
  | 'joursLibres'
  | 'absence'
  | 'changerAbsence'
  | 'objectifsAtteints'
  | 'cocherObjectif'
  | 'decalages'
  | 'decalerLeProgramme'
> & {
  /**
   * Le journal local est lu (ou illisible) : `evenements` et `etats` sont ceux de l'appareil. Un
   * onglet qui construit une série d'après le journal attend ce moment, sans attendre le réseau.
   */
  charge: boolean;
  /** L'appareil n'a jamais reçu l'historique du cours, et l'attend encore un instant (H3-D7). */
  historiqueAttendu: boolean;
  /**
   * Le dernier rangement d'une réponse a échoué (stockage de l'appareil refusé) : la réponse n'est
   * pas au journal. L'écran le dit ; le prochain rangement réussi efface l'erreur.
   */
  erreurEnregistrement: boolean;
  /** L'état de la dernière synchronisation terminée (`en_attente` avant la première). */
  synchro: EtatSynchro;
  /** Le nombre de réponses de ce cours qui attendent dans la file d'envoi. */
  enAttente: number;
  /** Une synchronisation est en cours. */
  enCours: boolean;
  /**
   * La base de l'appareil ne s'ouvre pas (fenêtre privée, stockage refusé) : rien n'est gardé ici,
   * et l'écran ne doit pas dire le contraire.
   */
  stockageIndisponible: boolean;
  /**
   * Compte les passages du jugement des fiches remplies avant leur correction (F4-E5) : à chaque
   * passage fini, les saisies de l'appareil ont pu changer, et l'écran les relit.
   */
  jugementsDesFiches: number;
};

/** Les octets aléatoires d'un identifiant d'événement (`creerIdEvenement`). */
const OCTETS_ALEATOIRES = 10;

type Corps =
  | {
      type: 'reponse';
      unite: string;
      resultat: { juste: boolean; mode: ModeDeReponse; niveau?: NiveauHaut };
    }
  | { type: 'examen'; unite: string; resultat: ResultatExamen };

/** L'horodatage de `instant` à l'heure locale de l'appareil, avec son décalage. */
export function horodatageLocal(instant: number): string {
  return horodatage(instant, -new Date(instant).getTimezoneOffset());
}

/** Ce que tout événement de cet appareil porte, quel que soit son type. */
function evenementDeBase(cours: string, reponduA: string, instant: number) {
  return {
    id: creerIdEvenement(instant, crypto.getRandomValues(new Uint8Array(OCTETS_ALEATOIRES))),
    cours,
    repondu_a: reponduA,
    appareil: identifiantAppareil(),
    v: VERSION_EVENEMENT,
  } as const;
}

/**
 * Un événement de cet appareil, daté de `reponduA` (F4-E4) : l'`id` est tiré à `instant`, l'heure de
 * sa fabrication. Une réponse donnée tout de suite est datée de cet instant ; une réponse jugée
 * d'une fiche remplie avant sa correction, de l'heure de sa saisie.
 */
export function fabriquerEvenement(
  cours: string,
  corps: Corps,
  reponduA: string,
  instant: number = Date.now(),
): Evenement {
  return { ...evenementDeBase(cours, reponduA, instant), ...corps };
}

/** L'annonce d'un jour libre ou d'une pause (ADR-0018), le réglage entier, posé à `instant`. */
function absenceA(cours: string, instant: number, resultat: ReglageDAbsence): Absence {
  return {
    ...evenementDeBase(cours, horodatageLocal(instant), instant),
    unite: cours,
    type: 'absence',
    resultat,
  };
}

/** L'annulation de `reponse` (ADR-0021), faite à `instant`. */
function annulationDe(reponse: Evenement, instant: number): Annulation {
  return {
    ...evenementDeBase(reponse.cours, horodatageLocal(instant), instant),
    unite: reponse.unite,
    type: 'annulation',
    resultat: { reponse: reponse.id },
  };
}

/** Un objectif coché ou décoché (ADR-0022) à `instant`. */
function cocheA(cours: string, instant: number, unite: string, atteint: boolean): Coche {
  return {
    ...evenementDeBase(cours, horodatageLocal(instant), instant),
    unite,
    type: 'objectif',
    resultat: { atteint },
  };
}

/** Le programme décalé (ADR-0022), la liste entière, posée à `instant`. */
function decalageA(
  cours: string,
  instant: number,
  decalages: readonly Decalage[],
): DecalageDuProgramme {
  return {
    ...evenementDeBase(cours, horodatageLocal(instant), instant),
    unite: cours,
    type: 'decalage',
    resultat: { decalages: [...decalages] },
  };
}

/** Un événement de cet appareil, daté à l'heure locale de `instant` (décision 9). */
function evenementA(cours: string, instant: number, corps: Corps): Evenement {
  return fabriquerEvenement(cours, corps, horodatageLocal(instant), instant);
}

/** La réponse `anticipee` d'un élément jugé, à l'heure de sa saisie (F4-E4). */
function reponseAnticipee(cours: string, { unite, juste, reponduA }: Jugee): Evenement {
  return fabriquerEvenement(
    cours,
    { type: 'reponse', unite, resultat: { juste, mode: MODE_ANTICIPEE } },
    reponduA,
  );
}

/**
 * Juge les fiches corrigées du cours rendues avant leur correction, et fait le ménage des autres (F4-E5,
 * F4-E6) : celles d'une fiche qui n'est plus au cours, ni à venir ni corrigée, sont effacées, si
 * `menage` le permet. Rend les réponses rangées. Une fiche dont le jugement échoue garde ses
 * saisies : il se refera.
 */
async function jugerLesFiches(
  base: BaseLocale,
  personne: string,
  cours: CoursPrepare,
  menage: boolean,
): Promise<Evenement[]> {
  const id = cours.cours.id;
  const corrigees = new Map(cours.feuilles.map((feuille) => [feuille.id, feuille]));
  const aVenir = new Set(cours.fichesAVenir.map((fiche) => fiche.id));
  const rangees: Evenement[] = [];
  for (const fiche of await fichesAvecSaisies(base, personne, id)) {
    const feuille = corrigees.get(fiche);
    try {
      if (feuille !== undefined) {
        rangees.push(
          ...(await jugerEtRanger(base, personne, id, feuille, (j) => reponseAnticipee(id, j))),
        );
      } else if (menage && !aVenir.has(fiche)) {
        await effacerLesSaisies(base, personne, id, fiche);
      }
    } catch (erreur) {
      // Les saisies restent : le prochain passage s'en chargera.
      console.error(
        'ancrage : le jugement d’une fiche remplie avant sa correction a échoué',
        erreur,
      );
    }
  }
  return rangees;
}

/** Ce que la personne a réglé, au journal sans être une progression : une absence, une coche, un décalage. */
type Reglage = Absence | Coche | DecalageDuProgramme;

const estUnReglage = (evenement: EvenementDuJournal): evenement is Reglage =>
  evenement.type === 'absence' || evenement.type === 'objectif' || evenement.type === 'decalage';

/** `avant` et les réglages de `lus`, sans doublon, dans l'ordre ; `avant` lui-même si rien n'est neuf. */
function avecLesReglages(
  avant: readonly Reglage[],
  lus: readonly EvenementDuJournal[],
): readonly Reglage[] {
  const lues = lus.filter(estUnReglage);
  const toutes = fusionnerEvenements(avant, lues);
  return toutes.length === avant.length ? avant : toutes;
}

/**
 * Les réglages d'un type, dans l'ordre du journal : la même liste tant que les siens n'ont pas changé.
 * Une coche ne refait donc pas les jours libres, dont « Heute » tire sa séance.
 */
function useReglagesDuType<T extends Reglage['type']>(
  reglages: readonly Reglage[],
  type: T,
): readonly Extract<Reglage, { type: T }>[] {
  const garde = useRef<readonly Extract<Reglage, { type: T }>[]>([]);
  return useMemo(() => {
    const siens = reglages.filter(
      (reglage): reglage is Extract<Reglage, { type: T }> => reglage.type === type,
    );
    const { current: avant } = garde;
    const memes = siens.length === avant.length && siens.every((celui, i) => celui === avant[i]);
    if (!memes) garde.current = siens;
    return garde.current;
  }, [reglages, type]);
}

/** Le jour local de l'appareil, maintenant. */
export function aujourdhuiLocal(): string {
  const maintenant = Date.now();
  return jourDe(horodatageLocal(maintenant));
}

/**
 * La synchronisation d'un écran parti : rien à afficher, seul l'envoi compte. Si le réseau manque,
 * le service worker enverra la file à son retour, même page fermée (`demanderSyncArrierePlan`).
 */
function synchroniserSansEcran(personne: string, cours: string): void {
  void sessionVerifiee()
    .then(baseDeLaPage)
    .then((base) => synchroniserCours(base, personne, cours))
    .then(({ etat }) => {
      if (etat === 'hors_ligne') void demanderSyncArrierePlan();
    })
    .catch(() => {
      // La file reste : un déclencheur suivant la reprendra.
    });
}

/** Au-delà, un appareil neuf montre la journée sans l'historique : la personne peut réviser. */
export const ATTENTE_DE_L_HISTORIQUE_MS = 5_000;

/**
 * Un recalcul de la copie tenue, hors des `try` du stockage : une exception du domaine (le `RangeError`
 * d'un journal non rangé, une exception de `ts-fsrs`) se signale, sans passer pour une panne du
 * stockage, et ne rejette rien : `false`. La copie reste celle d'avant ; la suivante, ou le lancement suivant,
 * la rattrape.
 */
function recalculer(recalcul: () => void): boolean {
  try {
    recalcul();
    return true;
  } catch (erreur) {
    console.error('ancrage : le recalcul de la progression a échoué', erreur);
    return false;
  }
}

/**
 * La progression de `personne` dans `cours`. `duReseau` dit que le cours vient d'être lu au
 * serveur : seule une telle copie fait le ménage des saisies, car la copie de l'appareil peut être
 * plus ancienne que celle où leur fiche était à venir.
 */
export function useProgression(
  personne: string,
  cours: CoursPrepare,
  duReseau = true,
): Progression {
  const id = cours.cours.id;
  // `cours` (le cours préparé) est stable tant que le cours servi l'est : le rejeu et les posables ne
  // se refont pas à chaque affichage. Un autre cours préparé est un autre rejeu (M11-C2).
  const rejeu = useMemo(() => rejeuDuCours(cours), [cours]);
  const rejeuCourant = useRef(rejeu);
  rejeuCourant.current = rejeu;
  const posables = useMemo(() => posablesDuCours(cours), [cours]);
  const [tenu, setTenu] = useState<EtatTenu>(() => etatTenu([], rejeu));
  const [reglages, setReglages] = useState<readonly Reglage[]>([]);
  const [charge, setCharge] = useState(false);
  const [historiqueAttendu, setHistoriqueAttendu] = useState(false);
  const [erreurEnregistrement, setErreurEnregistrement] = useState(false);
  const [synchro, setSynchro] = useState<EtatSynchro>('en_attente');
  const [enAttente, setEnAttente] = useState(0);
  // Une synchronisation part au montage : elle est en cours dès le premier affichage.
  const [enCours, setEnCours] = useState(true);
  const [stockageIndisponible, setStockageIndisponible] = useState(false);
  const [jugementsDesFiches, setJugementsDesFiches] = useState(0);
  // Change à chaque (personne, cours) et au démontage : un résultat d'avant est ignoré.
  const generation = useRef(0);
  const synchronisations = useRef(0);
  // Les `id` des événements que l'écran connaît. Autant au journal de l'appareil, et son dernier
  // parmi eux : rien à relire (H2-D7). Un recalcul qui échoue n'y met rien, pour être rattrapé.
  const connus = useRef(new Set<string>());
  // Une synchronisation attend déjà que la session soit vérifiée : les suivantes n'en ajoutent pas.
  const attendLaSession = useRef(false);
  // Faux dès le démontage. Preact ne passe la fin d'un `useEffect` démonté (qui retire les
  // déclencheurs) qu'après l'affichage suivant ; celle d'un `useLayoutEffect`, tout de suite.
  const monte = useRef(true);
  useLayoutEffect(() => {
    monte.current = true;
    return () => {
      monte.current = false;
    };
  }, []);

  // Le lancement : la copie est refaite en entier, la copie d'avant d'abord (une réponse donnée
  // pendant la lecture reste, le premier reçu fait foi).
  const charger = useCallback((lus: readonly EvenementDuJournal[]) => {
    setReglages((avant) => avecLesReglages(avant, lus));
    const fait = recalculer(() =>
      setTenu((avant) =>
        etatTenu([...avant.journal, ...lus], rejeuCourant.current, avant.annulees),
      ),
    );
    if (fait) for (const { id } of lus) connus.current.add(id);
  }, []);

  // Une réponse, un examen, une annulation, ce qu'une synchronisation relit : seules leurs unités se
  // rejouent.
  // Le rejeu courant passe d'abord : un autre cours ou d'autres réglages refont la copie en entier.
  const ajouter = useCallback((nouveaux: readonly EvenementDuJournal[]) => {
    setReglages((avant) => avecLesReglages(avant, nouveaux));
    const fait = recalculer(() =>
      setTenu((avant) => apresNouveaux(pourLeRejeu(avant, rejeuCourant.current), nouveaux).tenu),
    );
    if (fait) for (const { id } of nouveaux) connus.current.add(id);
  }, []);

  const synchroniser = useCallback(() => {
    // L'écran quitté (une autre personne s'est peut-être connectée), un déclencheur ou un minuteur
    // resté en place ne synchronise plus rien pour lui.
    if (!monte.current || attendLaSession.current) return;
    attendLaSession.current = true;
    synchronisations.current += 1;
    setEnCours(true);
    void (async () => {
      let base: BaseLocale | undefined;
      let lancee = generation.current;
      try {
        await sessionVerifiee();
        attendLaSession.current = false;
        // La session est celle d'une autre personne, dont l'écran a pris la place : rien ne part.
        if (!monte.current) return;
        lancee = generation.current;
        base = await baseDeLaPage();
        const resultat = await synchroniserCours(base, personne, id);
        const { nombre, dernier } = await finDuJournal(base, personne, id);
        if (lancee !== generation.current) return;
        const aRelire = dernier !== undefined && !connus.current.has(dernier);
        if (aRelire || nombre !== connus.current.size) {
          const lus = await journalDuCours(base, personne, id);
          if (lancee !== generation.current) return;
          ajouter(lus);
        }
        setSynchro(resultat.etat);
        setEnAttente(resultat.enAttente);
        setStockageIndisponible(false);
        // Le réseau manque : le service worker enverra la file à son retour, même page fermée.
        if (resultat.etat === 'hors_ligne') void demanderSyncArrierePlan();
      } catch {
        // Une panne du stockage, et non du réseau : la file reste, la prochaine fois la reprendra.
        if (lancee === generation.current) {
          setSynchro('en_attente');
          if (base === undefined) setStockageIndisponible(true);
        }
      } finally {
        // Le compte couvre toutes les synchronisations de l'écran, d'avant comme d'après un
        // changement de cours : la dernière à finir dit qu'il n'y en a plus.
        synchronisations.current -= 1;
        if (lancee === generation.current) setHistoriqueAttendu(false);
        if (synchronisations.current === 0) setEnCours(false);
      }
    })();
  }, [personne, id, ajouter]);

  useEffect(() => {
    const lancee = ++generation.current;
    connus.current = new Set();
    setTenu(etatTenu([], rejeuCourant.current));
    setReglages([]);
    setCharge(false);
    setHistoriqueAttendu(false);
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      try {
        const base = await baseDeLaPage();
        const [lus, file, { curseur }] = await Promise.all([
          journalDuCours(base, personne, id),
          fileDuCours(base, personne, id),
          positionDuCours(base, personne, id),
        ]);
        if (lancee !== generation.current) return;
        charger(lus);
        // Rien ici, et rien de lu au serveur : l'historique arrive peut-être (H3-D7).
        if (lus.length === 0 && curseur === 0) {
          setHistoriqueAttendu(true);
          minuterie = setTimeout(() => setHistoriqueAttendu(false), ATTENTE_DE_L_HISTORIQUE_MS);
        }
        setEnAttente(file.length);
      } catch {
        // Le journal local est illisible : la synchronisation dira ce qu'il en est.
      }
      if (lancee === generation.current) {
        setCharge(true);
        synchroniser();
      }
    })();
    return () => {
      generation.current += 1;
      clearTimeout(minuterie);
    };
  }, [personne, id, charger, synchroniser]);

  // Les fiches remplies avant leur correction (F4-E5) : à chaque cours préparé, et non au seul
  // chargement, car la copie du réseau remplace la copie locale sans démontage. Les réponses jugées
  // entrent comme une réponse donnée : au journal en mémoire, au compte en attente, à l'envoi.
  useEffect(() => {
    const lancee = generation.current;
    void (async () => {
      try {
        const base = await baseDeLaPage();
        const jugees = await jugerLesFiches(base, personne, cours, duReseau);
        if (jugees.length > 0) {
          const file = await fileDuCours(base, personne, cours.cours.id);
          // L'écran a changé de cours ou de personne pendant le passage : les réponses rangées
          // partent quand même, pour ce cours et cette personne.
          if (lancee !== generation.current) {
            synchroniserSansEcran(personne, cours.cours.id);
            return;
          }
          ajouter(jugees);
          setEnAttente(file.length);
          planifierApresReponse(synchroniser);
        }
      } catch {
        // Le stockage manque : les saisies restent, le jugement se refera.
      }
      if (lancee === generation.current) setJugementsDesFiches((n) => n + 1);
    })();
  }, [personne, cours, duReseau, ajouter, synchroniser]);

  // Le retour du réseau, le passage en arrière-plan, le retour au premier plan : tant que l'écran est là.
  useEffect(() => installerDeclencheurs(synchroniser), [synchroniser]);

  // Le retour sur la page un autre jour redessine l'écran, qui relit le jour (M12-D6) : la séance
  // du jour d'une application restée ouverte la nuit se recompose.
  const [, relireLeJour] = useState(0);
  useEffect(() => surRetourUnAutreJour(aujourdhuiLocal, () => relireLeJour((n) => n + 1)), []);

  // L'écran quitté (ou le cours changé) dans les 3 s qui suivent une réponse : la synchronisation
  // programmée n'est pas abandonnée, elle part tout de suite, pour la même personne et le même
  // cours (décision 15). La session est encore la même : un changement de session annule les
  // minuteurs avant (R19), et l'en-tête de la personne protège de toute façon (R21).
  useLayoutEffect(
    () => () => {
      if (retirerSynchroProgrammee(synchroniser)) synchroniserSansEcran(personne, id);
    },
    [synchroniser, personne, id],
  );

  /**
   * Range les événements dans l'ordre donné, d'un seul tenant (tous ou aucun : un examen remis ne
   * laisse jamais une partie de ses réponses), puis les ajoute au journal en mémoire. Un refus du
   * stockage ne rejette pas : il rend `false` et se signale (`erreurEnregistrement`), car la
   * personne continue de réviser et la fin de séance doit pouvoir partir quand même.
   */
  const ranger = useCallback(
    async (nouveaux: readonly EvenementDuJournal[]): Promise<boolean> => {
      const lancee = generation.current;
      let file: readonly EvenementDuJournal[];
      try {
        const base = await baseDeLaPage();
        await ajouterEvenements(base, personne, nouveaux);
        file = await fileDuCours(base, personne, id);
      } catch {
        if (lancee === generation.current) setErreurEnregistrement(true);
        return false;
      }
      if (lancee !== generation.current) return true;
      // La réponse est rangée : un recalcul qui échoue se signale, sans la rendre « non rangée ».
      ajouter(nouveaux);
      setEnAttente(file.length);
      setErreurEnregistrement(false);
      planifierApresReponse(synchroniser);
      return true;
    },
    [personne, id, ajouter, synchroniser],
  );

  // Chaque réponse, sous la promesse de son rangement : c'est elle que nomme une annulation (U4-D8).
  const donnees = useRef(
    new WeakMap<Promise<boolean>, { reponse: Evenement; annulation?: Promise<boolean> }>(),
  );
  const enregistrer = useCallback(
    (
      unite: string,
      juste: boolean,
      mode: ModeDeReponse,
      niveau?: NiveauHaut,
      vitesse?: number,
      faute?: string,
    ) => {
      // Une définition n'écrit pas la clé : son corps est celui d'avant les niveaux (N3-D3).
      // Seule une série écrit sa vitesse (ADR-0026), bornée : hors borne, l'écriture locale lèverait.
      const resultat = {
        juste,
        mode,
        ...(niveau === undefined ? {} : { niveau }),
        ...(vitesse === undefined
          ? {}
          : { vitesse: Math.max(0, Math.min(VITESSE_MAXIMUM, Math.round(vitesse))) }),
        ...(faute === undefined ? {} : { faute }),
      };
      const reponse = evenementA(id, Date.now(), { type: 'reponse', unite, resultat });
      const rangee = ranger([reponse]);
      donnees.current.set(rangee, { reponse });
      return rangee;
    },
    [id, ranger],
  );

  const annuler = useCallback(
    async (rangee: Promise<boolean>): Promise<boolean> => {
      const donnee = donnees.current.get(rangee);
      if (donnee === undefined) return false;
      // Une seule annulation par réponse, même demandée deux fois ; refusée, elle se redemande.
      donnee.annulation ??= rangee.then((estRangee) =>
        estRangee ? ranger([annulationDe(donnee.reponse, Date.now())]) : true,
      );
      const faite = await donnee.annulation;
      if (!faite) donnee.annulation = undefined;
      return faite;
    },
    [ranger],
  );

  const rendreLaFiche = useCallback(
    async (feuille: ModuleServiDe<'feuille'>): Promise<boolean> => {
      const lancee = generation.current;
      const modes = new Map(
        feuille.parties.flatMap(({ taches }) =>
          taches.flatMap((tache) =>
            idsDeTache(tache).map((element) => [element, modeDuPremierPassage(tache)] as const),
          ),
        ),
      );
      // Une milliseconde d'écart entre deux réponses, comme à la remise d'un examen : le journal suit
      // l'ordre du papier.
      let instant = Date.now();
      let jugees: readonly Evenement[];
      let file: readonly EvenementDuJournal[];
      try {
        const base = await baseDeLaPage();
        jugees = await jugerEtRanger(
          base,
          personne,
          id,
          feuille,
          ({ unite, juste }) =>
            evenementA(id, instant++, {
              type: 'reponse',
              unite,
              resultat: { juste, mode: modes.get(unite) ?? 'choix' },
            }),
          true,
        );
        file = await fileDuCours(base, personne, id);
      } catch {
        return false;
      }
      if (lancee !== generation.current) return true;
      ajouter(jugees);
      setEnAttente(file.length);
      setJugementsDesFiches((n) => n + 1);
      planifierApresReponse(synchroniser);
      return true;
    },
    [personne, id, ajouter, synchroniser],
  );

  const examen = cours.examen;
  const enregistrerExamen = useCallback(
    async (
      resultat: ResultatExamen,
      reponses: readonly { unite: string; juste: boolean; mode: ModeDeReponse }[],
    ) => {
      if (examen === undefined) {
        throw new Error("Ce cours n'a pas de module d'examen.");
      }
      // Une milliseconde d'écart entre deux événements : l'ordre du journal est celui de la remise,
      // les réponses d'abord, l'examen ensuite, quels que soient les `id` tirés.
      const debut = Date.now();
      return ranger([
        ...reponses.map(({ unite, juste, mode }, i) =>
          evenementA(id, debut + i, { type: 'reponse', unite, resultat: { juste, mode } }),
        ),
        evenementA(id, debut + reponses.length, { type: 'examen', unite: examen.id, resultat }),
      ]);
    },
    [id, examen, ranger],
  );

  // La copie du rendu : celle de l'état, ou refaite si le rejeu a changé depuis. Aucun effet ne la range
  // dans l'état (il effacerait une arrivée rangée entre le rendu et l'effet) : `ajouter` s'en charge.
  const courant = useMemo(() => pourLeRejeu(tenu, rejeu), [tenu, rejeu]);

  const aujourdhui = aujourdhuiLocal();
  const absences = useReglagesDuType(reglages, 'absence');
  const coches = useReglagesDuType(reglages, 'objectif');
  const atteints = useMemo(() => objectifsAtteints(coches), [coches]);
  const cocherObjectif = useCallback(
    (unite: string, atteint: boolean) => ranger([cocheA(id, Date.now(), unite, atteint)]),
    [id, ranger],
  );
  const poses = useReglagesDuType(reglages, 'decalage');
  const decalages = useMemo(() => decalagesDuJournal(poses), [poses]);
  const decalerLeProgramme = useCallback(
    (choisis: readonly Decalage[]) => ranger([decalageA(id, Date.now(), choisis)]),
    [id, ranger],
  );
  const libres = useMemo(() => joursLibres(absences), [absences]);
  const absence = useMemo(() => reglageDu(absences, aujourdhui), [absences, aujourdhui]);
  const changerAbsence = useCallback(
    (reglage: ReglageDAbsence) => ranger([absenceA(id, Date.now(), reglage)]),
    [id, ranger],
  );
  // Les rebelles se dérivent des fautes de la copie, une fois par copie (et par jour).
  const { fautes, rebelles, ecartes } = useMemo(
    () => rebellesDuCours(cours, posables, courant.fautes, courant.journal, aujourdhui),
    [cours, posables, courant, aujourdhui],
  );

  const etats = useMemo(() => etatsEtales(cours, courant.etats, courant.journal), [cours, courant]);

  return {
    evenements: courant.journal,
    etats,
    aujourdhui,
    fautes,
    rebelles,
    ecartes,
    enregistrer,
    annuler,
    enregistrerExamen,
    rendreLaFiche,
    finDeSeance: synchroniser,
    joursLibres: libres,
    absence,
    changerAbsence,
    objectifsAtteints: atteints,
    cocherObjectif,
    decalages,
    decalerLeProgramme,
    charge,
    historiqueAttendu,
    erreurEnregistrement,
    synchro,
    enAttente,
    enCours,
    stockageIndisponible,
    jugementsDesFiches,
  };
}
