/*
 * L'écran d'une question de carte (H:1767-1818, touches H:2240-2243) : la carte qui se retourne,
 * ou, pour une unité inverse quand la saisie est cochée, le terme qu'on tape et son verdict
 * (juste, juste malgré une faute de frappe, presque juste, faux). L'onglet « Karteikarten » et la
 * séance « Heute » la posent de la même façon : le composant ne connaît ni la série, ni les
 * préférences, ni le tirage de l'appelant.
 */

import { useId } from 'preact/hooks';
import { formeComparee } from '../../../domaine/cartes/phrases.js';
import { jugerLaCarte, plier } from '../../../domaine/cartes/saisie.js';
import { motEnCause } from '../../../domaine/cartes/saisie-phrase.js';
import { aideDeLUnite, type UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import type { Cran } from '../../../domaine/progression/niveaux.js';
import type { EtatDeRebelle } from '../../../domaine/progression/rebelles.js';
import { useBlocDeQuestion } from '../bloc-de-question.js';
import { useTouches } from '../clavier.js';
import {
  BarreDeReponse,
  Enonce,
  focaliser,
  useFocusAuMontage,
  useQuestionPosee,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { EntendreLaCarte } from '../ecoute/EntendreLaCarte.js';
import { EcouteDeLExtrait, PorteeDeLaReponse, PorteeOuTexte } from '../musique/Portee.js';
import { SANS_CORRECTION } from '../sans-correction.js';
import { formater } from '../textes-cours.js';
import { AideDeLElement, MarqueDeRebelle } from './AideEtMarque.js';
import { BoiteDeLaCarte } from './BoiteDeLaCarte.js';
import { DefinitionACocher } from './DefinitionEnPoints.js';
import { type GesteDuMecanisme, OuvrirLeMecanisme, QuestionOuMecanisme } from './Mecanisme.js';
import { montrerLAide } from './montrer-l-aide.js';
import { Signaler } from './Signaler.js';
import { Annonce, Repere } from './Verdict.js';

/**
 * L'état d'une carte posée : retournée ou non, le jugement de la saisie, avec ce qui fut tapé, et les
 * points cochés d'une question d'un niveau haut (N3-D11) ou d'une définition (N6-D10), dont la présence
 * dit que les points sont montrés. `mecanisme` : l'explication de la notion est
 * ouverte à la place de la question, ou elle a été lue et la carte est revenue, non jugée (N5-D11).
 */
export interface EtatDeCarte {
  retournee: boolean;
  verdict: {
    juste: boolean;
    presque: boolean;
    frappe?: boolean;
    /** La saisie est la réponse d'une autre carte. */
    autre?: true;
    donnee: string;
  } | null;
  coches?: readonly number[];
  mecanisme?: 'ouvert' | 'lu';
}

/** L'état d'une carte qu'on vient de poser. */
export const ETAT_DE_CARTE_NEUF: EtatDeCarte = { retournee: false, verdict: null };

interface PropsDeQuestionCarte {
  unite: UniteDeCarte;
  saisie: boolean;
  etat: EtatDeCarte;
  onEtat(etat: EtatDeCarte): void;
  /**
   * Le verdict et le geste qui l'a donné : `retournee` (la personne juge), `saisie` (l'application
   * juge le terme tapé), `corrigee` (une saisie jugée fausse, déclarée juste par la personne).
   */
  onReponse(juste: boolean, mode: ModeDeReponse): void;
  /**
   * Un élément rebelle (M6) : la carte porte « schwierig ». Son aide se montre au verso d'une carte
   * retournée, et avec le verdict d'une saisie fausse, ou juste pour un rebelle (M9).
   */
  rebelle?: boolean;
  /** Le niveau de la question, dit à la place du sens, pour une notion qui en a plusieurs (N3-D10). */
  niveau?: Cran;
  /** L'élément que vise un signalement, quand ce n'est pas la carte : la question d'un niveau haut. */
  signalee?: string;
  /** La ligne des touches, quand les siennes ne jugent pas. */
  touches?: string;
}

/**
 * `saisie` ne joue que pour une unité inverse, ou pour une carte à extrait de musique (MU1-D14). `onEtat` (retourner, juger une saisie) et
 * `onReponse` ne sont jamais appelés dans le même geste (M2-P7) : `onReponse` clôt la carte, et
 * c'est l'appelant qui remet l'état à neuf.
 */
export function QuestionCarte(props: PropsDeQuestionCarte) {
  const { etat } = props;
  const { definition } = props.unite;
  return (
    <QuestionOuMecanisme unite={props.unite} etat={props.etat} onEtat={props.onEtat}>
      {(mecanisme) =>
        definition !== undefined && etat.retournee ? (
          <DefinitionACocher
            unite={props.unite}
            definition={definition}
            coches={etat.coches ?? []}
            onCoches={(coches) => props.onEtat({ ...etat, coches })}
            onReponse={(juste) => props.onReponse(juste, 'retournee')}
            rebelle={props.rebelle}
            niveau={props.niveau}
            mecanisme={mecanisme}
          />
        ) : (
          <CartePosee {...props} mecanisme={mecanisme} />
        )
      }
    </QuestionOuMecanisme>
  );
}

/**
 * La réponse se dit d'abord à voix haute (M33-D1) : celle d'une définition, manquée à sa dernière
 * réponse. Ni une question d'un niveau haut, ni un cours de langue, qui a « Dire » après la réponse
 * (M33-D3), ni un extrait de musique.
 */
function estADireDAbord(
  unite: UniteDeCarte,
  niveau: Cran | undefined,
  fautes: ReadonlyMap<string, EtatDeRebelle>,
): boolean {
  return (
    unite.sens === 'direct' &&
    unite.langueApprise === undefined &&
    unite.musique === undefined &&
    (niveau === undefined || niveau === 'retenir') &&
    fautes.get(unite.id)?.suite === 0
  );
}

function CartePosee(props: PropsDeQuestionCarte & { mecanisme: GesteDuMecanisme | undefined }) {
  const { mecanisme, unite, saisie, etat, onEtat, onReponse, rebelle, niveau } = props;
  const { cours, t, fautes } = useCours();
  useQuestionPosee();
  const idQuestion = useId();
  const idInvitation = useId();
  const idVerdict = useId();
  // La saisie ne vaut que pour une inverse (H:1767), et pour une carte à extrait, dont la réponse
  // est un nom court (MU1-D14).
  // Une inverse à portées ne se tape jamais (MU1-D9) : posée ici, elle se retourne sur sa portée.
  const seTape =
    (unite.sens === 'inverse' && unite.portees === undefined) || unite.musique !== undefined;
  const saisieAttendue = seTape && saisie;
  const bloc = useBlocDeQuestion(unite.id, `${etat.retournee}:${etat.verdict !== null}`);

  const aDire = estADireDAbord(unite, niveau, fautes);

  const enPoints = unite.definition !== undefined;
  const retourner = () => {
    if (etat.retournee) return;
    // Des points montrés retiennent la séance dès le retournement, avant une case touchée (N6-D10).
    onEtat({ ...etat, retournee: true, ...(enPoints ? { coches: [] } : {}) });
  };
  const verifier = (donnee: string) => {
    const jugement = jugerLaCarte(donnee, unite, cours.index);
    onEtat({ ...etat, verdict: { ...jugement, donnee } });
  };

  // Espace ou Enter retourne la carte, 1 et 2 répondent (H:2240-2243). Une saisie a ses touches.
  const touches: Record<string, () => void> = {
    ' ': retourner,
    Enter: retourner,
    ...(etat.retournee
      ? { '1': () => onReponse(false, 'retournee'), '2': () => onReponse(true, 'retournee') }
      : {}),
  };
  useTouches(touches, !saisieAttendue);

  const meta = <BoiteDeLaCarte unite={unite.id} />;
  // La marque est au-dessus de la carte, en bloc : l'`aria-label` d'une carte à retourner cacherait
  // ce qui est dedans à un lecteur d'écran.
  const marque = rebelle === true && <MarqueDeRebelle bloc />;
  // L'aide ne vient qu'après la recherche : au verso d'une carte retournée, et avec le verdict
  // d'une saisie fausse, ou juste pour un rebelle (M9-D1). Une faute de frappe tolérée est juste.
  // Celle d'une saisie est dans la carte, entre le verdict et « Weiter » : sous la carte, elle
  // passait sous le bas d'un téléphone (ancrage#11).
  const aide = aideDeLUnite(unite, cours.unites);
  // Une carte difficile se lit à côté de celle avec qui elle se confond (M30-D1).
  const difficile = rebelle === true ? unite : undefined;

  // Sous la carte, après l'aide (N5-D9) ; au retour de l'explication, il a le focus, et lui seul.
  const comment = mecanisme !== undefined && (
    <OuvrirLeMecanisme ouvrir={mecanisme.ouvrir} repere={mecanisme.relu ? focaliser : undefined} />
  );

  if (saisieAttendue) {
    const { verdict } = etat;
    const forme = (texte: string) => formeComparee(texte, unite.langueApprise);
    // La saisie se montre quand elle diffère du terme : barrée si elle est fausse ou porte une faute
    // de frappe, telle quelle si elle est une autre réponse admise.
    const tapee = verdict !== null && verdict.donnee.trim() !== '';
    const barree = tapee && (!verdict.juste || verdict.frappe === true);
    const autrement =
      verdict?.juste === true &&
      !verdict.frappe &&
      plier(forme(verdict.donnee)) !== plier(forme(unite.reponse));
    const mot = verdict === null || verdict.juste ? undefined : motEnCause(verdict.donnee, unite);
    return (
      <>
        <div class="bloc-question" ref={bloc}>
          {marque}
          <div class="card">
            <Enonce unite={unite} avecChapitre devoilee={etat.verdict !== null} />
            <EcouteDeLExtrait unite={unite} devoilee={etat.verdict !== null} />
            {etat.verdict === null ? (
              // Une autre carte en monte un neuf : ce qui fut tapé ne passe pas à la suivante (H1-D7).
              <SaisieDuTerme key={unite.id} onVerifier={verifier} />
            ) : (
              <>
                <div
                  class={`verdict ${etat.verdict.juste ? 'ok' : etat.verdict.presque ? 'near' : 'ko'}`}
                >
                  {/* Le bouton qui déclare la saisie juste reste hors de ce que lit la suite (L1-D5). */}
                  <div class="enveloppe" id={idVerdict}>
                    <span>
                      {etat.verdict.frappe
                        ? t.cartes_frappe
                        : etat.verdict.juste
                          ? t.cartes_juste
                          : etat.verdict.presque
                            ? t.cartes_presque
                            : etat.verdict.autre
                              ? t.cartes_autre
                              : t.cartes_fausse}
                    </span>
                    {(barree || autrement) && <Repere de="donnee" />}
                    {barree && <s>{etat.verdict.donnee}</s>}
                    {autrement && <span>{etat.verdict.donnee}</span>}
                    {(!etat.verdict.juste || barree) && <Repere de="bonne" />}
                    <b>{unite.reponse}</b>
                    <PorteeDeLaReponse unite={unite} />
                    {mot !== undefined && (
                      <small>
                        {formater(
                          mot.role === 'attendu' ? t.cartes_mot_attendu : t.cartes_mot_en_trop,
                          { mot: mot.mot },
                        )}
                      </small>
                    )}
                  </div>
                  {/* Rien de tapé : il n'y a pas de réponse à déclarer juste. */}
                  {!etat.verdict.juste && tapee && (
                    <button
                      type="button"
                      class="linkbtn"
                      onClick={() => onReponse(true, 'corrigee')}
                    >
                      {t.cartes_aussi_juste}
                    </button>
                  )}
                </div>
                {montrerLAide(rebelle === true, etat.verdict.juste) && (
                  <AideDeLElement
                    aide={aide}
                    aCoteDe={etat.verdict.juste ? undefined : difficile}
                  />
                )}
                <BarreDeReponse contenu="suite">
                  <button
                    type="button"
                    class="primary"
                    aria-describedby={idVerdict}
                    ref={mecanisme?.relu ? undefined : focaliser}
                    onClick={() => onReponse(etat.verdict?.juste ?? false, 'saisie')}
                  >
                    {t.cartes_suivante}
                  </button>
                </BarreDeReponse>
              </>
            )}
            {meta}
          </div>
          <EntendreLaCarte unite={unite} devoilee={etat.verdict !== null} />
          {comment}
        </div>
        {etat.verdict !== null && <Signaler element={unite.carte} />}
        <p class="kbd">{t.cartes_touches_saisie}</p>
      </>
    );
  }

  return (
    <>
      <div class="bloc-question" ref={bloc}>
        {marque}
        {/* biome-ignore lint/a11y/useSemanticElements: le bloc de la carte garde la mise en page du prototype (H:1789). */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: Espace et Enter retournent la carte, pour tout l'écran (useTouches). */}
        <div
          class="card flip"
          role="button"
          tabIndex={0}
          aria-label={t.cartes_retourner}
          aria-describedby={aDire ? `${idQuestion} ${idInvitation}` : idQuestion}
          onClick={retourner}
        >
          <div class="enveloppe" id={idQuestion}>
            <Enonce unite={unite} avecChapitre niveau={niveau} devoilee={etat.retournee} />
          </div>
          {etat.retournee ? (
            <>
              <span class="back">
                <PorteeOuTexte unite={unite} texte={unite.reponse} />
              </span>
              <PorteeDeLaReponse unite={unite} />
            </>
          ) : aDire ? (
            <span class="hint" id={idInvitation}>
              <b>{t.cartes_dire_d_abord}</b>
              {t.cartes_dire_d_abord_suite}
            </span>
          ) : (
            <span class="hint">{t.cartes_indice}</span>
          )}
          {meta}
        </div>
        {/* Hors de la carte : un lecteur d'écran ne lit pas les enfants d'un bouton (L1-D7). */}
        <Annonce
          // La notation d'une portée ne se dit jamais : la dire donnerait ses notes (MU1-D12).
          texte={
            etat.retournee
              ? `${t.verdict_richtige_antwort} ${unite.portees === undefined ? unite.reponse : t.musique_portee}`
              : undefined
          }
        />
        <EcouteDeLExtrait unite={unite} devoilee={etat.retournee} />
        <EntendreLaCarte unite={unite} devoilee={etat.retournee} />
        {etat.retournee && <AideDeLElement aide={aide} aCoteDe={difficile} />}
        {comment}
      </div>
      {etat.retournee && (
        <BarreDeReponse contenu="paire">
          <div class="answer">
            <button type="button" class="no" onClick={() => onReponse(false, 'retournee')}>
              {t.cartes_pas_su}
            </button>
            <button type="button" class="yes" onClick={() => onReponse(true, 'retournee')}>
              {t.cartes_su}
            </button>
          </div>
        </BarreDeReponse>
      )}
      {etat.retournee && <Signaler element={props.signalee ?? unite.carte} />}
      <p class="kbd">{props.touches ?? (enPoints ? t.niveau_touches : t.cartes_touches)}</p>
    </>
  );
}

/**
 * Le champ où l'on tape le terme, et son bouton (H:1768-1770). Le champ nomme la touche de
 * validation du clavier d'un téléphone, qui envoie le formulaire comme Entrée (U2-D16).
 */
function SaisieDuTerme(props: { onVerifier(saisie: string): void }) {
  const { t } = useCours();
  const focus = useFocusAuMontage();
  return (
    <>
      <form
        class="typed"
        autocomplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          const champ = e.currentTarget.elements.namedItem('saisie') as HTMLInputElement;
          props.onVerifier(champ.value);
        }}
      >
        <input
          name="saisie"
          ref={focus}
          aria-label={t.cartes_saisie_etiquette}
          placeholder={t.cartes_saisie_modele}
          {...SANS_CORRECTION}
          autocapitalize="off"
          enterkeyhint="done"
        />
        <BarreDeReponse contenu="verifier">
          <button type="submit" class="small-btn">
            {t.cartes_verifier}
          </button>
        </BarreDeReponse>
      </form>
      <span class="hint">{t.cartes_saisie_indice}</span>
    </>
  );
}
