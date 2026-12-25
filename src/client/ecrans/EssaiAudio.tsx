import { useEffect, useRef, useState } from 'preact/hooks';
import { LienInterne } from '../composants.js';
import { declarerSeance } from '../seance.js';

/*
 * L'écran de l'essai audio, à l'adresse /essai-audio (EdouardZemb/ancrage-donnees#301) : un outil du
 * responsable, en français, qui dit si une séance à écouter tient écran verrouillé et sans réseau
 * dans l'application installée. Le pied de page n'y renvoie que sur le staging. Il est jetable : il
 * part avec la réponse à l'essai, son fichier son compris.
 *
 * La séance est un seul fichier, silences compris, gardé en mémoire : enchaîner deux fichiers écran
 * verrouillé est fragile sur iPhone. Elle dit dix cartes du cours d'exemple, avec la voix libre
 * Thorsten (CC0). L'écran n'écrit rien sur l'appareil et n'envoie rien.
 */

export const ADRESSE_DU_SON = '/essai-audio.mp3';

/** Le début de chaque carte dans le fichier, en secondes. */
export const DEBUTS = [0, 11.5, 23, 34.6, 46.4, 57, 68.2, 78, 87.9, 99.4] as const;

/** En deçà de ce délai, « précédent » va à la carte d'avant ; au-delà, il reprend la carte. */
const REPRISE_S = 2;

/** Le rang, depuis 0, de la carte que l'on entend à `position`. */
export function carteA(position: number): number {
  return Math.max(
    0,
    DEBUTS.findLastIndex((debut) => debut <= position),
  );
}

/** Où mène « carte suivante » ; `undefined` à la dernière. */
export function debutSuivant(position: number): number | undefined {
  return DEBUTS[carteA(position) + 1];
}

/** Où mène « carte précédente ». */
export function debutPrecedent(position: number): number {
  const carte = carteA(position);
  return position - DEBUTS[carte] < REPRISE_S ? DEBUTS[Math.max(0, carte - 1)] : DEBUTS[carte];
}

type Etat = 'chargement' | 'erreur' | { url: string };

const secondes = (duree: number): string => `${Math.round(duree)} s`;

export function EssaiAudio() {
  const [son, setSon] = useState<Etat>('chargement');
  const [carte, setCarte] = useState(0);
  const [journal, setJournal] = useState<readonly { heure: string; texte: string }[]>([]);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let actif = true;
    let url: string | undefined;
    void (async () => {
      try {
        const reponse = await fetch(ADRESSE_DU_SON);
        if (!reponse.ok) throw new Error(`son : ${reponse.status}`);
        const contenu = await reponse.blob();
        if (!actif) return;
        url = URL.createObjectURL(contenu);
        setSon({ url });
      } catch {
        if (actif) setSon('erreur');
      }
    })();
    return () => {
      actif = false;
      if (url !== undefined) URL.revokeObjectURL(url);
    };
  }, []);

  // Une mise à jour de l'application ne recharge pas la page pendant l'essai (2a-D4).
  useEffect(() => declarerSeance(() => 'retenue'), []);

  const noter = (texte: string) =>
    setJournal((avant) => [...avant, { heure: new Date().toLocaleTimeString('fr-FR'), texte }]);

  // Ce que le son a fait pendant que l'écran était éteint ou l'application en arrière-plan.
  useEffect(() => {
    let depart: { instant: number; position: number; jouait: boolean } | undefined;
    const surVisibilite = () => {
      const element = audio.current;
      if (element === null) return;
      if (document.visibilityState === 'hidden') {
        depart = {
          instant: Date.now(),
          position: element.currentTime,
          jouait: !element.paused,
        };
        return;
      }
      if (depart?.jouait) {
        const absence = secondes((Date.now() - depart.instant) / 1000);
        const avance = secondes(element.currentTime - depart.position);
        noter(`Écran caché ${absence} : le son a avancé de ${avance}.`);
      }
      depart = undefined;
    };
    const horsLigne = () => noter('Réseau coupé.');
    document.addEventListener('visibilitychange', surVisibilite);
    window.addEventListener('offline', horsLigne);
    return () => {
      document.removeEventListener('visibilitychange', surVisibilite);
      window.removeEventListener('offline', horsLigne);
    };
  }, []);

  const allerA = (position: number | undefined) => {
    if (audio.current !== null && position !== undefined) audio.current.currentTime = position;
  };
  const suivante = () => allerA(debutSuivant(audio.current?.currentTime ?? 0));
  const precedente = () => allerA(debutPrecedent(audio.current?.currentTime ?? 0));

  /** À chaque reprise : iOS ignore des commandes posées avant que le son ne joue. */
  const poserLesCommandes = () => {
    noter('Lecture.');
    if (!('mediaSession' in navigator)) return;
    const { mediaSession } = navigator;
    mediaSession.metadata = new MediaMetadata({ title: 'Essai audio', artist: 'ancrage' });
    mediaSession.setActionHandler('nexttrack', () => {
      noter('Bouton « suivant » reçu.');
      suivante();
    });
    mediaSession.setActionHandler('previoustrack', () => {
      noter('Bouton « précédent » reçu.');
      precedente();
    });
  };
  useEffect(
    () => () => {
      if (!('mediaSession' in navigator)) return;
      navigator.mediaSession.setActionHandler('nexttrack', null);
      navigator.mediaSession.setActionHandler('previoustrack', null);
      navigator.mediaSession.metadata = null;
    },
    [],
  );

  return (
    <section>
      <h2>Essai audio</h2>
      <p>
        Dix cartes du cours d'exemple, en allemand : la question, quatre secondes de silence, puis
        la réponse, deux fois. Moins de deux minutes en tout. Rien n'est enregistré.
      </p>
      {son === 'chargement' && <p role="status">Chargement du son…</p>}
      {son === 'erreur' && (
        <p class="erreur" role="alert">
          Le son n'a pas pu être chargé. Rouvre cette page avec du réseau.
        </p>
      )}
      {typeof son === 'object' && (
        <>
          <p role="status">Son chargé : tu peux couper le réseau.</p>
          {/* biome-ignore lint/a11y/useMediaCaption: un essai du son lui-même, sans sous-titres */}
          <audio
            ref={audio}
            controls
            src={son.url}
            onPlaying={poserLesCommandes}
            onPause={() => noter('Pause.')}
            onEnded={() => noter('Fin de la séance.')}
            onTimeUpdate={(e) => setCarte(carteA(e.currentTarget.currentTime))}
          />
          <p>
            Carte {carte + 1} sur {DEBUTS.length}
          </p>
          <p>
            <button type="button" class="secondaire" onClick={precedente}>
              Carte précédente
            </button>{' '}
            <button type="button" class="secondaire" onClick={suivante}>
              Carte suivante
            </button>
          </p>
        </>
      )}
      <h3>Ce qui s'est passé</h3>
      <ol>
        {journal.map(({ heure, texte }, rang) => (
          <li key={rang}>
            {heure} · {texte}
          </li>
        ))}
      </ol>
      <p>
        <LienInterne vers="/">Retour à l'accueil</LienInterne>
      </p>
    </section>
  );
}
