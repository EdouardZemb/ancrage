/*
 * L'utilisation, vue de l'administration (lot AD4) : les chiffres de la classe par cours, les
 * personnes à relancer, et les versions que les appareils font tourner.
 *
 * La route est classée `proprietaire` : pour une autre personne, elle n'existe pas. Les nombres
 * sortent du domaine déjà masqués (`domaine/utilisation.ts`), et rien de ce qu'une personne a répondu
 * n'en sort : une relance ne dit qu'un identifiant et une raison.
 */
import type { FastifyPluginAsync } from 'fastify';
import { preparerCours } from '../domaine/cours/prepare.js';
import { versCoursServi } from '../domaine/cours/servi.js';
import { ajouterJours } from '../domaine/journal/temps.js';
import { modulesDesPosables } from '../domaine/seances/semestre.js';
import {
  activiteParSemaine,
  aRelancer,
  avancementDesEtapes,
  fonctionsUtilisees,
  JOURS_D_USAGE,
  masquer,
  questionsRatees,
  type Utilisation,
  versionsVues,
} from '../domaine/utilisation.js';
import { comparerLUsage } from '../domaine/utilisation-comparee.js';
import { personnesDuCours } from './acces/index.js';
import type { Base } from './base/base.js';
import type { Depot } from './comptes/depot.js';
import { sessionValide } from './comptes/session.js';
import type { Catalogue } from './contenus/catalogue.js';
import { lireUsage, personnesQuiOntRepondu } from './journal/lire-usage.js';

export interface OptionsRoutesUtilisation {
  base: Base;
  depot: Depot;
  catalogue: Pick<Catalogue, 'cours'>;
  /** La révision que le serveur fait tourner : celle d'un appareil à jour. */
  revision: string;
  horloge: () => Date;
}

const SANS_CACHE = 'no-store';
const CLASSEE_PROPRIETAIRE = { config: { acces: 'proprietaire' } } as const;

export const routesUtilisation: FastifyPluginAsync<OptionsRoutesUtilisation> = async (
  routes,
  { base, depot, catalogue, revision, horloge },
) => {
  // Après le crochet de contrôle des droits (`acces/`) : un refus reste identique à la réponse d'une
  // route qui n'existe pas.
  routes.addHook('preHandler', async (_requete, reponse) => {
    reponse.header('cache-control', SANS_CACHE);
  });

  routes.get(
    '/api/admin/utilisation',
    CLASSEE_PROPRIETAIRE,
    async (requete): Promise<Utilisation> => {
      const instant = horloge();
      const aujourdhui = instant.toISOString().slice(0, 10);
      const comptes = depot
        .personnes()
        .filter(({ proprietaire }) => !proprietaire)
        .map((personne) => ({
          ...personne,
          groupes: depot.groupesDe(personne.id),
          sessions: depot.sessionsDe(personne.id),
        }));

      const parCours = catalogue.cours().map((unCours) => ({
        unCours,
        inscrites: new Set(personnesDuCours(requete, unCours.id, comptes).map(({ id }) => id)),
      }));
      const ontRepondu = personnesQuiOntRepondu(base);
      const debutDUsage = ajouterJours(aujourdhui, -JOURS_D_USAGE);

      return {
        aRelancer: aRelancer(
          comptes
            // Sans cours ouvert, il n'y a rien à réviser.
            .filter(({ id }) => parCours.some(({ inscrites }) => inscrites.has(id)))
            .map(({ id, creeLe, sessions }) => ({
              id,
              creeLe,
              // Des dates ISO en UTC, de même longueur : l'ordre du texte est celui du temps.
              derniereActivite:
                sessions
                  .map(({ utiliseLe }) => utiliseLe)
                  .sort()
                  .at(-1) ?? null,
              aRepondu: ontRepondu.has(id),
            })),
          aujourdhui,
        ),
        cours: parCours.map(({ unCours, inscrites }) => {
          const { id, titre, modules, planning, memoire } = unCours;
          const lignes = lireUsage(base, id).filter(({ personne }) => inscrites.has(personne));
          return {
            cours: id,
            titre,
            personnes: masquer(inscrites.size),
            activite: activiteParSemaine(lignes, aujourdhui),
            ratees: questionsRatees(lignes, modules),
            etapes:
              planning === undefined
                ? []
                : avancementDesEtapes(lignes, modules, planning, memoire?.examen, aujourdhui),
            fonctions: fonctionsUtilisees(lignes, modules, aujourdhui),
            comparaison: comparerLUsage(
              lignes,
              {
                modules,
                planning,
                posables: modulesDesPosables(preparerCours(versCoursServi(unCours))),
              },
              aujourdhui,
            ),
          };
        }),
        versions: versionsVues(
          comptes.flatMap(({ sessions }) =>
            sessions.filter(
              (session) =>
                sessionValide(session, instant) && session.utiliseLe.slice(0, 10) > debutDUsage,
            ),
          ),
          revision,
        ),
      };
    },
  );
};
