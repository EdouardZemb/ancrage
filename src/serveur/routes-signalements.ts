/*
 * Les signalements d'une erreur de contenu (ADR-0016) : le téléphone en envoie un, le propriétaire
 * les lit par élément et les marque traités.
 *
 * L'envoi est classé `cours` : `acces/` répond avant lui, 401 sans session et la réponse d'un cours
 * inexistant sans droit (invariants 1 et 2). Il exige l'en-tête `x-ancrage-personne`, comme le
 * journal : ce qu'une personne a signalé ne part pas sous la session d'une autre, qui n'a peut-être
 * pas ce cours. Cette personne n'est ni rangée ni journalisée, et un envoi n'écrit aucune ligne au
 * journal technique : son heure, rapprochée de celle des réponses, dirait qui a signalé.
 *
 * Un élément que le cours n'a pas (retiré depuis, ou inventé) reçoit la même réponse, sans rien
 * ranger : le téléphone l'oublie.
 */
import type { FastifyPluginAsync } from 'fastify';
import * as z from 'zod';
import type { Pont } from '../domaine/contenu/modele.js';
import {
  type ElementSignalable,
  elementsSignalables,
  type Motif,
  pontsSignalables,
  reponseSignalee,
  schemaSignalement,
} from '../domaine/signalements.js';
import { coursAutorise, INTROUVABLE } from './acces/index.js';
import { type Catalogue, tireDe } from './contenus/catalogue.js';
import { refusDeLaPersonne } from './entete-personne.js';
import type { DepotSignalements } from './signalements/depot-signalements.js';

export interface OptionsRoutesSignalements {
  depot: DepotSignalements;
  catalogue: Pick<Catalogue, 'cours'>;
  ponts: readonly Pont[];
  horloge: () => Date;
}

/** Ce que l'administration lit d'un élément signalé : ni personne, ni jour, ni identifiant d'envoi. */
export interface ElementSignale {
  cours: string;
  /** Nul si le cours n'est plus chargé. */
  coursTitre: string | null;
  element: string;
  /** Nuls si l'élément n'est plus au cours : il reste visible, et on peut l'effacer. */
  fichier: string | null;
  texte: string | null;
  /** La réponse attendue ; nulle aussi si l'élément n'en a pas (un texte annoté entier). */
  reponse: string | null;
  total: number;
  motifs: Partial<Record<Motif, number>>;
}

const SANS_CACHE = 'no-store';
const ENVOI = { config: { acces: 'cours' }, logLevel: 'warn' } as const;
const CLASSEE_PROPRIETAIRE = { config: { acces: 'proprietaire' } } as const;
const REQUETE = { erreur: 'requete' };
const schemaVus = z.object({ vus: z.coerce.number().int().positive() });

export const routesSignalements: FastifyPluginAsync<OptionsRoutesSignalements> = async (
  routes,
  { depot, catalogue, ponts, horloge },
) => {
  const coursSignalables = tireDe(
    catalogue,
    (cours) =>
      new Map<string, { titre: string; elements: ReadonlyMap<string, ElementSignalable> }>(
        cours.map(({ id, titre, modules }) => [
          id,
          {
            titre,
            elements: new Map([...elementsSignalables(modules), ...pontsSignalables(id, ponts)]),
          },
        ]),
      ),
  );

  // Après le crochet de contrôle des droits (`acces/`) : un refus reste identique à la réponse d'une
  // route ou d'un cours qui n'existe pas.
  routes.addHook('preHandler', async (_requete, reponse) => {
    reponse.header('cache-control', SANS_CACHE);
  });

  routes.post('/api/cours/:id/signalements', ENVOI, async (requete, reponse) => {
    const { id } = coursAutorise(requete);
    const refus = refusDeLaPersonne(requete);
    if (refus !== undefined) {
      return reponse.code(refus[0]).send(refus[1]);
    }
    const corps = schemaSignalement.safeParse(requete.body);
    if (!corps.success) {
      return reponse.code(400).send(REQUETE);
    }
    if (coursSignalables().get(id)?.elements.has(corps.data.element)) {
      depot.ajouter(id, corps.data, horloge());
    }
    return reponse.code(204).send();
  });

  // Du plus signalé au moins signalé ; à égalité, par cours puis par élément, l'ordre du dépôt.
  routes.get('/api/admin/signalements', CLASSEE_PROPRIETAIRE, async () => {
    const parCours = coursSignalables();
    const signales = new Map<string, ElementSignale>();
    for (const compte of depot.compter()) {
      const cle = `${compte.cours}/${compte.element}`;
      const connu = parCours.get(compte.cours);
      const element = connu?.elements.get(compte.element);
      const signale = signales.get(cle) ?? {
        cours: compte.cours,
        coursTitre: connu?.titre ?? null,
        element: compte.element,
        fichier: element?.fichier ?? null,
        texte: element?.texte ?? null,
        reponse: element === undefined ? null : reponseSignalee(element),
        total: 0,
        motifs: {},
      };
      signale.total += compte.nombre;
      signale.motifs[compte.motif] = compte.nombre;
      signales.set(cle, signale);
    }
    return [...signales.values()].sort((a, b) => b.total - a.total);
  });

  // « Traité » : les signalements de l'élément s'effacent, si leur nombre est celui que l'écran
  // montrait (`vus`).
  routes.delete(
    '/api/admin/signalements/:cours/:element',
    CLASSEE_PROPRIETAIRE,
    async (requete, reponse) => {
      const { cours: id, element } = requete.params as { cours: string; element: string };
      const vus = schemaVus.safeParse(requete.query);
      if (!vus.success) {
        return reponse.code(400).send(REQUETE);
      }
      const nombre = depot.effacer(id, element, vus.data.vus);
      if (nombre === 0) {
        return reponse.code(404).send(INTROUVABLE);
      }
      return nombre === vus.data.vus
        ? reponse.code(204).send()
        : reponse.code(409).send({ erreur: 'signalements_changes' });
    },
  );
};
