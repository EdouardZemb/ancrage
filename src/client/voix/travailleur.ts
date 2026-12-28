/*
 * Le worker qui juge une réponse dite (E2-D10) : le modèle occupe un cœur pendant une demi-seconde, et la
 * page doit rester vive. Un seul fil : plusieurs demanderaient des en-têtes que le serveur n'envoie pas.
 */

import moteur from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import * as ort from 'onnxruntime-web/wasm';
import { juger, lireVocabulaire, type Vocabulaire } from '../../domaine/voix/jugement.js';
import { parole } from '../../domaine/voix/parole.js';
import { BANDES, FREQUENCE, spectre } from '../../domaine/voix/spectre.js';
import type { Demande, Entendu, Reponse } from './messages.js';

let session: ort.InferenceSession;
let vocabulaire: Vocabulaire;

async function ecouter(voix: Float32Array) {
  const { trames, valeurs } = spectre(voix);
  const { logprobs } = await session.run({
    audio_signal: new ort.Tensor('float32', valeurs, [1, BANDES, trames]),
    length: new ort.Tensor('int64', BigInt64Array.of(BigInt(trames)), [1]),
  });
  const [, lues, jetons] = logprobs.dims;
  return { trames: lues, jetons, valeurs: logprobs.data as Float32Array };
}

async function repondre(demande: Demande): Promise<Entendu | undefined> {
  if (demande.genre === 'charger') {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmBinary = await (await fetch(moteur)).arrayBuffer();
    session = await ort.InferenceSession.create(demande.modele.octets, {
      executionProviders: ['wasm'],
    });
    vocabulaire = lireVocabulaire(demande.modele.jetons);
    // Le premier jugement est plus lent que les suivants : il se fait ici, sur un silence.
    await ecouter(new Float32Array(FREQUENCE));
    return undefined;
  }
  const { attendues, voisines } = demande.aDire;
  const voix = parole(demande.son);
  if (voix === undefined) return 'silence';
  return juger(await ecouter(voix), attendues, voisines, vocabulaire);
}

self.addEventListener('message', ({ data }: MessageEvent<{ rang: number; demande: Demande }>) => {
  const { rang, demande } = data;
  const rendre = (reponse: Reponse) => self.postMessage(reponse);
  repondre(demande).then(
    (entendu) => rendre({ rang, entendu }),
    (erreur: unknown) => rendre({ rang, erreur: String(erreur) }),
  );
});
