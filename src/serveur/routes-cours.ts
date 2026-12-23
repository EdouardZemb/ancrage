/*
 * Les routes des cours (ADR-0001) : la liste des cours visibles, et le contenu d'un cours. Le
 * contrôle des droits est fait avant elles par `acces/`, d'après leur classement : elles n'en font
 * aucun elles-mêmes. Le contenu d'un cours ne sort que par `GET /api/cours/:id` (invariant 3).
 *
 * Le téléphone nomme, par l'en-tête `x-ancrage-personne`, la personne sous laquelle il rangera la
 * liste ou le contenu (R36). S'il en nomme une autre que celle de la session, rien n'est rendu
 * (409 `autre_personne`), après le contrôle des droits. Sans en-tête, aucun contrôle : un client
 * précaché d'une version précédente ne l'envoie pas.
 *
 * Le contenu d'un cours part avec son empreinte (`etag`). Le téléphone la garde avec sa copie et la
 * renvoie (`if-none-match`) : si le contenu n'a pas changé, la réponse est un 304 sans corps. Elle
 * vient après les deux contrôles : une empreinte n'ouvre rien, et ne dit rien d'un cours sans droit.
 */
import { createHash } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import type { Cours } from '../domaine/contenu/modele.js';
import { versCoursServi } from '../domaine/cours/servi.js';
import { coursAutorise, coursVisiblesPour } from './acces/index.js';
import { AUTRE_PERSONNE, autrePersonneNommee } from './entete-personne.js';

// Ce qui est servi dépend des droits, relus à chaque requête : aucun cache ne doit le garder.
const SANS_CACHE = 'no-store';

/** Ce que la liste dit d'un cours. */
function resume(cours: Cours) {
  return { id: cours.id, titre: cours.titre, langue: cours.langue };
}

/** Le corps JSON d'un cours servi, et son empreinte. */
interface Servi {
  corps: string;
  empreinte: string;
}

/**
 * L'empreinte est celle du corps servi : elle change avec le contenu, et avec une version du
 * serveur qui le sert sous une autre forme. Faible (`W/`), car un mandataire qui compresse la
 * réponse change ses octets : il affaiblit ou retire une empreinte forte.
 */
function servir(cours: Cours): Servi {
  const corps = JSON.stringify(versCoursServi(cours));
  return { corps, empreinte: `W/"${createHash('sha256').update(corps).digest('base64url')}"` };
}

/** L'en-tête `if-none-match` nomme-t-il `empreinte` ? Comparaison faible (RFC 9110, § 13.1.2). */
function connue(entete: string | undefined, empreinte: string): boolean {
  const sansFaiblesse = (valeur: string) => valeur.trim().replace(/^W\//, '');
  return (entete ?? '').split(',').some((v) => sansFaiblesse(v) === sansFaiblesse(empreinte));
}

export const routesCours: FastifyPluginAsync = async (routes) => {
  // Le contenu ne change pas tant que le serveur tourne : chaque cours se prépare une seule fois.
  const servis = new WeakMap<Cours, Servi>();
  const serviDe = (cours: Cours): Servi => {
    const servi = servis.get(cours) ?? servir(cours);
    servis.set(cours, servi);
    return servi;
  };

  routes.get('/api/cours', { config: { acces: 'connecte' } }, async (requete, reponse) => {
    reponse.header('cache-control', SANS_CACHE);
    if (autrePersonneNommee(requete)) return reponse.code(409).send(AUTRE_PERSONNE);
    return coursVisiblesPour(requete).map(resume);
  });

  routes.get('/api/cours/:id', { config: { acces: 'cours' } }, async (requete, reponse) => {
    reponse.header('cache-control', SANS_CACHE);
    const cours = coursAutorise(requete);
    if (autrePersonneNommee(requete)) return reponse.code(409).send(AUTRE_PERSONNE);
    const { corps, empreinte } = serviDe(cours);
    reponse.header('etag', empreinte);
    if (connue(requete.headers['if-none-match'], empreinte)) return reponse.code(304).send();
    return reponse.type('application/json; charset=utf-8').send(corps);
  });
};
