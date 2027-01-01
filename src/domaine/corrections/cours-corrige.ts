/*
 * Un cours entier face à ses corrections (ADR-0024) : les cartes à réécrire, ce que git porte déjà, les
 * écarts, et les corrections dont la carte n'est plus au cours.
 */
import type { Carte, Cours } from '../contenu/modele.js';
import { valeursDe } from './champs.js';
import type { CarteCorrigee } from './ecrire.js';
import { type Correction, type Ecart, superposer } from './superposition.js';

/** Une carte d'un cours, et où le contrôle la situe. */
export interface CarteSituee {
  carte: Carte;
  fichier: string;
  /** `cartes[12]`. */
  lieu: string;
}

export interface EcartDeCarte extends Ecart {
  element: string;
}

export interface EtatDuCours {
  corrigees: CarteCorrigee[];
  aReporter: string[];
  ecarts: EcartDeCarte[];
  /** Les corrections actives dont la carte n'est plus au cours. */
  absentes: string[];
}

/** Les cartes du cours, par identifiant. */
export function cartesSituees(cours: Pick<Cours, 'modules'>): ReadonlyMap<string, CarteSituee> {
  return new Map(
    cours.modules.flatMap((module) =>
      module.type !== 'cartes'
        ? []
        : module.cartes.map((carte, rang): [string, CarteSituee] => [
            carte.id,
            { carte, fichier: module.fichier, lieu: `cartes[${rang}]` },
          ]),
    ),
  );
}

/** L'état du cours ; `git` est le cours tel que git l'écrit, `corrections` de la plus ancienne à la dernière. */
export function etatDuCours(
  git: Pick<Cours, 'modules'>,
  corrections: readonly Correction[],
): EtatDuCours {
  const cartes = cartesSituees(git);
  const etat: EtatDuCours = { corrigees: [], aReporter: [], ecarts: [], absentes: [] };
  for (const element of new Set(corrections.map((correction) => correction.element))) {
    const suite = corrections.filter((correction) => correction.element === element);
    const situee = cartes.get(element);
    if (situee === undefined) {
      const actives = suite.filter(({ annulee, reportee }) => !annulee && !reportee);
      etat.absentes.push(...actives.map(({ id }) => id));
      continue;
    }
    const { valeurs, verifieLe, aReporter, ecarts } = superposer(valeursDe(situee.carte), suite);
    etat.aReporter.push(...aReporter);
    etat.ecarts.push(...ecarts.map((ecart) => ({ element, ...ecart })));
    if (Object.keys(valeurs).length > 0) {
      etat.corrigees.push({ fichier: situee.fichier, carte: element, valeurs, verifieLe });
    }
  }
  return etat;
}
