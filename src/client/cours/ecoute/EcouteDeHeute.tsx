/*
 * La séance à écouter de « Heute » (lot E1) : sa durée, son chargement, l'écoute, puis les cartes à
 * revoir. Elle passe les cartes déjà vues, en un seul son gardé en mémoire (E1-D3, E1-D5) : elle
 * continue écran verrouillé et sans réseau.
 *
 * Deux boutons suffisent, sur l'écran verrouillé, le casque ou la page (`gestes.ts`, E1-D7). Une carte
 * jugée va au journal à son geste, au mode `ecoutee` (ADR-0019), et compte comme une carte retournée ;
 * une carte passée sans appui n'y écrit rien. La page, elle seule, reprend le dernier verdict, jusque sur
 * l'écran de fin, qui rouvre alors l'écoute en pause (U4-D11).
 *
 * À voix haute (lot E2), la séance ne prend que les cartes à réponse courte et laisse le temps de la dire :
 * le téléphone l'écoute, la juge et le dit d'un bip (`tour-de-parole.ts`). Les boutons font toujours la même chose, et corrigent.
 * Un verdict dit à voix haute se reprend comme un autre, une fois rangé ; l'écoute rouverte n'a plus le micro.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { lireLangueApprise } from '../../../domaine/cartes/phrases.js';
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
import { cartesADire, reponsesADire } from '../../../domaine/voix/dicible.js';
import { declarerSeance } from '../../seance.js';
import { MicroRefuse, type Oreille, ouvrirLOreille } from '../../voix/oreille.js';
import {
  type BilanDeLaVoix,
  commencerLesTours,
  type Moment,
  type TourDeParole,
} from '../../voix/tour-de-parole.js';
import { LigneDesCompteurs, useAnnulation } from '../annulation.js';
import { assourdirLeCours, BarreDeReponse, Enonce, useQuestionPosee } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { LigneDElement } from '../questions/LigneDElement.js';
import { formater } from '../textes-cours.js';
import { bip, NOTES_A_REVOIR, NOTES_DOUTE, NOTES_PARLE, NOTES_SU } from './bip.js';
import { ChoixDeLaVoix } from './ChoixDeLaVoix.js';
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
  /** Ce que la voix a donné, dans une séance à voix haute. */
  voix: BilanDeLaVoix | undefined;
}

/** L'écoute rouverte par l'écran de fin : l'endroit du son, en secondes, et ce que la voix avait donné. */
type Reprise = ReturnType<typeof retirerLeVerdict> & Pick<Bilan, 'voix'>;

type Etat =
  | { etape: 'choix'; souci?: Souci }
  | { etape: 'chargement'; part: number }
  | { etape: 'lecture'; seance: SeanceAEcouter; oreille?: Oreille | undefined; reprise?: Reprise }
  | { etape: 'fin'; seance: SeanceAEcouter; bilan: Bilan };

/** Pourquoi la séance ne commence pas : le texte qui le dit. */
type Souci = 'ecoute_fehler' | 'ecoute_keine' | 'voix_mikrofon' | 'voix_start' | 'voix_keine';

export function EcouteDeHeute(props: {
  /** Les éléments que « Heute » peut poser aujourd'hui. */
  posables: readonly Posable[];
  /** Ce que la journée pose de dû, dans son ordre : l'écoute commence par là (M31-D4). */
  duJour: readonly Posable[];
  fermer(): void;
}) {
  const { cours, t, etats, hasard, lireSon, enregistrer, finDeSeance } = useCours();
  // Dans un cours de langue, la voix française parle si l'un des deux côtés est en français (LG2-D7).
  const apprise = lireLangueApprise(cours.cours.langueApprise);
  const entendLeFrancais = apprise !== undefined && [apprise, cours.cours.langue].includes('fr');
  const [etat, setEtat] = useState<Etat>({ etape: 'choix' });
  const [aVoix, setAVoix] = useState(false);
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
    let oreille: Oreille | undefined;
    try {
      // Le micro d'abord : la permission se demande au geste, et un refus arrête tout.
      oreille = aVoix ? await ouvrirLOreille() : undefined;
    } catch (erreur) {
      const souci = erreur instanceof MicroRefuse ? 'voix_mikrofon' : 'voix_start';
      if (monte.current) setEtat({ etape: 'choix', souci });
      return;
    }
    // Triées avant d'être choisies : une carte vue dans ses deux sens se pose dans celui qui se dit.
    const posables = aVoix
      ? props.posables.filter(
          (p) => p.genre === 'carte' && reponsesADire(p.unite, cours.cours.langue).length > 0,
        )
      : props.posables;
    try {
      const seance = await chargerLaSeance(
        cartesAEcouter(posables, etats, hasard, props.duJour),
        minutes,
        lireSon,
        (part) => monte.current && setEtat({ etape: 'chargement', part }),
        oreille && cartesADire({ ...cours, cours: cours.cours }),
      );
      suivant =
        seance === undefined
          ? { etape: 'choix', souci: aVoix ? 'voix_keine' : 'ecoute_keine' }
          : { etape: 'lecture', seance, oreille };
    } catch {
      suivant = { etape: 'choix', souci: 'ecoute_fehler' };
    }
    // La lecture rend le micro à sa fin ; sans elle, il se rend ici.
    if (!monte.current || suivant.etape !== 'lecture') oreille?.fermer();
    if (monte.current) setEtat(suivant);
  };

  const annuler = useAnnulation(
    etat.etape === 'fin' ? etat.bilan.dernier : undefined,
    ({ rang }) => {
      if (etat.etape !== 'fin') return;
      const { seance, bilan } = etat;
      const reprise = {
        ...retirerLeVerdict(seance.reperes, rang, bilan.ecoute),
        voix: bilan.voix,
      };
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
              {t[etat.souci]}
            </p>
          )}
          <ChoixDeLaVoix voulue={aVoix} vouloir={setAVoix} />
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
          {entendLeFrancais && (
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
      const { seance, oreille, reprise } = etat;
      return (
        <Lecture
          seance={seance}
          oreille={oreille}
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
            {bilan.voix !== undefined && (
              <p class="muted">{phraseDuBilan(t.voix_bilan, bilan.voix)}</p>
            )}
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

/** Ce que l'essai doit apprendre (E2-D12) : combien de réponses jugées, et en combien de temps. */
function phraseDuBilan(modele: string, { entendus, durees }: BilanDeLaVoix): string {
  const moyenne = durees.reduce((a, b) => a + b, 0) / Math.max(1, durees.length);
  return formater(modele, {
    juges: entendus.juste + entendus.autre,
    doute: entendus.doute,
    silence: entendus.silence,
    s: (moyenne / 1000).toFixed(1),
  });
}

/** Le temps le plus long qu'un bip peut prendre : un navigateur qui le refuse n'annonce pas sa fin. */
const BIP_AU_PLUS_MS = 800;

/** Joue un bip jusqu'au bout. Un bip refusé par le navigateur ne retient rien. */
function jouer(signal: HTMLAudioElement | undefined): Promise<void> {
  return new Promise((resoudre) => {
    setTimeout(resoudre, BIP_AU_PLUS_MS);
    signal?.addEventListener('ended', () => resoudre(), { once: true });
    signal?.play()?.catch(() => resoudre());
  });
}

/** L'écoute elle-même. La quitter, par la fin, un bouton ou un autre onglet, arrête le son. */
function Lecture(props: {
  seance: SeanceAEcouter;
  /** Le micro et le juge d'une séance à voix haute ; la lecture les rend à sa fin. */
  oreille: Oreille | undefined;
  /** L'écoute rouverte par une annulation : en pause, à la réponse de la carte. */
  reprise: Reprise | undefined;
  titre: string;
  juger(rang: number, juste: boolean): Promise<boolean>;
  finir(bilan: Bilan): void;
}) {
  const { cartes, reperes, son, aDire } = props.seance;
  const { oreille } = props;
  const { t } = useCours();
  useQuestionPosee();
  const audio = useRef<HTMLAudioElement>(null);
  const bips = useRef<Record<'su' | 'aRevoir' | 'parle' | 'doute', HTMLAudioElement> | null>(null);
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
  const [moment, setMoment] = useState<Moment>('question');
  const tours = useRef<TourDeParole | undefined>(undefined);
  const voix = useRef(props.reprise?.voix);
  const [micro, setMicro] = useState(oreille !== undefined);

  useEffect(() => {
    const adresses = [
      son,
      ...[NOTES_SU, NOTES_A_REVOIR, NOTES_PARLE, NOTES_DOUTE].map((notes) => bip(notes)),
    ].map((b) => URL.createObjectURL(b));
    const [su, aRevoir, parle, doute] = adresses.slice(1).map((adresse) => new Audio(adresse));
    bips.current = { su, aRevoir, parle, doute };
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

  const offrir = (verdict: DernierVerdict | undefined) => {
    dernier.current = verdict;
    setOffre(verdict);
  };

  const ranger = (rang: number, juste: boolean) => {
    const rangee = props.juger(rang, juste);
    rangement.current = rangee;
    offrir({ rang, rangee });
  };

  useEffect(() => {
    if (oreille === undefined) return undefined;
    const position = () => audio.current?.currentTime ?? 0;
    tours.current = commencerLesTours({
      reperes,
      aDire,
      oreille,
      position,
      donnerLaParole: () => jouer(bips.current?.parle),
      allerA: (ou) => {
        if (audio.current !== null) audio.current.currentTime = ou;
      },
      montrer: (vu, rang) => {
        setMoment(vu);
        // La dernière réponse est désormais celle-ci : un bouton la corrige, et elle s'annule une fois rangée.
        // Une annulation qui se range garde la sienne : sans elle, le verdict retiré resterait à l'écran.
        const neuve = rang !== undefined && !ecoute.current.verdicts.has(rang);
        const jugee = vu === 'juste' || vu === 'autre';
        if (jugee && neuve && !annuler.enCours()) offrir(undefined);
        const signal = { juste: 'su', autre: 'aRevoir', doute: 'doute', silence: 'doute' } as const;
        if (vu in signal) void jouer(bips.current?.[signal[vu as keyof typeof signal]]);
      },
      ranger: (rang, juste) => {
        const { verdicts, touchee } = ecoute.current;
        // Une carte ne se juge qu'une fois par séance, même réentendue en reculant le son.
        if (verdicts.has(rang)) return;
        ecoute.current = { verdicts: new Map(verdicts).set(rang, juste), touchee };
        ranger(rang, juste);
      },
    });
    return () => oreille.fermer();
  }, [oreille]);

  const suivre = (position: number) => {
    const ou = tours.current?.avancer(position);
    if (ou !== undefined && audio.current !== null) audio.current.currentTime = ou;
    const ici = ouEnEst(reperes, position);
    setEndroit((avant) => (avant.rang === ici.rang && avant.reponse === ici.reponse ? avant : ici));
  };

  // La synchronisation part une fois la dernière réponse rangée.
  const finir = () => {
    audio.current?.pause();
    if (tours.current !== undefined && !annuler.enCours()) {
      voix.current = tours.current.finir();
      tours.current = undefined;
      oreille?.fermer();
      setMicro(false);
    }
    // Une annulation se range, ou se demande avant que le verdict le soit : elle passe d'abord. Rangée,
    // elle ramène à la réponse ; refusée, l'écoute finit.
    void rangement.current.then(() => {
      finRetenue.current = annuler.enCours();
      if (finRetenue.current) return;
      props.finir({ ecoute: ecoute.current, dernier: dernier.current, voix: voix.current });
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
      finRetenue.current = false;
      offrir(undefined);
      // Redite à voix haute, la carte aurait un second verdict en attente, qui se rangerait seul.
      tours.current?.corriger(rang);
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
      tours.current?.corriger(rang);
      ranger(rang, juste);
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
        <button type="button" class="ghost" onClick={finir}>
          {t.ecoute_beenden}
        </button>
      </div>
      <div class="card">
        <Enonce unite={unite} avecChapitre />
        {endroit.reponse && <span class="back">{unite.reponse}</span>}
        {moment !== 'question' && (
          <p class="muted" role="status">
            {t[`voix_${moment}`]}
          </p>
        )}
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
      <p class="muted">{micro ? t.voix_tasten : t.ecoute_tasten}</p>
    </section>
  );
}
