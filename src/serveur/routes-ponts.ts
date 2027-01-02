/*
 * Les ponts entre les cours d'une personne (ADR-0028). Ils n'entrent pas dans la réponse d'un cours, la même
 * pour tous ceux qui l'ont : y nommer l'autre cours dirait qu'il existe à qui n'y a pas droit (invariant 1).
 *
 * La route est classée `connecte`, comme la liste des cours ; c'est `acces/` qui dit quels ponts la personne
 * peut lire. Une personne qui n'en a aucun reçoit une liste vide, qu'il en existe ou non.
 */
import type { FastifyPluginAsync } from 'fastify';
import { versPontServi } from '../domaine/cours/ponts-servis.js';
import { pontsPour } from './acces/index.js';
import { AUTRE_PERSONNE, autrePersonneNommee } from './entete-personne.js';

export const routesPonts: FastifyPluginAsync = async (routes) => {
  routes.get('/api/ponts', { config: { acces: 'connecte' } }, async (requete, reponse) => {
    reponse.header('cache-control', 'no-store');
    if (autrePersonneNommee(requete)) return reponse.code(409).send(AUTRE_PERSONNE);
    return pontsPour(requete).flatMap(({ pont, cours }) => versPontServi(pont, cours) ?? []);
  });
};
