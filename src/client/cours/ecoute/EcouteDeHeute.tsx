/*
 * La séance à écouter de « Heute » (lot E1) : sa durée, son chargement, l'écoute, puis les cartes à
 * revoir. Elle passe les cartes déjà vues, en un seul son gardé en mémoire (E1-D3, E1-D5) : elle
 * continue écran verrouillé et sans réseau.
 *
 * Deux boutons suffisent, sur l'écran verrouillé, le casque ou la page (`gestes.ts`, E1-D7). Une carte
 * jugée va au journal à son geste, au mode `ecoutee` (ADR-0019), et compte comme une carte retournée ;
 * une carte passée sans appui n'y écrit rien.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { lireLangueApprise } from '../../../domaine/cartes/phrases.js';
import {
  appuyer,
  type Bouton,
  ECOUTE_NEUVE,
  type Ecoute,
  ouEnEst,
} from '../../../domaine/ecoute/gestes.js';
import { cartesAEcouter, DUREES } from '../../../domaine/ecoute/seance.js';
import { MODE_ECOUTEE } from '../../../domaine/journal/evenement.js';
import type { Posable } from '../../../domaine/seances/heute.js';
import { declarerSeance } from '../../seance.js';
import { BarreDeReponse, Enonce, useQuestionPosee } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { LigneDElement } from '../questions/LigneDElement.js';
import { formater } from '../textes-cours.js';
import { bip, NOTES_A_REVOIR, NOTES_SU } from './bip.js';
import { chargerLaSeance, type SeanceAEcouter } from './charger.js';

type Etat =
  | { etape: 'choix'; souci?: 'reseau' | 'aucune' }
  | { etape: 'chargement'; part: number }
  | { etape: 'lecture'; seance: SeanceAEcouter }
  | { etape: 'fin'; seance: SeanceAEcouter; verdicts: ReadonlyMap<number, boolean> };

export function EcouteDeHeute(props: {
  /** Les éléments que « Heute » peut poser aujourd'hui. */
  posables: readonly Posable[];
  fermer(): void;
}) {
  const { cours, t, etats, hasard, lireSon, enregistrer, finDeSeance } = useCours();
  const [etat, setEtat] = useState<Etat>({ etape: 'choix' });
  const monte = useRef(true);
  useEffect(
    () => () => {
      monte.current = false;
    },
    [],
  );

  const charger = async (minutes: number) => {
    setEtat({ etape: 'chargement', part: 0 });
    let suivant: Etat;
    try {
      const seance = await chargerLaSeance(
        cartesAEcouter(props.posables, etats, hasard),
        minutes,
        lireSon,
        (part) => monte.current && setEtat({ etape: 'chargement', part }),
      );
      suivant =
        seance === undefined ? { etape: 'choix', souci: 'aucune' } : { etape: 'lecture', seance };
    } catch {
      suivant = { etape: 'choix', souci: 'reseau' };
    }
    if (monte.current) setEtat(suivant);
  };

  const retour = (
    <button type="button" class="ghost" onClick={props.fermer}>
      {t.ecoute_zurueck}
    </button>
  );

  switch (etat.etape) {
    case 'choix':
      return (
        <section>
          <h2>{t.ecoute_titre}</h2>
          <p>{t.ecoute_erklaerung}</p>
          {etat.souci !== undefined && (
            <p class="erreur" role="alert">
              {etat.souci === 'reseau' ? t.ecoute_fehler : t.ecoute_keine}
            </p>
          )}
          <p>{t.ecoute_wie_lange}</p>
          <div class="controls">
            {DUREES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                class="primary"
                onClick={() => void charger(minutes)}
              >
                {formater(t.ecoute_minuten, { n: minutes })}
              </button>
            ))}
          </div>
          <div class="controls">{retour}</div>
          {lireLangueApprise(cours.cours.langueApprise) !== undefined && (
            <p class="muted">
              {t.ecoute_voix}{' '}
              <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer">
                CC BY 4.0
              </a>
            </p>
          )}
        </section>
      );
    case 'chargement':
      return (
        <section>
          <h2>{t.ecoute_titre}</h2>
          <p role="status">{formater(t.ecoute_laden, { n: Math.round(etat.part * 100) })}</p>
          <div class="controls">{retour}</div>
        </section>
      );
    case 'lecture': {
      const { seance } = etat;
      return (
        <Lecture
          seance={seance}
          titre={cours.cours.titre}
          juger={(rang, juste) => enregistrer(seance.cartes[rang].id, juste, MODE_ECOUTEE)}
          finir={(verdicts) => {
            setEtat({ etape: 'fin', seance, verdicts });
            if (verdicts.size > 0) finDeSeance();
          }}
        />
      );
    }
    case 'fin': {
      const { seance, verdicts } = etat;
      const aRevoir = seance.cartes.filter((_, rang) => verdicts.get(rang) === false);
      return (
        <section>
          <div class="done">
            <h2>{t.ecoute_fin}</h2>
            <p class="muted">
              {verdicts.size === 0
                ? t.ecoute_nichts
                : formater(t.ecoute_bilan, {
                    su: verdicts.size - aRevoir.length,
                    revoir: aRevoir.length,
                  })}
            </p>
            <div class="controls">
              <button type="button" class="primary" onClick={props.fermer}>
                {t.ecoute_zurueck}
              </button>
            </div>
          </div>
          {aRevoir.length > 0 && (
            <>
              <h3>{t.ecoute_revoir}</h3>
              <ul class="rebelles">
                {aRevoir.map((carte) => (
                  <LigneDElement key={carte.id} posable={carte} />
                ))}
              </ul>
            </>
          )}
        </section>
      );
    }
  }
}

/** L'écoute elle-même. La quitter, par la fin, un bouton ou un autre onglet, arrête le son. */
function Lecture(props: {
  seance: SeanceAEcouter;
  titre: string;
  juger(rang: number, juste: boolean): Promise<boolean>;
  finir(verdicts: ReadonlyMap<number, boolean>): void;
}) {
  const { cartes, reperes, son } = props.seance;
  const { t } = useCours();
  useQuestionPosee();
  const audio = useRef<HTMLAudioElement>(null);
  const bips = useRef<{ su: HTMLAudioElement; aRevoir: HTMLAudioElement } | null>(null);
  // Les gestes de l'écran verrouillé lisent toujours le dernier état : il n'est pas dans le rendu.
  const ecoute = useRef<Ecoute>(ECOUTE_NEUVE);
  const rangement = useRef<Promise<boolean>>(Promise.resolve(true));
  const [url, setUrl] = useState<string>();
  const [endroit, setEndroit] = useState({ rang: 0, reponse: false });

  useEffect(() => {
    const adresses = [son, bip(NOTES_SU), bip(NOTES_A_REVOIR)].map((b) => URL.createObjectURL(b));
    bips.current = { su: new Audio(adresses[1]), aRevoir: new Audio(adresses[2]) };
    setUrl(adresses[0]);
    return () => {
      for (const adresse of adresses) URL.revokeObjectURL(adresse);
    };
  }, [son]);

  // Une mise à jour de l'application ne recharge pas la page pendant l'écoute (2a-D4).
  useEffect(() => declarerSeance(() => 'retenue'), []);

  useEffect(
    () => () => {
      if (!('mediaSession' in navigator)) return;
      navigator.mediaSession.setActionHandler('nexttrack', null);
      navigator.mediaSession.setActionHandler('previoustrack', null);
      navigator.mediaSession.metadata = null;
    },
    [],
  );

  const suivre = (position: number) => {
    const ici = ouEnEst(reperes, position);
    setEndroit((avant) => (avant.rang === ici.rang && avant.reponse === ici.reponse ? avant : ici));
  };

  // La synchronisation part une fois la dernière réponse rangée.
  const finir = () => {
    audio.current?.pause();
    void rangement.current.then(() => props.finir(ecoute.current.verdicts));
  };

  const presser = (bouton: Bouton) => {
    const element = audio.current;
    if (element === null) return;
    const geste = appuyer(reperes, element.currentTime, bouton, ecoute.current);
    ecoute.current = geste.ecoute;
    if (geste.jugee !== undefined) {
      const { rang, juste } = geste.jugee;
      rangement.current = props.juger(rang, juste);
      const signal = juste ? bips.current?.su : bips.current?.aRevoir;
      // Un bip refusé par le navigateur ne change rien au geste.
      signal?.play()?.catch(() => undefined);
    }
    if (geste.vers === reperes[reperes.length - 1].fin) {
      finir();
      return;
    }
    element.currentTime = geste.vers;
    suivre(geste.vers);
  };

  /** À chaque reprise : iOS ignore des commandes posées avant que le son ne joue. */
  const poserLesCommandes = () => {
    if (!('mediaSession' in navigator)) return;
    const { mediaSession } = navigator;
    mediaSession.metadata = new MediaMetadata({ title: t.ecoute_titre, artist: props.titre });
    mediaSession.setActionHandler('nexttrack', () => presser('suivant'));
    mediaSession.setActionHandler('previoustrack', () => presser('precedent'));
  };

  const { unite } = cartes[endroit.rang];
  return (
    <section>
      <div class="controls">
        <span class="progressline">
          {formater(t.ecoute_karte, { i: endroit.rang + 1, n: cartes.length })}
        </span>
        <button type="button" class="small-btn" onClick={finir}>
          {t.ecoute_beenden}
        </button>
      </div>
      <div class="card">
        <Enonce unite={unite} avecChapitre />
        {endroit.reponse && <span class="back">{unite.reponse}</span>}
      </div>
      {/* Les deux boutons sont toujours là : la barre dit quand ils changent de nom (U2-D15). */}
      <BarreDeReponse contenu={endroit.reponse ? 'jugement' : 'ecoute'}>
        <div class="answer">
          <button
            type="button"
            class={endroit.reponse ? 'no' : 'neutre'}
            onClick={() => presser('precedent')}
          >
            {endroit.reponse ? t.cartes_pas_su : t.ecoute_repeter}
          </button>
          <button
            type="button"
            class={endroit.reponse ? 'yes' : 'neutre'}
            onClick={() => presser('suivant')}
          >
            {endroit.reponse ? t.cartes_su : t.ecoute_reponse}
          </button>
        </div>
      </BarreDeReponse>
      {/* biome-ignore lint/a11y/useMediaCaption: la carte affichée dit la même chose que le son */}
      <audio
        ref={audio}
        class="ecoute"
        controls
        autoplay
        src={url}
        onPlaying={poserLesCommandes}
        onEnded={finir}
        onTimeUpdate={(e) => suivre(e.currentTarget.currentTime)}
        onSeeked={(e) => suivre(e.currentTarget.currentTime)}
      />
      <p role="status">{t.ecoute_offline}</p>
      <p class="muted">{t.ecoute_tasten}</p>
    </section>
  );
}
