/*
 * Le report dans git des corrections faites dans l'application (ADR-0024). Il lit le fichier que
 * l'administration rend, et ne réécrit qu'un champ dont git porte encore le texte que ce fichier a vu :
 * ce qui a changé entre-temps se dit, et se tranche à la main.
 */
import * as z from 'zod';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import type { ErreurContenu } from '../../domaine/contenu/erreurs.js';
import {
  CHAMPS,
  memeValeur,
  type Valeur,
  type ValeursDeCarte,
  valeursDe,
} from '../../domaine/corrections/champs.js';
import { cartesSituees } from '../../domaine/corrections/cours-corrige.js';
import { type CarteCorrigee, ecrireCorrections } from '../../domaine/corrections/ecrire.js';

const schemaDuReport = z.strictObject({
  format: z.literal('ancrage-corrections'),
  version: z.literal(1),
  cours: z.array(
    z.strictObject({
      cours: z.string(),
      cartes: z.array(
        z.strictObject({
          carte: z.string(),
          // La forme des valeurs est au contrôle du contenu, qui relit tout avant l'écriture.
          champs: z.array(
            z.strictObject({ champ: z.enum(CHAMPS), git: z.unknown(), neuf: z.unknown() }),
          ),
          verifieLe: z.string().nullable(),
        }),
      ),
    }),
  ),
});

export interface Report {
  /** Les fichiers réécrits, par chemin ; vide si le contrôle refuse. */
  reecrits: Map<string, string>;
  /** Le nombre de cartes réécrites. */
  cartes: number;
  /** Ce qui n'est pas écrit, et pourquoi. */
  passes: string[];
  erreurs: ErreurContenu[];
}

/** Le report de `texte`, le fichier de l'administration. Rien n'est écrit ici. Lève s'il est mal formé. */
export function reporter(fichiers: Map<string, string>, texte: string): Report {
  const { cours: demandes } = schemaDuReport.parse(JSON.parse(texte));
  const { cours, erreurs } = analyserContenus(fichiers);
  const rien = { reecrits: new Map<string, string>(), cartes: 0, passes: [] };
  if (erreurs.length > 0) return { ...rien, erreurs };

  const passes: string[] = [];
  const corrigees: CarteCorrigee[] = [];
  for (const demande of demandes) {
    const trouve = cours.find(({ id }) => id === demande.cours);
    if (trouve === undefined) {
      passes.push(`${demande.cours} : cours absent du contenu`);
      continue;
    }
    const cartes = cartesSituees(trouve);
    for (const { carte, champs, verifieLe } of demande.cartes) {
      const situee = cartes.get(carte);
      if (situee === undefined) {
        passes.push(`${carte} : carte absente du cours ${trouve.dossier}`);
        continue;
      }
      const ecrites = valeursDe(situee.carte);
      const valeurs: Partial<Record<keyof ValeursDeCarte, Valeur>> = {};
      for (const { champ, git, neuf } of champs) {
        if (memeValeur(ecrites[champ], neuf as Valeur)) {
          passes.push(`${carte}, ${champ} : git le porte déjà`);
        } else if (memeValeur(ecrites[champ], git as Valeur)) {
          valeurs[champ] = neuf as Valeur;
        } else {
          passes.push(`${carte}, ${champ} : git a changé depuis, à trancher à la main`);
        }
      }
      if (Object.keys(valeurs).length > 0) {
        corrigees.push({
          fichier: situee.fichier,
          carte,
          valeurs: valeurs as Partial<ValeursDeCarte>,
          verifieLe,
        });
      }
    }
  }

  const corriges = ecrireCorrections(fichiers, corrigees);
  const apres = analyserContenus(corriges);
  if (apres.erreurs.length > 0) return { ...rien, passes, erreurs: apres.erreurs };
  const reecrits = new Map([...corriges].filter(([nom, neuf]) => fichiers.get(nom) !== neuf));
  return { reecrits, cartes: corrigees.length, passes, erreurs: [] };
}
