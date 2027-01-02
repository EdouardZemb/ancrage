/*
 * Une série de notes tirées (lot MU2) : une note à la fois sur la portée, sept noms à toucher, pendant
 * la durée qu'écrit la carte. Le temps se lit sur l'horloge monotone de la page, jamais au compte des
 * battements (MU2-D5). La série en cours ne vit que dans ce composant : quittée, elle n'écrit rien
 * (MU2-D10). Finie, elle rend son bilan, que la séance range et garde.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { vitessesDeLaCarte } from '../../../domaine/journal/evenement.js';
import type { Lettre, NoteEcrite } from '../../../domaine/musique/notation.js';
import {
  alterationDite,
  bilanDeSerie,
  cleDeNote,
  extraitDeLaNote,
  lireTirage,
  noteSuivante,
  vitessesRetenues,
} from '../../../domaine/musique/tirage.js';
import { useBlocDeQuestion } from '../bloc-de-question.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';
import { Portee } from './Portee.js';

/** Le bilan d'une série finie, tel que la séance le garde. */
export interface BilanGarde {
  /** En notes justes par minute. */
  vitesse: number;
  /** La part de justes, en pour cent. */
  taux: number;
  juste: boolean;
  /** La vitesse de la série d'avant ; absente à la première. */
  avant?: number;
}

interface SerieEnCours {
  note: NoteEcrite;
  justes: number;
  repondues: number;
  /** Les notes manquées, par leur `cleDeNote`. */
  manquees: readonly string[];
  /** La note d'avant, telle qu'on la dit après la réponse (MU2-D3). */
  dite: { nom: string; juste: boolean } | null;
}

const LETTRES: readonly Lettre[] = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
/** Le rythme auquel l'écran relit l'horloge, en millisecondes : il ne mesure rien. */
const BATTEMENT = 200;

export function SerieDeNotes({
  unite,
  bilan,
  onFinie,
  onSuivante,
  horloge = () => performance.now(),
}: {
  unite: UniteDeCarte;
  /** Le bilan de la série finie, gardé par la séance ; `null` tant qu'elle n'est pas finie. */
  bilan: BilanGarde | null;
  onFinie(bilan: BilanGarde): void;
  onSuivante(): void;
  /** L'horloge monotone de la page, en millisecondes. */
  horloge?: () => number;
}) {
  const { t, evenements, hasard, notesManquees } = useCours();
  const ecrit = unite.musique?.tirage;
  // Le minuteur finit la série bien après le rendu qui l'a lancé : il lit la séance et le journal du moment.
  const duMoment = useRef({ onFinie, evenements });
  duMoment.current = { onFinie, evenements };
  const lu = useMemo(() => (ecrit === undefined ? undefined : lireTirage(ecrit)), [unite.id]);
  const [serie, setSerie] = useState<SerieEnCours | null>(null);
  const [reste, setReste] = useState(0);
  const [quittee, setQuittee] = useState(false);
  const [illisible, setIllisible] = useState(false);
  // Le temps ne part qu'à la première note dessinée : une gravure lente ne le mange pas.
  const partie = useRef(false);
  // L'intervalle et les écouteurs lisent la série du moment, pas celle de leur rendu.
  const courante = useRef<SerieEnCours | null>(null);
  const debut = useRef(0);
  const dernier = useRef(0);
  const pesees = useRef<ReadonlySet<string>>(new Set());
  const poser = (suite: SerieEnCours | null) => {
    courante.current = suite;
    setSerie(suite);
  };

  useEffect(() => {
    let parti = false;
    void notesManquees.lire(unite.id).then((notes) => {
      if (!parti) pesees.current = new Set(notes);
    });
    return () => {
      parti = true;
    };
  }, [unite.id]);

  // Chaque moment de la série se place dans l'écran : les sept noms ne restent pas sous son bord.
  const phase = bilan !== null ? 'bilan' : serie === null ? 'prete' : 'en-cours';
  const bloc = useBlocDeQuestion(unite.id, phase);

  const tirage = lu?.ok === true ? lu.tirage : undefined;
  const limite = (tirage?.secondes ?? 0) * 1000;
  /** Le temps écoulé : un instant qui recule ne compte pas. */
  const ecoule = () => {
    dernier.current = Math.max(dernier.current, horloge());
    return dernier.current - debut.current;
  };
  const finir = (finie: SerieEnCours) => {
    if (tirage === undefined) return;
    poser(null);
    const { vitesse, juste } = bilanDeSerie({
      justes: finie.justes,
      repondues: finie.repondues,
      secondes: tirage.secondes,
      seuil: tirage.seuil,
    });
    void notesManquees.garder(unite.id, finie.manquees);
    const avant = vitessesRetenues(
      vitessesDeLaCarte(duMoment.current.evenements, unite.id),
    )?.derniere;
    duMoment.current.onFinie({
      vitesse,
      // Vers le bas, en entiers : 89,7 % ne s'affiche pas « 90 % » sous un verdict qui en demande 90, et
      // 29 sur 50 font bien 58.
      taux: finie.repondues === 0 ? 0 : Math.floor((finie.justes * 100) / finie.repondues),
      juste,
      ...(avant === undefined ? {} : { avant }),
    });
  };

  const enCours = serie !== null;
  useEffect(() => {
    if (!enCours) return;
    const battre = () => {
      const finie = courante.current;
      if (finie === null || !partie.current) return;
      const passe = ecoule();
      if (passe >= limite) finir(finie);
      else setReste(Math.ceil((limite - passe) / 1000));
    };
    const quitter = () => {
      if (courante.current === null) return;
      poser(null);
      setQuittee(true);
    };
    const cacher = () => {
      if (document.visibilityState === 'hidden') quitter();
    };
    const minuteur = setInterval(battre, BATTEMENT);
    document.addEventListener('visibilitychange', cacher);
    window.addEventListener('pagehide', quitter);
    return () => {
      clearInterval(minuteur);
      document.removeEventListener('visibilitychange', cacher);
      window.removeEventListener('pagehide', quitter);
    };
  }, [enCours]);

  if (tirage === undefined || ecrit === undefined) return <p class="muted">{t.musique_echec}</p>;

  const nomDit = (note: NoteEcrite): string => {
    const alteration = alterationDite(note.lettre, tirage.armure);
    const noms =
      alteration === 1 ? t.serie_noms_diese : alteration === -1 ? t.serie_noms_bemol : t.serie_noms;
    return noms.split('|')[LETTRES.indexOf(note.lettre)];
  };
  const commencer = () => {
    partie.current = false;
    debut.current = horloge();
    dernier.current = debut.current;
    setQuittee(false);
    setIllisible(false);
    setReste(tirage.secondes);
    poser({
      note: noteSuivante(tirage.degres, undefined, pesees.current, hasard),
      justes: 0,
      repondues: 0,
      manquees: [],
      dite: null,
    });
  };
  /** La portée répond : dessinée, le temps part ; impossible à dessiner, la série s'arrête sans rien écrire. */
  const portee = (etat: 'dessinee' | 'echec') => {
    if (courante.current === null) return;
    if (etat === 'echec') {
      poser(null);
      setIllisible(true);
    } else if (!partie.current) {
      partie.current = true;
      debut.current = horloge();
      dernier.current = debut.current;
    }
  };
  const repondre = (lettre: Lettre) => {
    const avant = courante.current;
    if (avant === null || !partie.current) return;
    // La note encore à l'écran quand le temps s'arrête ne compte pas.
    if (ecoule() >= limite) {
      finir(avant);
      return;
    }
    const juste = lettre === avant.note.lettre;
    poser({
      note: noteSuivante(tirage.degres, avant.note, pesees.current, hasard),
      justes: avant.justes + (juste ? 1 : 0),
      repondues: avant.repondues + 1,
      manquees: juste ? avant.manquees : [...avant.manquees, cleDeNote(avant.note)],
      dite: { nom: nomDit(avant.note), juste },
    });
  };

  if (bilan !== null) {
    const ecart = bilan.avant === undefined ? undefined : bilan.vitesse - bilan.avant;
    return (
      <div class="bloc-question" ref={bloc}>
        <div class="card serie" data-phase="bilan">
          <p class="serie-vitesse">{formater(t.serie_vitesse, { vitesse: bilan.vitesse })}</p>
          <p>{formater(t.serie_taux, { taux: bilan.taux })}</p>
          <p class={bilan.juste ? 'verdict ok' : 'verdict ko'}>
            {formater(bilan.juste ? t.serie_reussie : t.serie_manquee, { seuil: tirage.seuil })}
          </p>
          {ecart !== undefined && (
            <p class="muted">
              {ecart === 0
                ? t.serie_ecart_egal
                : formater(ecart > 0 ? t.serie_ecart_plus : t.serie_ecart_moins, {
                    n: Math.abs(ecart),
                  })}
            </p>
          )}
          <button type="button" class="primary" onClick={onSuivante}>
            {t.suivante}
          </button>
        </div>
      </div>
    );
  }

  if (serie === null) {
    return (
      <div class="bloc-question" ref={bloc}>
        <div class="card serie" data-phase="prete">
          <p>
            <b>{unite.question}</b>
          </p>
          <p>{unite.reponse}</p>
          <p class="muted">
            {formater(t.serie_consigne, { secondes: tirage.secondes, seuil: tirage.seuil })}
          </p>
          {quittee && <p class="verdict near">{t.serie_quittee}</p>}
          {illisible && <p class="verdict near">{t.musique_echec}</p>}
          <button type="button" class="primary" onClick={commencer}>
            {t.serie_commencer}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div class="bloc-question" ref={bloc}>
      <div class="card serie" data-phase="en-cours">
        <p class="serie-reste">{formater(t.serie_reste, { n: reste })}</p>
        <Portee extrait={extraitDeLaNote(ecrit, serie.note)} nom={t.serie_note} onEtat={portee} />
        <p class="serie-dite" aria-live="polite">
          {serie.dite !== null &&
            formater(serie.dite.juste ? t.serie_dite_juste : t.serie_dite_fausse, {
              nom: serie.dite.nom,
            })}
        </p>
        <fieldset class="serie-noms">
          <legend class="muted">{t.serie_noms_titre}</legend>
          {t.serie_noms.split('|').map((nom, i) => (
            <button type="button" key={LETTRES[i]} onClick={() => repondre(LETTRES[i])}>
              {nom}
            </button>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
