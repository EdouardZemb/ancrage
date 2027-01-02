/*
 * Un journal qui porte déjà des jours ou des semaines de réponses inventées, pour les parcours qui
 * veulent, sur un compte neuf, une notion solide (lots N3 et N4) ou un jour chargé (lot M25) : elles se
 * rangent dans la base du serveur, et la page les reçoit au rechargement.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import Database from 'better-sqlite3';
import { creerIdEvenement } from '../../src/domaine/journal/evenement.js';
import type { NiveauHaut } from '../../src/domaine/niveaux.js';
import { retourDuReseau } from '../aide-hors-ligne.js';
import { DOSSIER_DU_DEPOT } from './aide-versions.js';

const COURS = 'kueche';
const JOUR_MS = 24 * 60 * 60 * 1000;
/** Les rendez-vous de Leitner d'une notion toujours sue, en jours. */
const RENDEZ_VOUS = [0, 1, 3, 7];

export interface Passee {
  unite: string;
  jour: number;
  niveau?: NiveauHaut;
  /** Le code de la faute d'une phrase composée : la réponse est alors fausse. */
  faute?: string;
}

/** L'identifiant du cours d'exemple. */
function coursDExemple(): string | undefined {
  const manifeste = path.join(DOSSIER_DU_DEPOT, 'exemple-contenu', COURS, 'cours.yaml');
  return /^id: "(\w+)"/m.exec(readFileSync(manifeste, 'utf8'))?.[1];
}

/**
 * Range au serveur des réponses justes (fausses avec `faute`), la première il y a `depuis` jours, deux mois si rien n'est dit :
 * la page les reçoit au rechargement.
 */
export function rangerDesReponsesPassees(
  base: string,
  passees: readonly Passee[],
  depuis = 60,
  cours = coursDExemple(),
): void {
  const ouverte = new Database(base);
  const { id: personne } = ouverte.prepare('SELECT id FROM personne').get() as { id: string };
  const ranger = ouverte.prepare(
    `INSERT INTO evenement (id, personne, cours, numero, unite, type, resultat, repondu_a, appareil, v, recu_a)
     VALUES (?, ?, ?, ?, ?, 'reponse', ?, ?, 'e2e', 1, ?)`,
  );
  const depart = Date.now() - depuis * JOUR_MS;
  // En une seule transaction : la page synchronise à ce moment-là, et une lecture entre deux réponses
  // lui donnerait une notion à moitié sue, dont la séance garderait le cran jusqu'au soir.
  ouverte.transaction(() => {
    [...passees]
      .sort((a, b) => a.jour - b.jour)
      .forEach(({ unite, jour, niveau, faute }, rang) => {
        const instant = depart + jour * JOUR_MS + rang * 1000;
        const date = new Date(instant).toISOString();
        const resultat = {
          juste: faute === undefined,
          ...(niveau === undefined ? {} : { niveau }),
          ...(faute === undefined ? {} : { mode: 'choix', faute }),
        };
        ranger.run(
          creerIdEvenement(instant, new Uint8Array(randomBytes(10))),
          personne,
          cours,
          rang + 1,
          unite,
          JSON.stringify(resultat),
          date.replace('Z', '+00:00'),
          date,
        );
      });
  })();
  ouverte.close();
}

/** Une définition sue à chacun de ses rendez-vous : solide, et due. */
export const solide = (unite: string): Passee[] => RENDEZ_VOUS.map((jour) => ({ unite, jour }));

/** Rend le réseau à la page, et lit les réponses qu'elle envoie alors. */
export async function journalEnvoye(page: Page): Promise<{ unite: string; resultat: object }[]> {
  const envoi = page.waitForRequest(
    (requete) => requete.method() === 'POST' && requete.url().endsWith('/journal'),
  );
  await retourDuReseau(page);
  const { evenements } = (await envoi).postDataJSON() as {
    evenements: { unite: string; resultat: object }[];
  };
  return evenements;
}
