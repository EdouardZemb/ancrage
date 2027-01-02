/*
 * Le remplissage d'une fiche à venir, avant sa correction (lot F4, F4-E10). Les tâches sont dans
 * l'ordre du papier, et on va de l'une à l'autre comme on veut (`Etapes.tsx`), sans « Prüfen », sans
 * correction ni explication : la fiche n'a pas encore de réponses. Chaque geste range la saisie aussitôt, sur l'appareil seul
 * (`saisies` du contexte) ; revenir au choix vide la retire. Le dernier écran offre « Abgeben », après
 * une confirmation : la fiche rendue ne change plus, et se rouvre en lecture seule.
 *
 * Une saisie simple par genre (F4-S6) : des boutons d'option pour un QCM, un vrai/faux ou le trou
 * d'une phrase à liste ; une liste déroulante par terme pour un appariement ou un classement ; un
 * champ de texte pour un trou sans liste, un mot à corriger ou une question ouverte. Rien n'y juge :
 * ni `useEtatDesElements` ni les tâches de la fiche corrigée, dont l'état entamé est une séance. Le
 * remplissage n'en est pas une. Une tâche d'un genre inconnu est sautée (F1-D11).
 *
 * Une fiche corrigée se remplit de même au premier passage (ancrage#241), réduite à ce qui ne donne
 * aucune réponse (`ficheARemplir`). « Weiss ich nicht » y remplit un élément, et « Abgeben », offert
 * une fois tout rempli, la juge aussitôt (`rendre`).
 */
import { useRef, useState } from 'preact/hooks';
import { morceauxDePhrase } from '../../../domaine/contenu/feuille.js';
import type { TacheAVenir } from '../../../domaine/contenu/modele.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import { etatDEtape, etatDeSaisie } from '../../../domaine/feuilles/avancement.js';
import {
  idsDeTacheAVenir,
  NE_SAIT_PAS,
  type SaisiesDeFiche,
  type ValeurSaisie,
} from '../../../domaine/feuilles/saisies.js';
import { assourdirLeCours, focaliser, Touche } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { SANS_CORRECTION } from '../sans-correction.js';
import { formater } from '../textes-cours.js';
import {
  BarreDesEtapes,
  EtapesQuiRestent,
  HautDeFiche,
  PiedDEtape,
  useConsigneALire,
} from './Etapes.js';
import { LienDeTache } from './LienDeTache.js';
import { enOrdre } from './ordre.js';
import { ignorerLaToucheTenue, validerLeChamp } from './touche-de-validation.js';

type FicheAVenir = ModuleServiDe<'feuille-a-venir'>;

/** Ce qu'une tâche affiche de ses saisies, et le geste qui les change. */
interface PropsDeSaisie<G extends TacheAVenir['genre']> {
  tache: Extract<TacheAVenir, { genre: G }>;
  valeurs: Readonly<Record<string, ValeurSaisie | undefined>>;
  ecrire(element: string, valeur: ValeurSaisie): void;
  /** L'étape suivante : là où mène la touche de validation du dernier champ (U2-D16). */
  suite(): void;
  figee: boolean;
  /** « Weiss ich nicht » est offert : au premier passage d'une fiche corrigée. */
  avecNeSaitPas: boolean;
}

/**
 * « Weiss ich nicht » : le toucher à nouveau le retire, en rendant à l'élément la valeur `avant`. Un
 * élément déjà rempli ne l'offre pas : un geste de travers n'efface pas une réponse.
 */
function NeSaitPas(props: {
  element: string;
  saisie: Pick<PropsDeSaisie<never>, 'valeurs' | 'ecrire' | 'avecNeSaitPas'>;
  avant?: ValeurSaisie;
}) {
  const { element, avant = '' } = props;
  const { valeurs, ecrire, avecNeSaitPas } = props.saisie;
  const { t } = useCours();
  if (!avecNeSaitPas) return null;
  const choisi = valeurs[element] === NE_SAIT_PAS;
  return (
    <button
      type="button"
      class="ghost ne-sait-pas"
      aria-pressed={choisi}
      disabled={!choisi && etatDeSaisie(valeurs[element]) === 'fait'}
      onClick={() => ecrire(element, choisi ? avant : NE_SAIT_PAS)}
    >
      {t.feuilles_weiss_nicht}
    </button>
  );
}

/** La valeur du choix « Weiss ich nicht » d'une liste : aucun texte du cours ne porte ce caractère. */
const CHOIX_NE_SAIT_PAS = '\u0001';

/**
 * Des boutons d'option : l'option choisie est marquée ; la toucher à nouveau la retire. Le choix est
 * un texte, ou `undefined` s'il n'y en a pas.
 */
function Choix(props: {
  options: readonly string[];
  choisie: string | undefined;
  choisir(option: string | undefined): void;
  figee: boolean;
}) {
  const { options, choisie, choisir, figee } = props;
  return (
    <div class="options">
      {enOrdre(options).map((option, i) => (
        <button
          key={`${i}|${option}`}
          type="button"
          class={option === choisie ? 'sel' : undefined}
          aria-pressed={option === choisie}
          disabled={figee}
          onClick={() => choisir(option === choisie ? undefined : option)}
        >
          <Touche rang={i + 1} />
          {option}
        </button>
      ))}
    </div>
  );
}

/**
 * Une liste déroulante, dont le premier choix, vide, retire la saisie. Un libellé `cache` ne se lit
 * que dans le nom accessible de la liste : celui du seul trou d'une phrase n'apprend rien (U1-D2).
 */
function Liste(props: {
  libelle: string;
  cache?: boolean;
  options: readonly string[];
  valeur: ValeurSaisie | undefined;
  choisir(valeur: ValeurSaisie): void;
  figee: boolean;
  avecNeSaitPas: boolean;
}) {
  const { t } = useCours();
  const { libelle, cache = false, options, valeur, choisir, figee, avecNeSaitPas } = props;
  return (
    <label class="saisie-liste">
      {!cache && <span>{libelle}</span>}
      <select
        aria-label={cache ? libelle : undefined}
        value={valeur === NE_SAIT_PAS ? CHOIX_NE_SAIT_PAS : (texte(valeur) ?? '')}
        disabled={figee}
        onChange={(e) => {
          const choix = e.currentTarget.value;
          choisir(choix === CHOIX_NE_SAIT_PAS ? NE_SAIT_PAS : choix);
        }}
      >
        <option value="">{t.feuilles_waehlen}</option>
        {enOrdre(options).map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
        {avecNeSaitPas && <option value={CHOIX_NE_SAIT_PAS}>{t.feuilles_weiss_nicht}</option>}
      </select>
    </label>
  );
}

/**
 * Un champ de texte : chaque frappe est rangée ; vidé, il retire la saisie. Sans `suite`, c'est celui
 * d'une réponse longue, où la touche de validation va à la ligne.
 */
function Champ(props: {
  libelle: string;
  valeur: string | undefined;
  ecrire(texte: string): void;
  figee: boolean;
  suite?: () => void;
}) {
  const { libelle, valeur, ecrire, figee, suite } = props;
  const commun = {
    'aria-label': libelle,
    defaultValue: valeur ?? '',
    disabled: figee,
    autoComplete: 'off',
    ...SANS_CORRECTION,
    onInput: (e: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) =>
      ecrire(e.currentTarget.value),
  };
  if (suite === undefined) return <textarea rows={4} {...commun} />;
  return (
    <input
      type="text"
      enterkeyhint="next"
      {...commun}
      onKeyDown={(e) => validerLeChamp(e, suite)}
    />
  );
}

const texte = (valeur: ValeurSaisie | undefined) =>
  typeof valeur === 'string' ? valeur : undefined;

function SaisieChoix(props: PropsDeSaisie<'qcm'>) {
  const { tache, valeurs, ecrire, figee } = props;
  return (
    <>
      {tache.questions.map((question) => (
        <fieldset key={question.id} class="element">
          <legend>{question.question}</legend>
          <Choix
            options={question.options}
            choisie={texte(valeurs[question.id])}
            choisir={(option) => ecrire(question.id, option ?? '')}
            figee={figee}
          />
          <NeSaitPas element={question.id} saisie={props} />
        </fieldset>
      ))}
    </>
  );
}

function SaisieVraiFaux(props: PropsDeSaisie<'vrai-faux'>) {
  const { tache, valeurs, ecrire, figee } = props;
  const { t } = useCours();
  const libelles = [t.feuille_richtig, t.feuille_falsch];
  return (
    <>
      {tache.affirmations.map((affirmation) => {
        const valeur = valeurs[affirmation.id];
        const choisie = typeof valeur === 'boolean' ? libelles[valeur ? 0 : 1] : undefined;
        return (
          <fieldset key={affirmation.id} class="element">
            <legend>{affirmation.affirmation}</legend>
            <Choix
              options={libelles}
              choisie={choisie}
              choisir={(option) =>
                ecrire(affirmation.id, option === undefined ? '' : option === libelles[0])
              }
              figee={figee}
            />
            <NeSaitPas element={affirmation.id} saisie={props} />
          </fieldset>
        );
      })}
    </>
  );
}

function SaisieListes(props: PropsDeSaisie<'appariement' | 'classement'>) {
  const { tache, valeurs, ecrire, figee, avecNeSaitPas } = props;
  const [termes, options] =
    tache.genre === 'appariement'
      ? [tache.paires, tache.cibles]
      : [tache.elements, tache.categories];
  return (
    <div class="element">
      {termes.map((terme) => (
        <Liste
          key={terme.id}
          libelle={terme.terme}
          options={options}
          valeur={valeurs[terme.id]}
          choisir={(valeur) => ecrire(terme.id, valeur)}
          figee={figee}
          avecNeSaitPas={avecNeSaitPas}
        />
      ))}
    </div>
  );
}

function SaisieTrous(props: PropsDeSaisie<'trous'>) {
  const { tache, valeurs, ecrire, figee, suite } = props;
  const { t } = useCours();
  const { liste } = tache;
  // Les trous tels que la personne les voit : un geste part de là, et non de l'état relu, qui peut
  // retarder d'une écriture ou avoir échoué à la ranger.
  const vus = useRef<Record<string, readonly string[]>>({});
  return (
    <>
      {tache.phrases.map((phrase) => {
        const nombre = morceauxDePhrase(phrase.texte).length - 1;
        const valeur = valeurs[phrase.id];
        const trous =
          vus.current[phrase.id] ??
          (Array.isArray(valeur) ? valeur : Array<string>(nombre).fill(''));
        const remplir = (n: number, mot: string) => {
          const suivants = (vus.current[phrase.id] ?? trous).map((avant, i) =>
            i === n ? mot : avant,
          );
          vus.current[phrase.id] = suivants;
          ecrire(phrase.id, suivants);
        };
        return (
          <fieldset key={phrase.id} class="element">
            <legend>{phrase.texte}</legend>
            {trous.map((mot, n) => {
              const libelle = formater(t.feuilles_luecke, { n: n + 1 });
              return liste === undefined ? (
                <Champ
                  key={n}
                  libelle={libelle}
                  valeur={mot}
                  ecrire={(saisi) => remplir(n, saisi)}
                  figee={figee}
                  suite={suite}
                />
              ) : (
                // Une liste déroulante par trou, et non un bouton par mot de la banque (U1-D1).
                <Liste
                  key={n}
                  libelle={libelle}
                  cache={nombre === 1}
                  options={[...new Set(liste)]}
                  valeur={mot}
                  choisir={(choisi) => remplir(n, texte(choisi) ?? '')}
                  figee={figee}
                  avecNeSaitPas={false}
                />
              );
            })}
            <NeSaitPas element={phrase.id} saisie={props} avant={trous} />
          </fieldset>
        );
      })}
    </>
  );
}

function SaisieOrthographe(props: PropsDeSaisie<'orthographe'>) {
  const { tache, valeurs, ecrire, figee, suite } = props;
  const { t } = useCours();
  return (
    <>
      {tache.mots.map((mot) => {
        const libelle = formater(t.feuilles_korrigieren, { fautif: mot.fautif });
        return (
          <div key={mot.id} class="element">
            <p class="enonce">{libelle}</p>
            <Champ
              libelle={libelle}
              valeur={texte(valeurs[mot.id])}
              ecrire={(saisi) => ecrire(mot.id, saisi)}
              figee={figee}
              suite={suite}
            />
            <NeSaitPas element={mot.id} saisie={props} />
          </div>
        );
      })}
    </>
  );
}

function SaisieOuverte(props: PropsDeSaisie<'ouverte'>) {
  const { tache, valeurs, ecrire, figee } = props;
  return (
    <>
      {tache.questions.map((question) => (
        <div key={question.id} class="element">
          <p class="enonce">{question.question}</p>
          <Champ
            libelle={question.question}
            valeur={texte(valeurs[question.id])}
            ecrire={(saisi) => ecrire(question.id, saisi)}
            figee={figee}
          />
          <NeSaitPas element={question.id} saisie={props} />
        </div>
      ))}
    </>
  );
}

/** La saisie d'une tâche selon son genre ; `undefined` pour un genre inconnu, qui est sauté. */
function saisieDeTache(tache: TacheAVenir, props: Omit<PropsDeSaisie<never>, 'tache'>) {
  switch (tache.genre) {
    case 'qcm':
      return <SaisieChoix key={tache.id} tache={tache} {...props} />;
    case 'vrai-faux':
      return <SaisieVraiFaux key={tache.id} tache={tache} {...props} />;
    case 'appariement':
    case 'classement':
      return <SaisieListes key={tache.id} tache={tache} {...props} />;
    case 'trous':
      return <SaisieTrous key={tache.id} tache={tache} {...props} />;
    case 'orthographe':
      return <SaisieOrthographe key={tache.id} tache={tache} {...props} />;
    case 'ouverte':
      return <SaisieOuverte key={tache.id} tache={tache} {...props} />;
    default: {
      const _exhaustif: never = tache;
      return undefined;
    }
  }
}

/** Les tâches de la fiche que cette version sait remplir, dans l'ordre du papier. */
function tachesARemplir(fiche: FicheAVenir) {
  return fiche.parties.flatMap((partie) =>
    partie.taches
      .filter((tache) => idsDeTacheAVenir(tache).length > 0)
      .map((tache) => ({ partie: partie.titre, tache })),
  );
}

/** L'état de chaque étape, d'après les saisies rangées. */
function etapesDe(fiche: FicheAVenir, siennes: SaisiesDeFiche | undefined) {
  return tachesARemplir(fiche).map(({ tache }) =>
    etatDEtape(idsDeTacheAVenir(tache).map((id) => etatDeSaisie(siennes?.elements[id]?.valeur))),
  );
}

/**
 * Où rouvrir une fiche : à la première étape qui n'est pas finie, ou au dernier écran si toutes le
 * sont. Une fiche rendue se relit depuis le début.
 */
export function rangDeReprise(fiche: FicheAVenir, siennes: SaisiesDeFiche | undefined): number {
  if (siennes?.rendue === true) return 0;
  const etapes = etapesDe(fiche, siennes);
  const rang = etapes.findIndex((etat) => etat !== 'faite');
  return rang < 0 ? etapes.length : rang;
}

export function RemplirFiche(props: {
  fiche: FicheAVenir;
  rang: number;
  changerRang(rang: number): void;
  retour(): void;
  /** La correction est là : « Abgeben » juge la fiche, et rend `false` si rien n'a pu se ranger. */
  rendre?: () => Promise<boolean>;
}) {
  const { fiche, rang, changerRang, retour, rendre } = props;
  const { t, saisies } = useCours();
  const [nonRangee, setNonRangee] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const siennes = saisies.fiches.get(fiche.id);
  const figee = siennes?.rendue === true;
  const valeurs = Object.fromEntries(
    Object.entries(siennes?.elements ?? {}).map(([id, { valeur }]) => [id, valeur]),
  );
  const ecrire = (element: string, valeur: ValeurSaisie) => {
    void saisies.ecrire(fiche.id, element, valeur).then((rangee) => setNonRangee(!rangee));
  };
  const taches = tachesARemplir(fiche);
  const courante = taches[rang];
  const [consigne, aller] = useConsigneALire((vers) => {
    setConfirmer(false);
    changerRang(vers);
  });
  const etapes = etapesDe(fiche, siennes);
  const barre = <BarreDesEtapes etapes={etapes} rang={rang} aller={aller} />;

  const enTete = <HautDeFiche rang={rang} total={taches.length} quitter={retour} />;
  const alerte = nonRangee && (
    <p class="erreur" role="alert">
      {t.erreur_enregistrement}
    </p>
  );

  if (courante === undefined) {
    return (
      <section>
        {enTete}
        <div class="done">
          <h2>{fiche.titre}</h2>
          {figee ? (
            <p>{t.feuilles_abgegeben}</p>
          ) : confirmer ? (
            <>
              <p>{t.feuilles_abgeben_frage}</p>
              <div class="controls">
                <button
                  type="button"
                  class="primary"
                  ref={focaliser}
                  onKeyDown={ignorerLaToucheTenue}
                  onClick={() => {
                    setConfirmer(false);
                    const geste = rendre?.() ?? saisies.rendre(fiche.id);
                    void geste.then((rendue) => setNonRangee(!rendue));
                  }}
                >
                  {t.feuilles_abgeben_ja}
                </button>
                <button type="button" class="ghost" onClick={() => setConfirmer(false)}>
                  {t.feuilles_abgeben_nein}
                </button>
              </div>
            </>
          ) : rendre !== undefined && etapes.some((etat) => etat !== 'faite') ? (
            <>
              <EtapesQuiRestent etapes={etapes} aller={aller} />
              <p>{t.feuilles_erst_ausfuellen}</p>
            </>
          ) : (
            <>
              <EtapesQuiRestent etapes={etapes} aller={aller} />
              <p>
                {rendre === undefined ? t.feuilles_abgeben_hinweis : t.feuilles_abgeben_korrektur}
              </p>
              <div class="controls">
                <button
                  type="button"
                  class="primary"
                  ref={focaliser}
                  onKeyDown={ignorerLaToucheTenue}
                  onClick={() => {
                    // « Ja, abgeben » paraît sous le doigt, et rendre ne se défait pas.
                    assourdirLeCours();
                    setConfirmer(true);
                  }}
                >
                  {t.feuilles_abgeben}
                </button>
              </div>
            </>
          )}
          {alerte}
        </div>
        {barre}
      </section>
    );
  }

  const { partie, tache } = courante;
  return (
    <section>
      {enTete}
      <div class="tache">
        <span class="kind">{partie}</span>
        <p class="consigne" ref={consigne} tabIndex={-1}>
          {tache.consigne}
        </p>
        <LienDeTache lien={tache.lien} />
        {saisieDeTache(tache, {
          valeurs,
          ecrire,
          suite: () => aller(rang + 1),
          figee,
          avecNeSaitPas: rendre !== undefined,
        })}
      </div>
      {alerte}
      {barre}
      <PiedDEtape rang={rang} aller={aller} />
    </section>
  );
}
