/*
 * Corriger une carte sans quitter sa question (ADR-0024). L'écran lit d'abord la carte au serveur, et
 * envoie ce qu'il en montrait : si quelqu'un l'a changée entre-temps, rien n'est écrasé, et les deux
 * textes se lisent (ED1-D10). Le serveur contrôle le cours corrigé ; son refus se dit ici en mots
 * simples (ED1-D11).
 *
 * Ce qui est tapé reste tant que le cours est ouvert, même la fenêtre refermée ou le réseau perdu.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { Champ, ValeursDeCarte } from '../../../domaine/corrections/champs.js';
import type { Raison, Refus } from '../../../domaine/corrections/refus.js';
import {
  changements,
  depuisSaisie,
  enTexte,
  type Manque,
  manquesDe,
  reprendre,
  type SaisieDeCarte,
  versSaisie,
} from '../../../domaine/corrections/saisie.js';
import { horodatage, jourDe } from '../../../domaine/journal/temps.js';
import { ErreurApi } from '../../api.js';
import { messageDErreur } from '../../erreurs.js';
import { textes } from '../../textes.js';
import { classeDeLaQuestion, focaliser } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { formater, formatsDuCours, langueDuCours } from '../textes-cours.js';
import {
  annulerSaCorrection,
  type CarteLue,
  corrigerLaCarte,
  lireLaCarte,
  type SaCorrection,
} from './api-correction.js';
import { FormulaireDeCarte } from './FormulaireDeCarte.js';

/** Ce qui est tapé et pas encore enregistré, avec la carte telle qu'elle se montrait. */
export interface Brouillon {
  lues: ValeursDeCarte;
  saisie: SaisieDeCarte;
}

interface Props {
  personne: string;
  /** L'unité directe de la carte. */
  carte: UniteDeCarte;
  /** Par carte ; tenus par le cours, et vidés à l'enregistrement. */
  brouillons: Map<string, Brouillon>;
  onFermer(): void;
  /** Le cours a changé au serveur. */
  onChange(): void;
}

/** Un refus à dire, du contrôle de l'écran ou de celui du serveur. */
interface RefusADire {
  champ: Champ | null;
  raison: Raison | Manque;
}

const AUCUN_REFUS: readonly RefusADire[] = [];

export function CorrigerCarte(props: Props) {
  const { t } = useCours();
  const fenetre = useRef<HTMLDialogElement>(null);
  const idTitre = useId();
  useLayoutEffect(() => {
    const noeud = fenetre.current;
    noeud?.showModal();
    // Le navigateur rend alors le focus au bouton qui l'a ouverte.
    return () => noeud?.close();
  }, []);
  return (
    <dialog class="corriger" ref={fenetre} aria-labelledby={idTitre} onClose={props.onFermer}>
      <header>
        <h2 id={idTitre}>{t.corriger_titre}</h2>
        <button type="button" class="ghost" onClick={props.onFermer}>
          {t.corriger_fermer}
        </button>
      </header>
      <Contenu {...props} />
    </dialog>
  );
}

function Contenu(props: Props) {
  const { t, cours } = useCours();
  const { personne, carte, brouillons } = props;
  const [lue, setLue] = useState<CarteLue>();
  const [saisie, setSaisie] = useState<SaisieDeCarte>();
  const [conflits, setConflits] = useState<readonly Champ[]>([]);
  const [refus, setRefus] = useState(AUCUN_REFUS);
  const [message, setMessage] = useState<{ texte: string; bon?: true }>();
  const [occupe, setOccupe] = useState(true);
  const [ouvert, setOuvert] = useState(false);
  const [memeQuestion, setMemeQuestion] = useState<boolean>();
  const [relu, setRelu] = useState(false);

  const monte = useRef(true);
  useLayoutEffect(
    () => () => {
      monte.current = false;
    },
    [],
  );

  const messageDe = (echec: unknown) =>
    messageDErreur(echec, {
      ...textes[langueDuCours(cours.cours.langue)],
      erreur_reseau: t.corriger_hors_ligne,
      erreur_introuvable: t.corriger_introuvable,
    });

  /** La carte d'aujourd'hui, sous ce que la personne a tapé. */
  const adopter = (neuve: CarteLue, tapee: Brouillon | undefined) => {
    const repris =
      tapee === undefined
        ? { saisie: versSaisie(neuve.valeurs), conflits: [] }
        : reprendre(tapee.lues, tapee.saisie, neuve.valeurs);
    setLue(neuve);
    setSaisie(repris.saisie);
    setConflits(repris.conflits);
    if (repris.conflits.some((champ) => champ !== 'recto' && champ !== 'verso')) setOuvert(true);
    garder(neuve.valeurs, repris.saisie);
  };
  const garder = (lues: ValeursDeCarte, tapee: SaisieDeCarte) => {
    if (Object.keys(changements(lues, tapee)).length === 0) brouillons.delete(carte.carte);
    else brouillons.set(carte.carte, { lues, saisie: tapee });
  };

  /** Un geste qui parle au serveur, un seul à la fois. */
  const parler = async (geste: () => Promise<void>) => {
    setOccupe(true);
    setMessage(undefined);
    setRefus(AUCUN_REFUS);
    try {
      await geste();
    } catch (echec) {
      if (monte.current) setMessage({ texte: messageDe(echec) });
    } finally {
      if (monte.current) setOccupe(false);
    }
  };
  const lire = () =>
    parler(async () => {
      const neuve = await lireLaCarte(cours.cours.id, carte.carte, personne);
      if (monte.current) adopter(neuve, brouillons.get(carte.carte));
    });
  // Une fois, à l'ouverture : la fenêtre se monte pour une carte.
  useEffect(() => {
    void lire();
  }, []);

  if (lue === undefined || saisie === undefined) {
    return message === undefined ? (
      <p>{t.corriger_chargement}</p>
    ) : (
      <>
        <p class="erreur" role="alert">
          {message.texte}
        </p>
        <button type="button" class="primary" onClick={() => void lire()}>
          {t.corriger_reessayer}
        </button>
      </>
    );
  }

  const { valeurs } = lue;
  const champs = changements(valeurs, saisie);
  const questionChangee = champs.recto !== undefined || champs.verso !== undefined;
  const aRelire =
    questionChangee &&
    ((valeurs.definition !== null && champs.definition === undefined) ||
      (valeurs.distracteurs !== null && champs.distracteurs === undefined) ||
      carte.questions !== undefined);

  const changer = (tapee: SaisieDeCarte) => {
    setSaisie(tapee);
    garder(valeurs, tapee);
    setMessage(undefined);
  };
  const refuser = (raisons: readonly RefusADire[]) => {
    setRefus(raisons);
    setMessage({ texte: t.corriger_refusee });
    if (raisons.some(({ champ }) => champ !== 'recto' && champ !== 'verso')) setOuvert(true);
  };

  const enregistrer = async () => {
    setRefus(AUCUN_REFUS);
    if (Object.keys(champs).length === 0) return setMessage({ texte: t.corriger_rien });
    const manques = manquesDe(saisie);
    if (manques.length > 0) {
      return refuser(manques.map(({ champ, manque }) => ({ champ, raison: manque })));
    }
    if (questionChangee && memeQuestion !== true) {
      return setMessage({
        texte: memeQuestion === false ? t.corriger_autre_question : t.corriger_dis_si_meme,
      });
    }
    if (aRelire && !relu) return setMessage({ texte: t.corriger_dis_si_relu });
    const envoye = brouillons.get(carte.carte);
    await parler(async () => {
      let neuve: CarteLue;
      try {
        neuve = await corrigerLaCarte(cours.cours.id, carte.carte, champs, personne);
      } catch (echec) {
        if (!(echec instanceof ErreurApi) || !monte.current) throw echec;
        if (echec.code === 'carte_changee') {
          const { valeurs: autres } = echec.corps as { valeurs: ValeursDeCarte };
          adopter({ ...lue, valeurs: autres }, { lues: valeurs, saisie });
          setMessage({ texte: t.corriger_changee });
          return;
        }
        if (echec.code !== 'correction_refusee') throw echec;
        return refuser((echec.corps as { refus: Refus[] }).refus);
      }
      // Fermée puis rouverte pendant l'envoi, la fenêtre a pu poser un autre brouillon : il reste.
      if (brouillons.get(carte.carte) === envoye) brouillons.delete(carte.carte);
      props.onChange();
      if (!monte.current) return;
      adopter(neuve, undefined);
      setMemeQuestion(undefined);
      setRelu(false);
      setMessage({ texte: t.corriger_enregistree, bon: true });
    });
  };
  const annuler = (correction: string) =>
    parler(async () => {
      const neuve = await annulerSaCorrection(cours.cours.id, correction, personne);
      props.onChange();
      if (!monte.current) return;
      adopter(neuve, { lues: valeurs, saisie });
      setMessage({ texte: t.corriger_annulee, bon: true });
    });

  const apercu = depuisSaisie(saisie);
  return (
    <form
      // Ce qui manque se dit ici, dans la langue du cours.
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!occupe) void enregistrer();
      }}
    >
      <p>{t.corriger_pour_tous}</p>
      <FormulaireDeCarte
        carte={carte}
        lues={valeurs}
        saisie={saisie}
        conflits={conflits}
        refuses={new Set(refus.map(({ champ }) => champ))}
        occupe={occupe}
        ouvert={ouvert}
        onOuvrir={setOuvert}
        onChange={changer}
        onTrancher={(champ, tapee) => {
          changer(tapee);
          setConflits(conflits.filter((c) => c !== champ));
        }}
      />
      <h3>{t.corriger_apercu}</h3>
      <div class="card">
        <span class={classeDeLaQuestion(apercu.recto)}>{apercu.recto}</span>
        <span class="back">{apercu.verso}</span>
        {apercu.aide !== null && <p class="aide">{apercu.aide}</p>}
      </div>
      {questionChangee && (
        <fieldset>
          <legend>{t.corriger_meme_question}</legend>
          {([true, false] as const).map((meme) => (
            <label class="choix" key={String(meme)}>
              <input
                type="radio"
                name="meme-question"
                checked={memeQuestion === meme}
                onChange={() => {
                  setMemeQuestion(meme);
                  setMessage(meme ? undefined : { texte: t.corriger_autre_question });
                }}
              />
              {meme ? t.corriger_oui : t.corriger_non}
            </label>
          ))}
        </fieldset>
      )}
      {aRelire && (
        <>
          <p>{t.corriger_a_relire}</p>
          {!ouvert && (
            <button type="button" class="ghost" onClick={() => setOuvert(true)}>
              {t.corriger_montrer}
            </button>
          )}
          <label class="case">
            <input
              type="checkbox"
              checked={relu}
              onChange={({ currentTarget }) => setRelu(currentTarget.checked)}
            />
            {t.corriger_relu}
          </label>
        </>
      )}
      {questionChangee && cours.cours.sons === true && <p class="muted">{t.corriger_son}</p>}
      {message !== undefined && (
        <div
          // Une nouvelle annonce remplace l'autre : le focus la suit, là où le doigt vient d'appuyer.
          key={message.texte}
          class={message.bon ? 'bon' : 'erreur'}
          role={message.bon ? 'status' : 'alert'}
          tabIndex={-1}
          ref={focaliser}
        >
          <p>{message.texte}</p>
          {refus.length > 0 && (
            <ul>
              {refus.map(({ champ, raison }) => (
                <li key={`${champ} ${raison}`}>
                  {champ === null
                    ? t[`corriger_raison_${raison}`]
                    : formater(t.corriger_un_refus, {
                        champ: t[`corriger_champ_${champ}`],
                        raison: t[`corriger_raison_${raison}`],
                      })}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <button type="submit" class="primary" disabled={occupe}>
        {t.corriger_enregistrer}
      </button>
      {lue.siennes.length > 0 && (
        <>
          <h3>{t.corriger_les_miennes}</h3>
          <ul class="siennes">
            {lue.siennes.map((sienne) => (
              <Sienne
                key={sienne.id}
                sienne={sienne}
                occupe={occupe}
                onAnnuler={() => void annuler(sienne.id)}
              />
            ))}
          </ul>
        </>
      )}
    </form>
  );
}

/** Une correction de la personne, avec ce qu'elle a changé, et de quoi revenir en arrière. */
function Sienne(props: { sienne: SaCorrection; occupe: boolean; onAnnuler(): void }) {
  const { t, cours } = useCours();
  const { sienne } = props;
  const faite = new Date(sienne.creeLe);
  const jour = formatsDuCours(cours.cours.langue).date(
    jourDe(horodatage(faite.getTime(), -faite.getTimezoneOffset())),
  );
  return (
    <li>
      <p>
        <strong>{jour}</strong> · {t[`corriger_etat_${sienne.etat}`]}
      </p>
      {sienne.champs.map(({ champ, avant, apres }) => (
        <div key={champ}>
          <p class="muted">{t[`corriger_champ_${champ}`]}</p>
          <del class="lignes">{enTexte(avant) || t.corriger_vide}</del>
          <ins class="lignes">{enTexte(apres) || t.corriger_vide}</ins>
        </div>
      ))}
      {(sienne.etat === 'active' || sienne.etat === 'ecartee') && (
        <button type="button" class="ghost" disabled={props.occupe} onClick={props.onAnnuler}>
          {formater(t.corriger_annuler, { jour })}
        </button>
      )}
    </li>
  );
}
