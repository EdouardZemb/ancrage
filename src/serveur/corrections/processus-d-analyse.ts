/* Le corps du processus de `analyserAPart` : une demande, une réponse, et il finit. */
import { analyserCorrige, type DemandeDAnalyse, type ReponseDAnalyse } from './analyse-corrigee.js';

const repondre = (reponse: ReponseDAnalyse) =>
  process.send?.(reponse, () => {
    process.disconnect();
  });

process.once('message', (demande: DemandeDAnalyse) => {
  try {
    repondre({ corrige: analyserCorrige(demande) });
  } catch (erreur) {
    repondre({ echec: erreur instanceof Error ? erreur.message : 'erreur inconnue' });
  }
});
