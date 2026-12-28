/*
 * La séance à écouter de « Heute » (lot E1) : sa durée, son chargement, l'écoute, puis les cartes à
 * revoir. Elle passe les cartes déjà vues, en un seul son gardé en mémoire (E1-D3, E1-D5) : elle
 * continue écran verrouillé et sans réseau.
 *
 * Deux boutons suffisent, sur l'écran verrouillé, le casque ou la page (`gestes.ts`, E1-D7). Une carte
 * jugée va au journal à son geste, au mode `ecoutee` (ADR-0019), et compte comme une carte retournée ;
 * une carte passée sans appui n'y écrit rien. La page, elle seule, reprend le dernier verdict, jusque sur
 * l'écran de fin, qui rouvre alors l'écoute en pause (U4-D11).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  appuyer,
  type Bouton,
  ECOUTE_NEUVE,
  type Ecoute,
  ouEnEst,
  retirerLeVerdict,
} from '../../../domaine/ecoute/gestes.js';
import { cartesAEcouter, DUREES } from '../../../domaine/ecoute/seance.js';
import { MODE_ECOUTEE } from '../../../domaine/journal/evenement.js';
import type { Posable } from '../../../domaine/seances/heute.js';
import { declarerSeance } from '../../seance.js';
import { LigneDesCompteurs, useAnnulation } from '../annulation.js';
import { assourdirLeCours, BarreDeReponse, Enonce, useQuestionPosee } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { LigneDElement } from '../questions/LigneDElement.js';
import { formater } from '../textes-cours.js';
import { bip, NOTES_A_REVOIR, NOTES_SU } from './bip.js';
import { chargerLaSeance, type SeanceAEcouter } from './charger.js';

/** Le dernier verdict, qui peut encore s'annuler : sa carte, et la promesse de son rangement. */
interface DernierVerdict {
  rang: number;
  rangee: Promise<boolean>;
}

/** Ce que rend une écoute finie, et de quoi la rouvrir à la réponse de la carte annulée. */
interface Bilan {
  ecoute: Ecoute;
  dernier: DernierVerdict | undefined;
}

/** L'écoute rouverte par l'écran de fin, et l'endroit du son, en secondes. */
type Reprise = ReturnType<typeof retirerLeVerdict>;

type Etat =
  | { etape: 'choix'; souci?: 'reseau' | 'aucune' }
  | { etape: 'chargement'; part: number }
  | { etape: 'lecture'; seance: SeanceAEcouter; reprise?: Reprise }
  | { etape: 'fin'; seance: SeanceAEcouter; bilan: Bilan };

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

  const annuler = useAnnulation(
    etat.etape === 'fin' ? etat.bilan.dernier : undefined,
    ({ rang }) => {
      if (etat.etape !== 'fin') return;
      const { seance, bilan } = etat;
      const reprise = retirerLeVerdict(seance.reperes, rang, bilan.ecoute);
      setEtat({ etape: 'lecture', seance, reprise });
    },
  );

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
      const { seance, reprise } = etat;
      return (
        <Lecture
          seance={seance}
          reprise={reprise}
          titre={cours.cours.titre}
          juger={(rang, juste) => enregistrer(seance.cartes[rang].id, juste, MODE_ECOUTEE)}
          finir={(bilan) => {
            setEtat({ etape: 'fin', seance, bilan });
            // L'écran de fin arrive sous le doigt : un second toucher n'y annule rien.
            assourdirLeCours();
            if (bilan.ecoute.verdicts.size > 0) finDeSeance();
          }}
        />
      );
    }
    case 'fin': {
      const { seance, bilan } = etat;
      const { verdicts } = bilan.ecoute;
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
            {annuler.bouton}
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
  /** L'écoute rouverte par une annulation : en pause, à la réponse de la carte. */
  reprise: Reprise | undefined;
  titre: string;
  juger(rang: number, juste: boolean): Promise<boolean>;
  finir(bilan: Bilan): void;
}) {
  const { cartes, reperes, son } = props.seance;
  const { t } = useCours();
  useQuestionPosee();
  const audio = useRef<HTMLAudioElement>(null);
  const bips = useRef<{ su: HTMLAudioElement; aRevoir: HTMLAudioElement } | null>(null);
  // Les gestes de l'écran verrouillé lisent toujours le dernier état : il n'est pas dans le rendu.
  const ecoute = useRef<Ecoute>(props.reprise?.ecoute ?? ECOUTE_NEUVE);
  const rangement = useRef<Promise<boolean>>(Promise.resolve(true));
  // Rouverte, l'écoute a un endroit avant que le son, rechargé, n'en accepte un.
  const aPlacer = useRef(props.reprise?.vers);
  const [url, setUrl] = useState<string>();
  // Gardé à part du rendu, pour l'écran verrouillé, et dans le rendu, pour le bouton de la page.
  const dernier = useRef<DernierVerdict | undefined>(undefined);
  /** La fin demandée pendant qu'une annulation se range. */
  const finRetenue = useRef(false);
  const [offre, setOffre] = useState<DernierVerdict>();
  const [endroit, setEndroit] = useState(() => ouEnEst(reperes, props.reprise?.vers ?? 0));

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
    // Une annulation se range, ou se demande avant que le verdict le soit : elle passe d'abord. Rangée,
    // elle ramène à la réponse ; refusée, l'écoute finit.
    void rangement.current.then(() => {
      finRetenue.current = annuler.enCours();
      if (!finRetenue.current) props.finir({ ecoute: ecoute.current, dernier: dernier.current });
    });
  };

  const allerA = (vers: number) => {
    if (aPlacer.current !== undefined) aPlacer.current = vers;
    else if (audio.current !== null) audio.current.currentTime = vers;
    suivre(vers);
  };

  const annuler = useAnnulation(
    offre,
    ({ rang }) => {
      const { ecoute: sansVerdict, vers } = retirerLeVerdict(reperes, rang, ecoute.current);
      ecoute.current = sansVerdict;
      dernier.current = undefined;
      finRetenue.current = false;
      setOffre(undefined);
      allerA(vers);
    },
    () => {
      if (finRetenue.current) finir();
    },
  );

  const presser = (bouton: Bouton) => {
    const element = audio.current;
    if (element === null || annuler.enCours()) return;
    const geste = appuyer(reperes, aPlacer.current ?? element.currentTime, bouton, ecoute.current);
    ecoute.current = geste.ecoute;
    if (geste.jugee !== undefined) {
      const { rang, juste } = geste.jugee;
      const rangee = props.juger(rang, juste);
      rangement.current = rangee;
      dernier.current = { rang, rangee };
      setOffre(dernier.current);
      const signal = juste ? bips.current?.su : bips.current?.aRevoir;
      // Un bip refusé par le navigateur ne change rien au geste.
      signal?.play()?.catch(() => undefined);
    }
    if (geste.vers === reperes[reperes.length - 1].fin) {
      finir();
      return;
    }
    allerA(geste.vers);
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
      <div class="controls ligne-d-ecoute">
        <LigneDesCompteurs bouton={annuler.bouton}>
          <span class="progressline">
            {formater(t.ecoute_karte, { i: endroit.rang + 1, n: cartes.length })}
          </span>
        </LigneDesCompteurs>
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
        autoplay={props.reprise === undefined}
        src={url}
        onLoadedMetadata={(e) => {
          if (aPlacer.current === undefined) return;
          e.currentTarget.currentTime = aPlacer.current;
          aPlacer.current = undefined;
        }}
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
