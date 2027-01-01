/*
 * Les corrections faites dans l'application, en service (ADR-0024) : il les pose sur les cours de git
 * au démarrage, en prend une nouvelle, en annule, et dit ce qui attend d'être reporté dans git.
 *
 * Les écritures se suivent une à une : entre la lecture d'une carte et le remplacement de son cours, le
 * contrôle prend une seconde, et une autre correction ne doit pas s'y glisser. Rien ne s'écrit en base
 * avant que le cours corrigé n'ait passé le contrôle.
 */
import type { Cours } from '../../domaine/contenu/modele.js';
import {
  CHAMPS,
  type Champ,
  carteModifiable,
  memeValeur,
  type Valeur,
  type ValeursDeCarte,
  valeursDe,
} from '../../domaine/corrections/champs.js';
import {
  cartesSituees,
  type EcartDeCarte,
  type EtatDuCours,
  etatDuCours,
} from '../../domaine/corrections/cours-corrige.js';
import type { CorrectionProposee } from '../../domaine/corrections/proposition.js';
import { type Refus, refusDe } from '../../domaine/corrections/refus.js';
import type { ChampCorrige, Correction } from '../../domaine/corrections/superposition.js';
import type { Base } from '../base/base.js';
import { type Catalogue, creerCatalogue } from '../contenus/catalogue.js';
import { jourDuServeur } from '../signalements/depot-signalements.js';
import type { Analyser } from './analyse-corrigee.js';
import { type CorrectionRangee, creerDepotCorrections } from './depot-corrections.js';

/** - `ecartee` : le contrôle refuse la carte corrigée ; - `absente` : la carte n'est plus au cours. */
export type EtatDeCorrection = 'active' | 'reportee' | 'annulee' | 'ecartee' | 'absente';

export interface CorrectionSuivie extends CorrectionRangee {
  etat: EtatDeCorrection;
}

export type Reponse =
  | { etat: 'faite'; valeurs: ValeursDeCarte }
  | { etat: 'introuvable' }
  /** La carte a changé depuis que l'écran l'a lue : ses valeurs d'aujourd'hui. */
  | { etat: 'conflit'; valeurs: ValeursDeCarte }
  | { etat: 'refusee'; refus: Refus[] };

/** Une carte du fichier de report : ce que git doit porter, et ce qu'il portait. */
export interface CarteAReporter {
  carte: string;
  champs: { champ: Champ; git: Valeur; neuf: Valeur }[];
  verifieLe: string | null;
}

/** Le fichier que `contenus:reporter` écrit dans git. Aucun nom de personne. */
export interface FichierDeReport {
  format: 'ancrage-corrections';
  version: 1;
  cours: { cours: string; cartes: CarteAReporter[] }[];
}

export interface Corrections {
  catalogue: Catalogue;
  /** Pose les corrections de la base. Ne rejette jamais : en dernier recours, le cours de git. */
  charger(avertir: (erreur: unknown) => void): Promise<void>;
  /** Les valeurs d'une carte modifiable du cours servi ; `undefined` s'il n'y en a pas. */
  valeurs(cours: string, carte: string): ValeursDeCarte | undefined;
  corriger(demande: {
    cours: string;
    carte: string;
    champs: CorrectionProposee;
    auteur: string;
    /** L'auteur a le droit de vérifier ce cours. */
    verifie: boolean;
  }): Promise<Reponse>;
  /** Annule celles qui vivent encore. Une annulation n'est jamais refusée. */
  annuler(ids: readonly string[], par: string): Promise<void>;
  /** Toutes, de la plus ancienne à la dernière. */
  lister(): CorrectionSuivie[];
  ecarts(): (EcartDeCarte & { cours: string })[];
  report(): FichierDeReport;
}

export interface OptionsDesCorrections {
  base: Base;
  /** Les cours de git, tels que le démarrage les a chargés. */
  cours: readonly Cours[];
  analyser: Analyser;
  horloge: () => Date;
}

/** Ce qui est posé sur un cours. */
interface Pose {
  etat: EtatDuCours;
  /** Les cartes que le contrôle refuse avec leurs corrections : git s'y montre. */
  ecartees: ReadonlySet<string>;
}

const SANS_CARTE: ReadonlySet<string> = new Set();

export function creerCorrections(options: OptionsDesCorrections): Corrections {
  const { analyser, horloge } = options;
  const depot = creerDepotCorrections(options.base);
  const deGit = new Map(options.cours.map((cours) => [cours.id, cours]));
  const catalogue = creerCatalogue(options.cours);
  const poses = new Map<string, Pose>();

  let derniere: Promise<unknown> = Promise.resolve();
  function aSonTour<T>(geste: () => Promise<T>): Promise<T> {
    const suivante = derniere.then(geste, geste);
    derniere = suivante.catch(() => undefined);
    return suivante;
  }

  const corrigeesDe = ({ etat, ecartees }: Pose) =>
    etat.corrigees.filter(({ carte }) => !ecartees.has(carte));

  /** Le cours de git avec cette pose, ou les erreurs du contrôle. */
  async function composer(git: Cours, pose: Pose) {
    const corrigees = corrigeesDe(pose);
    return corrigees.length === 0 ? { cours: git, erreurs: [] } : analyser(corrigees);
  }

  function servir(cours: Cours, pose: Pose): void {
    poses.set(cours.id, pose);
    catalogue.remplacer(cours);
    depot.reporter(pose.etat.aReporter, horloge());
  }

  /**
   * Pose ce que la base porte, en écartant les cartes que le contrôle refuse (ED1-D6) : celles que ses
   * erreurs nomment, puis toutes si elles n'en nomment aucune. Chaque passage en écarte au moins une.
   */
  async function poserAuMieux(
    git: Cours,
    corrections: readonly Correction[],
    gardees: ReadonlySet<string>,
    avantDeServir: () => void = () => undefined,
  ): Promise<void> {
    const etat = etatDuCours(git, corrections);
    const situees = [...cartesSituees(git)];
    const ecartees = new Set(gardees);
    for (;;) {
      const pose = { etat, ecartees };
      const { cours, erreurs } = await composer(git, pose);
      if (cours !== undefined) {
        avantDeServir();
        return servir(cours, pose);
      }
      const restantes = corrigeesDe(pose).map(({ carte }) => carte);
      const nommees = restantes.filter((id) =>
        situees.some(
          ([carte, { fichier, lieu }]) =>
            carte === id &&
            erreurs.some((e) => e.fichier === fichier && e.lieu.startsWith(`${lieu}.`)),
        ),
      );
      for (const carte of nommees.length > 0 ? nommees : restantes) ecartees.add(carte);
    }
  }

  const ecarteesDe = (cours: string) => poses.get(cours)?.ecartees ?? SANS_CARTE;

  function carteServie(cours: string, carte: string) {
    const servi = catalogue.cours().find(({ id }) => id === cours);
    const trouvee = servi && cartesSituees(servi).get(carte);
    return trouvee !== undefined && carteModifiable(trouvee.carte) ? trouvee : undefined;
  }

  return {
    catalogue,

    async charger(avertir) {
      for (const cours of new Set(depot.lire().map((correction) => correction.cours))) {
        const git = deGit.get(cours);
        if (git === undefined) continue;
        try {
          await poserAuMieux(git, depot.lire(cours), SANS_CARTE);
        } catch (erreur) {
          avertir(erreur);
          const etat = etatDuCours(git, depot.lire(cours));
          poses.set(cours, { etat, ecartees: new Set(etat.corrigees.map(({ carte }) => carte)) });
        }
      }
    },

    valeurs(cours, carte) {
      const servie = carteServie(cours, carte);
      return servie && valeursDe(servie.carte);
    },

    corriger: ({ cours, carte, champs: proposes, auteur, verifie }) =>
      aSonTour(async (): Promise<Reponse> => {
        const git = deGit.get(cours);
        const servie = carteServie(cours, carte);
        const ecrite = git && cartesSituees(git).get(carte);
        if (git === undefined || servie === undefined || ecrite === undefined) {
          return { etat: 'introuvable' };
        }
        const valeurs = valeursDe(servie.carte);
        const deGitValeurs = valeursDe(ecrite.carte);
        const demandes = CHAMPS.flatMap((champ) => {
          const propose = proposes[champ];
          return propose === undefined ? [] : [{ champ, ...propose }];
        });
        if (demandes.some(({ champ, avant }) => !memeValeur(avant as Valeur, valeurs[champ]))) {
          return { etat: 'conflit', valeurs };
        }
        const champs = demandes
          .filter(({ champ, apres }) => !memeValeur(apres, valeurs[champ]))
          .map(
            ({ champ, apres }): ChampCorrige => ({
              champ,
              base: deGitValeurs[champ],
              avant: valeurs[champ],
              apres,
            }),
          );
        if (champs.length === 0) return { etat: 'faite', valeurs };
        if (ecarteesDe(cours).has(carte)) {
          return { etat: 'refusee', refus: [{ champ: null, raison: 'ecartee' }] };
        }

        const instant = horloge();
        const verifieLe = verifie ? jourDuServeur(instant) : null;
        const nouvelle = { cours, element: carte, champs, verifieLe, auteur };
        const essai: Correction = { ...nouvelle, id: '', annulee: false, reportee: false };
        const ecartees = ecarteesDe(cours);
        const etat = etatDuCours(git, [...depot.lire(cours), essai]);
        const { cours: corrige, erreurs } = await composer(git, { etat, ecartees });
        if (corrige === undefined) {
          const refus = erreurs.map((e) => refusDe(e, servie.fichier, servie.lieu));
          return { etat: 'refusee', refus };
        }
        depot.ajouter(nouvelle, instant);
        servir(corrige, { etat: etatDuCours(git, depot.lire(cours)), ecartees });
        return { etat: 'faite', valeurs: { ...valeurs, ...apresDe(champs) } };
      }),

    annuler: (ids, par) =>
      aSonTour(async () => {
        const annulee = ({ id }: Correction) => ids.includes(id);
        const annuler = (cours: string) => () => {
          const siennes = depot.lire(cours).filter(annulee);
          depot.annuler(
            siennes.map(({ id }) => id),
            par,
            horloge(),
          );
        };
        const visees = depot.lire().filter(annulee);
        for (const cours of new Set(visees.map((correction) => correction.cours))) {
          const git = deGit.get(cours);
          if (git === undefined) {
            annuler(cours)();
            continue;
          }
          const touchees = new Set(visees.map(({ element }) => element));
          const gardees = [...ecarteesDe(cours)].filter((carte) => !touchees.has(carte));
          const apres = depot
            .lire(cours)
            .map((c) => (annulee(c) && !c.reportee ? { ...c, annulee: true } : c));
          // La base ne change qu'une fois le cours prêt : un contrôle en panne n'annule rien à moitié.
          await poserAuMieux(git, apres, new Set(gardees), annuler(cours));
        }
      }),

    lister() {
      return depot.lire().map((correction) => ({ ...correction, etat: etatDe(correction) }));
    },

    ecarts() {
      return [...poses].flatMap(([cours, { etat }]) =>
        etat.ecarts.map((ecart) => ({ cours, ...ecart })),
      );
    },

    report() {
      const cours = [...poses].flatMap(([id, pose]) => {
        const git = deGit.get(id);
        const cartes = git === undefined ? new Map() : cartesSituees(git);
        const aReporter = corrigeesDe(pose).map(({ carte, valeurs, verifieLe }): CarteAReporter => {
          const ecrites = valeursDe(cartes.get(carte).carte);
          const champs = CHAMPS.flatMap((champ) => {
            const neuf = valeurs[champ];
            return neuf === undefined ? [] : [{ champ, git: ecrites[champ], neuf }];
          });
          return { carte, champs, verifieLe };
        });
        return aReporter.length === 0 ? [] : [{ cours: id, cartes: aReporter }];
      });
      return { format: 'ancrage-corrections', version: 1, cours };
    },
  };

  function etatDe({ cours, element, id, annulee, reportee }: CorrectionRangee): EtatDeCorrection {
    if (annulee) return 'annulee';
    if (reportee) return 'reportee';
    const pose = poses.get(cours);
    if (pose === undefined || pose.etat.absentes.includes(id)) return 'absente';
    return pose.ecartees.has(element) ? 'ecartee' : 'active';
  }
}

const apresDe = (champs: readonly ChampCorrige[]): Partial<ValeursDeCarte> =>
  Object.fromEntries(champs.map(({ champ, apres }) => [champ, apres]));
