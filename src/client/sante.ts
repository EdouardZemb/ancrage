import type { ReponseSante } from '../domaine/sante.js';
import { requeteLimitee } from './requete.js';

export async function lireSante(recuperer: typeof fetch = fetch): Promise<ReponseSante> {
  const { reponse, lire } = await requeteLimitee(recuperer, '/api/sante');
  if (!reponse.ok) {
    throw new Error('serveur injoignable');
  }
  return JSON.parse(new TextDecoder().decode(await lire())) as ReponseSante;
}
