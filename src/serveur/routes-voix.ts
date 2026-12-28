/*
 * Le modèle qui entend une réponse dite à voix haute (ADR-0023). Le téléphone le prend une fois, sur
 * demande de la personne, et juge lui-même : aucune voix n'arrive ici. Le modèle n'est pas du contenu
 * d'un cours ; il demande seulement d'être connecté, pour ne pas servir 130 Mo à n'importe qui.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { FastifyPluginAsync } from 'fastify';
import { INTROUVABLE } from './acces/index.js';

/** Ce que le téléphone doit savoir du modèle avant de le prendre. */
export interface ReponseVoix {
  /** En octets : la page la dit avant le téléchargement. */
  taille: number;
  /** Le SHA-256 du modèle, en hexadécimal : le téléphone refuse un fichier abîmé. */
  empreinte: string;
  /** Les jetons du modèle, un par ligne, suivis de leur rang. */
  jetons: string;
}

export interface OptionsDeLaVoix {
  /**
   * Le dossier de `modele.onnx` et de `jetons.txt`. Absent, ou vide comme sur un poste, les deux
   * routes disent « introuvable », et la voix n'est pas proposée.
   */
  dossier: string | undefined;
}

export const routesVoix: FastifyPluginAsync<OptionsDeLaVoix> = async (routes, { dossier }) => {
  const modele = dossier === undefined ? undefined : path.join(dossier, 'modele.onnx');
  const present = modele !== undefined && fs.existsSync(modele) ? modele : undefined;

  const decrire = async (fichier: string): Promise<ReponseVoix> => {
    const empreinte = createHash('sha256');
    await pipeline(fs.createReadStream(fichier), empreinte);
    return {
      taille: fs.statSync(fichier).size,
      empreinte: empreinte.digest('hex'),
      jetons: fs.readFileSync(path.join(path.dirname(fichier), 'jetons.txt'), 'utf8'),
    };
  };
  // Le modèle ne change pas tant que le serveur tourne : il se lit une fois, à la première demande.
  let description: Promise<ReponseVoix> | undefined;

  routes.get('/api/voix', { config: { acces: 'connecte' } }, async (_requete, reponse) => {
    reponse.header('cache-control', 'no-store');
    if (present === undefined) return reponse.code(404).send(INTROUVABLE);
    description ??= decrire(present);
    return description;
  });

  // `no-store` : le téléphone range lui-même le modèle, et l'efface de même.
  routes.get('/api/voix/modele', { config: { acces: 'connecte' } }, async (_requete, reponse) => {
    reponse.header('cache-control', 'no-store');
    if (present === undefined) return reponse.code(404).send(INTROUVABLE);
    reponse.header('content-length', fs.statSync(present).size);
    return reponse.type('application/octet-stream').send(fs.createReadStream(present));
  });
};
