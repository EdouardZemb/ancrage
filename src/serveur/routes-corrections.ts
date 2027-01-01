/*
 * Corriger une carte dans l'application (ADR-0024).
 *
 * Les routes d'un cours sont classées `editeur` : sans le droit de modifier ce cours, elles répondent
 * comme pour un cours inexistant. Elles exigent l'en-tête `x-ancrage-personne` : ce qu'une personne a
 * écrit ne part pas sous le nom d'une autre. Une correction ne dit jamais, hors de l'administration,
 * qui l'a faite : chacun ne voit que les siennes (ED1-D12).
 *
 * L'administration donne et retire le droit, suit les corrections, les annule, et rend le fichier qui
 * les reporte dans git.
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import * as z from 'zod';
import { schemaDeCorrection } from '../domaine/corrections/proposition.js';
import {
  coursAutorise,
  coursSeModifie,
  INTROUVABLE,
  personneConnectee,
  personnesDuCours,
  peutVerifier,
} from './acces/index.js';
import type { Depot } from './comptes/depot.js';
import type { CorrectionSuivie, Corrections } from './corrections/corrections.js';
import { refusDeLaPersonne } from './entete-personne.js';
import { jourDuServeur } from './signalements/depot-signalements.js';

export interface OptionsRoutesCorrections {
  depot: Depot;
  corrections: Corrections;
  horloge: () => Date;
}

const SANS_CACHE = 'no-store';
const CLASSEE_EDITEUR = { config: { acces: 'editeur' } } as const;
const CLASSEE_PROPRIETAIRE = { config: { acces: 'proprietaire' } } as const;
const REQUETE = { erreur: 'requete' };
const CARTE_CHANGEE = 'carte_changee';
const CORRECTION_REFUSEE = 'correction_refusee';
const COURS_NON_MODIFIABLE = { erreur: 'cours_non_modifiable' };

/** Le nombre au plus de corrections finies que l'administration liste, les dernières. */
const FINIES_LISTEES = 200;

const corpsEditeur = z.strictObject({ verifie: z.boolean() });
const corpsAnnulations = z.strictObject({ personne: z.string().min(1).max(64) });

/** Ce que l'auteur lit d'une de ses corrections. */
const versSaCorrection = ({ id, champs, creeLe, etat }: CorrectionSuivie) => ({
  id,
  champs: champs.map(({ champ, avant, apres }) => ({ champ, avant, apres })),
  creeLe,
  etat,
});

const finie = ({ etat }: CorrectionSuivie) => etat === 'annulee' || etat === 'reportee';

export const routesCorrections: FastifyPluginAsync<OptionsRoutesCorrections> = async (
  routes,
  { depot, corrections, horloge },
) => {
  routes.addHook('preHandler', async (_requete, reponse) => {
    reponse.header('cache-control', SANS_CACHE);
  });

  /** Vrai si la requête a déjà reçu son refus : l'en-tête ne nomme pas la personne de la session. */
  const refusee = (requete: FastifyRequest, reponse: FastifyReply): boolean => {
    const refus = refusDeLaPersonne(requete);
    if (refus !== undefined) void reponse.code(refus[0]).send(refus[1]);
    return refus !== undefined;
  };

  // --- Une carte d'un cours, pour qui le modifie ---

  /** La carte telle qu'elle se montre aujourd'hui, et les corrections que cette personne y a faites. */
  const carteLue = (requete: FastifyRequest, cours: string, carte: string) => ({
    valeurs: corrections.valeurs(cours, carte),
    siennes: corrections
      .lister()
      .filter((c) => c.cours === cours && c.element === carte)
      .filter(({ auteur }) => auteur === personneConnectee(requete).id)
      .map(versSaCorrection)
      .reverse(),
  });

  routes.get('/api/cours/:id/cartes/:carte', CLASSEE_EDITEUR, async (requete, reponse) => {
    if (refusee(requete, reponse)) return reponse;
    const { carte } = requete.params as { carte: string };
    const lue = carteLue(requete, coursAutorise(requete).id, carte);
    return lue.valeurs === undefined ? reponse.code(404).send(INTROUVABLE) : lue;
  });

  routes.post(
    '/api/cours/:id/cartes/:carte/corrections',
    CLASSEE_EDITEUR,
    async (requete, reponse) => {
      if (refusee(requete, reponse)) return reponse;
      const corps = schemaDeCorrection.safeParse(requete.body);
      if (!corps.success) return reponse.code(400).send(REQUETE);
      const { id } = coursAutorise(requete);
      const { carte } = requete.params as { carte: string };
      const faite = await corrections.corriger({
        cours: id,
        carte,
        champs: corps.data.champs,
        auteur: personneConnectee(requete).id,
        verifie: peutVerifier(requete, id),
      });
      switch (faite.etat) {
        case 'faite':
          return carteLue(requete, id, carte);
        case 'introuvable':
          return reponse.code(404).send(INTROUVABLE);
        case 'conflit':
          return reponse.code(409).send({ erreur: CARTE_CHANGEE, valeurs: faite.valeurs });
        case 'refusee':
          return reponse.code(422).send({ erreur: CORRECTION_REFUSEE, refus: faite.refus });
      }
    },
  );

  // L'auteur annule les siennes ; celle d'une autre personne répond comme une correction inconnue.
  routes.post(
    '/api/cours/:id/corrections/:correction/annulation',
    CLASSEE_EDITEUR,
    async (requete, reponse) => {
      if (refusee(requete, reponse)) return reponse;
      const cours = coursAutorise(requete).id;
      const { correction } = requete.params as { correction: string };
      const personne = personneConnectee(requete).id;
      const sienne = corrections
        .lister()
        .find((c) => c.id === correction && c.cours === cours && c.auteur === personne);
      if (sienne === undefined) return reponse.code(404).send(INTROUVABLE);
      await corrections.annuler([correction], personne);
      return carteLue(requete, cours, sienne.element);
    },
  );

  // --- Le droit de modifier, à une personne nommée ---

  routes.get('/api/admin/editeurs', CLASSEE_PROPRIETAIRE, async (requete) => {
    const verifient = new Set(
      depot
        .autorisationsAvecIdentifiant('verifier')
        .map(({ cours, sujet }) => `${cours}/${sujet.id}`),
    );
    const personnes = depot
      .personnes()
      .map(({ id, proprietaire }) => ({ id, proprietaire, groupes: depot.groupesDe(id) }));
    return {
      // Les cours où le droit ne se donne pas, pour que l'écran le dise.
      cours: corrections.catalogue
        .cours()
        .map((cours) => ({ id: cours.id, titre: cours.titre, modifiable: coursSeModifie(cours) })),
      editeurs: depot.autorisationsAvecIdentifiant('modifier').map(({ cours, sujet }) => ({
        cours,
        personne: sujet.id,
        verifie: verifient.has(`${cours}/${sujet.id}`),
        // Sans le droit d'apprendre, celui de modifier n'ouvre rien, sauf au propriétaire.
        apprend:
          depot.personne(sujet.id)?.proprietaire === true ||
          personnesDuCours(requete, cours, personnes).some(({ id }) => id === sujet.id),
      })),
    };
  });

  routes.put(
    '/api/admin/editeurs/:cours/:personne',
    CLASSEE_PROPRIETAIRE,
    async (requete, reponse) => {
      const { cours: id, personne } = requete.params as { cours: string; personne: string };
      const cours = corrections.catalogue.cours().find((c) => c.id === id);
      const sujet = depot.personne(personne);
      if (cours === undefined || sujet === undefined) return reponse.code(404).send(INTROUVABLE);
      const corps = corpsEditeur.safeParse(requete.body);
      if (!corps.success) return reponse.code(400).send(REQUETE);
      if (!coursSeModifie(cours)) return reponse.code(409).send(COURS_NON_MODIFIABLE);
      // Le propriétaire modifie déjà : il ne reçoit que de quoi vérifier, ou plus rien.
      const permissions: ('modifier' | 'verifier')[] = corps.data.verifie
        ? ['modifier', 'verifier']
        : sujet.proprietaire
          ? []
          : ['modifier'];
      depot.fixerDroitsDeModifier(id, personne, permissions);
      return reponse.code(204).send();
    },
  );

  routes.delete(
    '/api/admin/editeurs/:cours/:personne',
    CLASSEE_PROPRIETAIRE,
    async (requete, reponse) => {
      const { cours, personne } = requete.params as { cours: string; personne: string };
      depot.fixerDroitsDeModifier(cours, personne, []);
      return reponse.code(204).send();
    },
  );

  // --- Le suivi ---

  routes.get('/api/admin/corrections', CLASSEE_PROPRIETAIRE, async () => {
    const noms = new Map(depot.personnes().map(({ id, nomAffiche }) => [id, nomAffiche]));
    const titres = new Map(corrections.catalogue.cours().map(({ id, titre }) => [id, titre]));
    const toutes = corrections.lister();
    const enAttente = toutes.filter((correction) => !finie(correction));
    const finies = toutes.filter(finie).slice(-FINIES_LISTEES);
    return {
      // De la dernière à la plus ancienne.
      corrections: [...finies, ...enAttente]
        .sort((a, b) => (a.creeLe < b.creeLe ? 1 : -1))
        .map((correction) => ({
          ...versSaCorrection(correction),
          cours: correction.cours,
          coursTitre: titres.get(correction.cours) ?? null,
          carte: correction.element,
          // Nul si la carte n'est plus au cours.
          question: corrections.valeurs(correction.cours, correction.element)?.recto ?? null,
          auteur:
            correction.auteur === null
              ? null
              : { id: correction.auteur, nom: noms.get(correction.auteur) ?? null },
        })),
      enAttente: enAttente.length,
      depuis: enAttente[0]?.creeLe ?? null,
      ecarts: corrections.ecarts().map(({ cours, element, champ, git, montre }) => ({
        cours,
        carte: element,
        champ,
        git,
        montre,
      })),
    };
  });

  routes.post(
    '/api/admin/corrections/:correction/annulation',
    CLASSEE_PROPRIETAIRE,
    async (requete, reponse) => {
      const { correction } = requete.params as { correction: string };
      if (!corrections.lister().some(({ id }) => id === correction)) {
        return reponse.code(404).send(INTROUVABLE);
      }
      await corrections.annuler([correction], personneConnectee(requete).id);
      return reponse.code(204).send();
    },
  );

  // Toutes celles d'une personne.
  routes.post(
    '/api/admin/corrections/annulations',
    CLASSEE_PROPRIETAIRE,
    async (requete, reponse) => {
      const corps = corpsAnnulations.safeParse(requete.body);
      if (!corps.success) return reponse.code(400).send(REQUETE);
      const siennes = corrections
        .lister()
        .filter((correction) => correction.auteur === corps.data.personne && !finie(correction));
      await corrections.annuler(
        siennes.map(({ id }) => id),
        personneConnectee(requete).id,
      );
      return reponse.code(204).send();
    },
  );

  routes.get('/api/admin/corrections/report', CLASSEE_PROPRIETAIRE, async (_requete, reponse) => {
    const nom = `corrections-${jourDuServeur(horloge())}.json`;
    reponse.header('content-disposition', `attachment; filename="${nom}"`);
    return reponse.type('application/json').send(JSON.stringify(corrections.report(), null, 2));
  });
};
