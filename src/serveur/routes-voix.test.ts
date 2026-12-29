import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Depot } from './comptes/depot.js';
import { installerEnvironnement, profilsDeTest, T0 } from './environnement.fixture.js';
import { demander } from './reponses.fixture.js';

const MODELE = Buffer.from('un modèle inventé');
const JETONS = '▁a 0\n<blk> 1\n';
const ROUTES = ['/api/voix', '/api/voix/modele'];

let dossier: string;
let depot: Depot;
const { creerApp } = installerEnvironnement((environnement) => {
  ({ depot } = environnement);
  dossier = path.join(environnement.dossier, 'voix');
});
const { creerPersonne, connecter } = profilsDeTest(() => depot, T0);

let jeton: string;
beforeEach(() => {
  fs.mkdirSync(dossier);
  fs.writeFileSync(path.join(dossier, 'modele.onnx'), MODELE);
  fs.writeFileSync(path.join(dossier, 'jetons.txt'), JETONS);
  jeton = connecter(creerPersonne('Lernende Test')).jeton;
});

describe('le modèle de la voix (ADR-0023)', () => {
  it('se_decrit_puis_se_sert_entier_sans_cache', async () => {
    const app = creerApp([], { ANCRAGE_VOIX: dossier });

    const description = await demander(app, '/api/voix', jeton);
    expect(description.json()).toEqual({
      taille: MODELE.length,
      empreinte: createHash('sha256').update(MODELE).digest('hex'),
      jetons: JETONS,
    });

    const modele = await demander(app, '/api/voix/modele', jeton);
    expect(modele.rawPayload.equals(MODELE)).toBe(true);
    expect(modele.headers['content-type']).toBe('application/octet-stream');
    expect(modele.headers['content-length']).toBe(String(MODELE.length));
    for (const reponse of [description, modele]) {
      expect(reponse.headers['cache-control']).toBe('no-store');
    }
  });

  it('demande_une_session', async () => {
    const app = creerApp([], { ANCRAGE_VOIX: dossier });
    for (const url of ROUTES) expect((await demander(app, url)).statusCode, url).toBe(401);
  });

  it('est_introuvable_en_prod_et_sans_modele', async () => {
    const enProd = creerApp([], {
      ANCRAGE_VOIX: dossier,
      ANCRAGE_ENV: 'prod',
      ANCRAGE_URL_PUBLIQUE: 'http://localhost:3000',
    });
    for (const app of [enProd, creerApp()]) {
      for (const url of ROUTES) {
        const reponse = await demander(app, url, jeton);
        expect(reponse.statusCode, url).toBe(404);
        expect(reponse.json()).toEqual({ erreur: 'introuvable' });
      }
    }
  });
});
