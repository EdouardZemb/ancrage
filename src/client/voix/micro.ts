/*
 * Le micro d'une séance à la voix (E2-D7). Il reste ouvert toute la séance, parce qu'il ne se rouvre pas
 * écran verrouillé, et s'enregistre réponse par réponse : seul le premier morceau d'un enregistrement
 * porte son en-tête, un enregistreur ne sert donc qu'une fois. Rien n'est rangé ni envoyé.
 */
import { FREQUENCE } from '../../domaine/voix/spectre.js';

/** Généreux pour une voix : une compression forte coûterait des consonnes au jugement. */
const DEBIT = 128_000;

/** Une réponse en cours d'enregistrement. */
export interface Prise {
  /** Arrête d'enregistrer et rend le son, à la fréquence du modèle. */
  finir(): Promise<Float32Array>;
  abandonner(): void;
}

export interface Micro {
  enregistrer(): Prise;
  fermer(): void;
}

/** Le son d'un enregistrement ; le navigateur le ramène lui-même à la fréquence demandée. */
async function decoder(enregistrement: Blob): Promise<Float32Array> {
  const contexte = new OfflineAudioContext(1, 1, FREQUENCE);
  const son = await contexte.decodeAudioData(await enregistrement.arrayBuffer());
  return son.getChannelData(0);
}

/**
 * Ouvre le micro ; rejette si la personne refuse. Sans annulation d'écho : elle ferait passer Android en
 * mode « appel », qui change le volume et la sortie du son. Pendant qu'on écoute, la séance se tait.
 */
export async function ouvrirLeMicro(): Promise<Micro> {
  const flux = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  });
  return {
    enregistrer() {
      const enregistreur = new MediaRecorder(flux, { audioBitsPerSecond: DEBIT });
      const morceaux: Blob[] = [];
      const fini = new Promise<void>((resoudre, rejeter) => {
        enregistreur.ondataavailable = ({ data }) => morceaux.push(data);
        enregistreur.onstop = () => resoudre();
        enregistreur.onerror = () => rejeter(new Error('enregistrement interrompu'));
      });
      // Une prise abandonnée n'attend pas `fini`.
      fini.catch(() => undefined);
      enregistreur.start();
      const arreter = () => {
        if (enregistreur.state !== 'inactive') enregistreur.stop();
      };
      return {
        async finir() {
          arreter();
          await fini;
          return decoder(new Blob(morceaux));
        },
        abandonner: arreter,
      };
    },
    fermer() {
      for (const piste of flux.getTracks()) piste.stop();
    },
  };
}
