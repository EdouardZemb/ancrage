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
 * Le contenu d'un cours part avec son empreinte, dans l'en-tête `x-ancrage-empreinte`. Le téléphone
 * la garde avec sa copie et la renvoie dans le même en-tête : si le contenu n'a pas changé, la
 * réponse est un 204, sans corps. Elle vient après les deux contrôles : une empreinte n'ouvre rien,
 * et ne dit rien d'un cours sans droit.
 *
 * Ni `etag`, ni `if-none-match`, ni 304 : entre le téléphone et le serveur, le tunnel retire les
 * en-têtes conditionnels d'une réponse qu'il ne met pas en cache (constaté au staging le
 * 23/12/2026), et le contenu entier repartait à chaque ouverture.
 *
 * Un son du cours (ADR-0017) est du contenu : il ne sort que par `GET /api/cours/:id/sons/:unite/:cote`,
 * après les mêmes contrôles. Il se demande par sa carte, et non par sa clé : les règles du texte dit
 * restent au serveur. Un son que le cours n'a pas répond comme un cours inexistant.
 *
 * Les mots d'un cours de langue (LG3) ont leur table, `GET /api/cours/:id/mots`, et leurs sons par paquets,
 * bout à bout : la table dit la taille de chacun. Un paquet ne se nomme que par ce qu'il contient.
 */
import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { FastifyPluginAsync } from 'fastify';
import type { Cours } from '../domaine/contenu/modele.js';
import { versCoursServi } from '../domaine/cours/servi.js';
import { COTE_D_UN_TEXTE, COTES, type Cote } from '../domaine/ecoute/cotes.js';
import { paquetsDuCours } from '../domaine/ecoute/paquets.js';
import { sonDuTexte } from '../domaine/ecoute/repliques.js';
import { cheminDuSon, sonsParTexte, sonsParUnite } from '../domaine/ecoute/sons.js';
import {
  coursAutorise,
  coursModifiablesPour,
  coursVisiblesPour,
  INTROUVABLE,
} from './acces/index.js';
import { AUTRE_PERSONNE, autrePersonneNommee } from './entete-personne.js';

// Ce qui est servi dépend des droits, relus à chaque requête : aucun cache ne doit le garder.
const SANS_CACHE = 'no-store';

/** L'empreinte d'un contenu : celle de la copie dans la requête, celle du serveur dans la réponse. */
const ENTETE_EMPREINTE = 'x-ancrage-empreinte';

const estUnCote = (cote: string): cote is Cote => (COTES as readonly string[]).includes(cote);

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
 * serveur qui le sert sous une autre forme.
 */
function servir(cours: Cours): Servi {
  const corps = JSON.stringify(versCoursServi(cours, new Set(sonsParTexte(cours).keys())));
  return { corps, empreinte: createHash('sha256').update(corps).digest('base64url') };
}

/** Ce que la table des mots dit d'un paquet : son nom, et ses mots dans l'ordre de leurs sons. */
interface PaquetServi {
  nom: string;
  /** La forme, la taille de son son, et vrai s'il s'écrit pareil dans l'autre langue. */
  mots: [forme: string, octets: number, ambigu: boolean][];
}

export interface OptionsDesCours {
  dossierContenu: string;
}

export const routesCours: FastifyPluginAsync<OptionsDesCours> = async (
  routes,
  { dossierContenu },
) => {
  // Un cours corrigé dans l'application est un autre objet (ADR-0024) : chacun se prépare une fois.
  const servis = new WeakMap<Cours, Servi>();
  const serviDe = (cours: Cours): Servi => {
    const servi = servis.get(cours) ?? servir(cours);
    servis.set(cours, servi);
    return servi;
  };

  const clesDesTextes = new WeakMap<Cours, ReturnType<typeof sonsParTexte>>();
  const clesDuTexte = (cours: Cours, texte: string): readonly string[] | undefined => {
    const cles = clesDesTextes.get(cours) ?? sonsParTexte(cours);
    clesDesTextes.set(cours, cles);
    return cles.get(texte);
  };

  const clesDesSons = new WeakMap<Cours, ReturnType<typeof sonsParUnite>>();
  /** La clé d'un son de carte que le cours a ; `undefined` sinon. */
  const cleDuSonServi = (cours: Cours, unite: string, cote: string): string | undefined => {
    if (cours.sons === undefined || !estUnCote(cote)) return undefined;
    const cles = clesDesSons.get(cours) ?? sonsParUnite(cours);
    clesDesSons.set(cours, cles);
    const cle = cles.get(unite)?.[cote];
    return cle !== undefined && cours.sons.has(cle) ? cle : undefined;
  };

  const paquetsGardes = new WeakMap<Cours, ReturnType<typeof paquetsDuCours>>();
  const paquetsDe = (cours: Cours) => {
    const paquets = paquetsGardes.get(cours) ?? paquetsDuCours(cours);
    paquetsGardes.set(cours, paquets);
    return paquets;
  };
  const fichierDe = (cours: Cours, cle: string) =>
    path.join(dossierContenu, cheminDuSon(cours.dossier, cle));

  const tables = new WeakMap<Cours, PaquetServi[]>();
  const tableDe = (cours: Cours): PaquetServi[] => {
    const table =
      tables.get(cours) ??
      [...paquetsDe(cours)].map(([nom, mots]) => ({
        nom,
        mots: mots.map(({ forme, cle, ambigu }): PaquetServi['mots'][0] => [
          forme,
          statSync(fichierDe(cours, cle)).size,
          ambigu,
        ]),
      }));
    tables.set(cours, table);
    return table;
  };

  routes.get('/api/cours', { config: { acces: 'connecte' } }, async (requete, reponse) => {
    reponse.header('cache-control', SANS_CACHE);
    if (autrePersonneNommee(requete)) return reponse.code(409).send(AUTRE_PERSONNE);
    const modifiables = coursModifiablesPour(requete);
    return coursVisiblesPour(requete).map((cours) =>
      modifiables.has(cours.id) ? { ...resume(cours), modifiable: true } : resume(cours),
    );
  });

  routes.get('/api/cours/:id', { config: { acces: 'cours' } }, async (requete, reponse) => {
    reponse.header('cache-control', SANS_CACHE);
    const cours = coursAutorise(requete);
    if (autrePersonneNommee(requete)) return reponse.code(409).send(AUTRE_PERSONNE);
    const { corps, empreinte } = serviDe(cours);
    if (requete.headers[ENTETE_EMPREINTE] === empreinte) return reponse.code(204).send();
    reponse.header(ENTETE_EMPREINTE, empreinte);
    return reponse.type('application/json; charset=utf-8').send(corps);
  });

  routes.get(
    '/api/cours/:id/sons/:unite/:cote',
    { config: { acces: 'cours' } },
    async (requete, reponse) => {
      reponse.header('cache-control', SANS_CACHE);
      const cours = coursAutorise(requete);
      if (autrePersonneNommee(requete)) return reponse.code(409).send(AUTRE_PERSONNE);
      const { unite, cote } = requete.params as { unite: string; cote: string };
      // Le chemin d'un fichier vient des clés du cours, jamais de la requête.
      const lire = (cle: string) => fs.readFile(fichierDe(cours, cle));
      if (cote === COTE_D_UN_TEXTE) {
        const cles = clesDuTexte(cours, unite);
        if (cles === undefined) return reponse.code(404).send(INTROUVABLE);
        const son = sonDuTexte(await Promise.all(cles.map(lire)));
        return reponse.type('audio/mpeg').send(Buffer.from(son.buffer));
      }
      const cle = cleDuSonServi(cours, unite, cote);
      if (cle === undefined) return reponse.code(404).send(INTROUVABLE);
      return reponse.type('audio/mpeg').send(await lire(cle));
    },
  );

  routes.get('/api/cours/:id/mots', { config: { acces: 'cours' } }, async (requete, reponse) => {
    reponse.header('cache-control', SANS_CACHE);
    const cours = coursAutorise(requete);
    if (autrePersonneNommee(requete)) return reponse.code(409).send(AUTRE_PERSONNE);
    const paquets = tableDe(cours);
    return paquets.length === 0 ? reponse.code(404).send(INTROUVABLE) : { paquets };
  });

  routes.get(
    '/api/cours/:id/mots/:paquet',
    { config: { acces: 'cours' } },
    async (requete, reponse) => {
      reponse.header('cache-control', SANS_CACHE);
      const cours = coursAutorise(requete);
      if (autrePersonneNommee(requete)) return reponse.code(409).send(AUTRE_PERSONNE);
      const mots = paquetsDe(cours).get((requete.params as { paquet: string }).paquet);
      if (mots === undefined) return reponse.code(404).send(INTROUVABLE);
      const sons = await Promise.all(mots.map(({ cle }) => fs.readFile(fichierDe(cours, cle))));
      return reponse.type('application/octet-stream').send(Buffer.concat(sons));
    },
  );
};
