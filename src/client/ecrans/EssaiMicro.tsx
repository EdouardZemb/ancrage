import { useEffect, useRef, useState } from 'preact/hooks';
import { LienInterne } from '../composants.js';
import { bip } from '../cours/ecoute/bip.js';
import { declarerSeance } from '../seance.js';

/*
 * L'essai du micro (EdouardZemb/ancrage-donnees#301) : la page entend-elle encore une voix quand
 * l'écran est verrouillé ? Répondre aux cartes à voix haute en dépend. Le pied de page n'y renvoie que
 * sur le staging. L'écran est jetable : il part avec la réponse à l'essai.
 *
 * L'enregistrement reste dans la mémoire de la page : elle ne l'écrit pas sur l'appareil et ne
 * l'envoie pas. Un bip passe toutes les cinq secondes, comme les cartes d'une séance : un navigateur
 * endort moins une page qui joue un son.
 */

/** La taille d'une tranche mesurée, en secondes. */
const TRANCHE_S = 0.5;
/** Au-dessus de cette valeur efficace, une tranche porte une voix ou un bruit proche. */
const SEUIL_DE_VOIX = 0.01;
/** Sous cette crête, le micro ne donne rien : même une pièce calme fait plus. */
const SEUIL_MUET = 0.0005;
const ECHANTILLONS_PAR_S = 16000;
/** Au-delà de cet écart, des secondes manquent à l'enregistrement. */
const ECART_ADMIS_S = 2;

/** Un moment de l'essai, en secondes depuis son début. */
export interface Moment {
  debut: number;
  fin: number;
}

/** Ce que le micro a donné, en secondes. */
export interface Mesure {
  duree: number;
  voix: number;
  muet: number;
}

/** Ce que le micro a donné écran allumé, et pendant les moments `caches`. */
export function mesurer(
  echantillons: Float32Array,
  parSeconde: number,
  caches: readonly Moment[],
): { allume: Mesure; cache: Mesure } {
  const allume = { duree: 0, voix: 0, muet: 0 };
  const cache = { duree: 0, voix: 0, muet: 0 };
  const taille = Math.round(TRANCHE_S * parSeconde);
  for (let debut = 0; debut + taille <= echantillons.length; debut += taille) {
    let crete = 0;
    let energie = 0;
    for (const valeur of echantillons.subarray(debut, debut + taille)) {
      crete = Math.max(crete, Math.abs(valeur));
      energie += valeur * valeur;
    }
    const milieu = (debut + taille / 2) / parSeconde;
    const mesure = caches.some((m) => m.debut <= milieu && milieu < m.fin) ? cache : allume;
    mesure.duree += TRANCHE_S;
    if (crete < SEUIL_MUET) mesure.muet += TRANCHE_S;
    else if (Math.sqrt(energie / taille) >= SEUIL_DE_VOIX) mesure.voix += TRANCHE_S;
  }
  return { allume, cache };
}

const secondes = (duree: number): string => `${Math.round(duree)} s`;

function phrase(quand: string, { duree, voix, muet }: Mesure): string {
  return `${quand} : ${secondes(duree)} reçues, dont ${secondes(voix)} de voix et ${secondes(muet)} de micro muet.`;
}

async function decoder(son: Blob): Promise<Float32Array> {
  const contexte = new OfflineAudioContext(1, 1, ECHANTILLONS_PAR_S);
  return (await contexte.decodeAudioData(await son.arrayBuffer())).getChannelData(0);
}

interface Enregistrement {
  magneto: MediaRecorder;
  micro: MediaStream;
  morceaux: Blob[];
  depart: number;
  caches: Moment[];
  cacheDepuis?: number;
}

type Etat = 'pret' | 'ouverture' | 'enregistrement' | 'mesure' | 'refus' | { phrases: string[] };

export function EssaiMicro() {
  const [etat, setEtat] = useState<Etat>('pret');
  const [url, setUrl] = useState<string>();
  const [journal, setJournal] = useState<readonly { heure: string; texte: string }[]>([]);
  const enCours = useRef<Enregistrement | null>(null);
  const fond = useRef<HTMLAudioElement | null>(null);
  const monte = useRef(true);

  const noter = (texte: string) =>
    setJournal((avant) => [...avant, { heure: new Date().toLocaleTimeString('fr-FR'), texte }]);

  /** Rend le micro et arrête le bip : rien ne s'entend ni ne s'enregistre après. */
  const liberer = () => {
    for (const piste of enCours.current?.micro.getTracks() ?? []) piste.stop();
    enCours.current = null;
    if (fond.current !== null) {
      fond.current.pause();
      URL.revokeObjectURL(fond.current.src);
      fond.current = null;
    }
  };

  // Une mise à jour de l'application ne recharge pas la page pendant l'essai (2a-D4).
  useEffect(() => declarerSeance(() => 'retenue'), []);

  useEffect(
    () => () => {
      monte.current = false;
      liberer();
    },
    [],
  );

  useEffect(
    () => () => {
      if (url !== undefined) URL.revokeObjectURL(url);
    },
    [url],
  );

  useEffect(() => {
    const surVisibilite = () => {
      const essai = enCours.current;
      if (essai === null) return;
      const instant = (Date.now() - essai.depart) / 1000;
      if (document.visibilityState === 'hidden') {
        essai.cacheDepuis = instant;
        return;
      }
      if (essai.cacheDepuis === undefined) return;
      essai.caches.push({ debut: essai.cacheDepuis, fin: instant });
      noter(`Écran caché ${secondes(instant - essai.cacheDepuis)}.`);
      essai.cacheDepuis = undefined;
    };
    document.addEventListener('visibilitychange', surVisibilite);
    return () => document.removeEventListener('visibilitychange', surVisibilite);
  }, []);

  const finir = async ({ magneto, morceaux, depart, caches, cacheDepuis }: Enregistrement) => {
    const ecoulee = (Date.now() - depart) / 1000;
    // Le téléphone a repris le micro écran verrouillé : l'essai finit caché.
    if (cacheDepuis !== undefined) caches.push({ debut: cacheDepuis, fin: ecoulee });
    liberer();
    if (!monte.current) return;
    setEtat('mesure');
    const son = new Blob(morceaux, { type: magneto.mimeType });
    let phrases: string[];
    try {
      const echantillons = await decoder(son);
      const recue = echantillons.length / ECHANTILLONS_PAR_S;
      const { allume, cache } = mesurer(echantillons, ECHANTILLONS_PAR_S, caches);
      phrases = [phrase('Écran allumé', allume), phrase('Écran verrouillé', cache)];
      if (ecoulee - recue > ECART_ADMIS_S) {
        phrases.push(
          `Il manque ${secondes(ecoulee - recue)} sur ${secondes(ecoulee)} : l'enregistrement s'est arrêté par moments, et le partage ci-dessus n'est pas sûr.`,
        );
      }
    } catch {
      phrases = ["L'enregistrement est vide ou illisible."];
    }
    if (!monte.current) return;
    setUrl(URL.createObjectURL(son));
    setEtat({ phrases });
  };

  const commencer = async () => {
    setEtat('ouverture');
    setUrl(undefined);
    setJournal([]);
    try {
      // Le bip part au toucher : après la question du navigateur, il pourrait être refusé.
      const element = new Audio(URL.createObjectURL(bip([880, ...Array<number>(41).fill(0)])));
      element.loop = true;
      fond.current = element;
      element.play().catch(() => noter('Le bip est refusé.'));
      const micro = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!monte.current) {
        for (const piste of micro.getTracks()) piste.stop();
        return;
      }
      const magneto = new MediaRecorder(micro);
      const essai: Enregistrement = {
        magneto,
        micro,
        morceaux: [],
        depart: Date.now(),
        caches: [],
      };
      enCours.current = essai;
      const [piste] = micro.getAudioTracks();
      piste.addEventListener('mute', () => noter('Le téléphone coupe le micro.'));
      piste.addEventListener('unmute', () => noter('Le téléphone rend le micro.'));
      piste.addEventListener('ended', () => noter('Le téléphone reprend le micro pour de bon.'));
      magneto.addEventListener('dataavailable', ({ data }) => essai.morceaux.push(data));
      magneto.addEventListener('stop', () => void finir(essai));
      magneto.start(1000);
      noter('Micro ouvert.');
      setEtat('enregistrement');
    } catch {
      liberer();
      if (monte.current) setEtat('refus');
    }
  };

  return (
    <section>
      <h2>Essai du micro</h2>
      <p>
        Le micro entend-il encore ta voix, écran verrouillé ? L'essai dure une minute.
        L'enregistrement reste dans cette page : il n'est ni envoyé, ni gardé.
      </p>
      <ol>
        <li>Touche « Commencer », accepte le micro, puis compte à voix haute sans t'arrêter.</li>
        <li>Après dix secondes, verrouille l'écran et continue de compter trente secondes.</li>
        <li>Déverrouille, reviens ici et touche « Arrêter ».</li>
      </ol>
      {etat === 'enregistrement' ? (
        <button type="button" onClick={() => enCours.current?.magneto.stop()}>
          Arrêter
        </button>
      ) : (
        <button
          type="button"
          class="principal"
          disabled={etat === 'ouverture' || etat === 'mesure'}
          onClick={() => void commencer()}
        >
          Commencer
        </button>
      )}
      {etat === 'enregistrement' && <p role="status">Le micro écoute : compte à voix haute.</p>}
      {etat === 'mesure' && <p role="status">Mesure en cours…</p>}
      {etat === 'refus' && (
        <p class="erreur" role="alert">
          Le micro n'est pas ouvert. Autorise-le pour ce site dans les réglages du navigateur.
        </p>
      )}
      {typeof etat === 'object' && (
        <div role="status">
          <h3>Résultat</h3>
          {etat.phrases.map((texte) => (
            <p key={texte}>{texte}</p>
          ))}
        </div>
      )}
      {url !== undefined && (
        <>
          <p>Réécoute-toi : la partie écran verrouillé s'entend-elle ?</p>
          {/* biome-ignore lint/a11y/useMediaCaption: la voix de la personne, qu'elle vient de dire */}
          <audio controls src={url} />
        </>
      )}
      {journal.length > 0 && (
        <>
          <h3>Ce qui s'est passé</h3>
          <ol>
            {journal.map(({ heure, texte }, rang) => (
              <li key={rang}>
                {heure} · {texte}
              </li>
            ))}
          </ol>
        </>
      )}
      <p>
        <LienInterne vers="/">Retour à l'accueil</LienInterne>
      </p>
    </section>
  );
}
