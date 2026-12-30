/*
 * Les petits composants que plusieurs écrans partagent : un lien interne, le message d'un échec,
 * un bouton d'action à confirmer, un geste grave et son panneau, l'affichage d'un lien à usage
 * unique avec son bouton de partage, et le filet qui retient une erreur d'affichage.
 */

import { Component, type ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { CodeQr } from './CodeQr.js';
import { useApp } from './contexte.js';
import { naviguer } from './routeur.js';
import type { CleTexte, Langue } from './textes.js';

/** Un lien vers un écran du client : la page ne se recharge pas, le clic « ouvrir dans… » marche. */
export function LienInterne(props: {
  vers: string;
  class?: string;
  id?: string;
  /** Le lien de l'écran affiché : `aria-current`. */
  courant?: boolean;
  /** La langue du libellé, quand ce n'est pas celle de ce qui l'entoure. */
  langue?: string;
  children: ComponentChildren;
}) {
  const suivre = (evenement: MouseEvent) => {
    const modifie =
      evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey;
    if (evenement.defaultPrevented || evenement.button !== 0 || modifie) {
      return;
    }
    evenement.preventDefault();
    naviguer(props.vers);
  };
  return (
    <a
      href={props.vers}
      id={props.id}
      class={props.class}
      lang={props.langue}
      aria-current={props.courant ? 'page' : undefined}
      onClick={suivre}
    >
      {props.children}
    </a>
  );
}

/** Le texte d'un échec, annoncé par les lecteurs d'écran ; rien s'il n'y en a pas. */
export function MessageErreur(props: { message: string | undefined }) {
  if (props.message === undefined) {
    return null;
  }
  return (
    <p class="erreur" role="alert">
      {props.message}
    </p>
  );
}

/**
 * L'échec du chargement d'un écran, et ce qu'il propose (U5-D5, U5-D6) : réessayer ; en session
 * expirée, se reconnecter, puisqu'un nouvel essai échouerait de même ; hors ligne, rien : le bandeau
 * et la ligne de l'écran (`SeulementEnLigne`) le disent déjà, et le chargement repart au retour du
 * réseau (`useRelanceAuRetour`).
 */
export function EchecDeChargement(props: { message: string | undefined; reessayer(): void }) {
  const { t, horsLigne, sessionExpiree } = useApp();
  if (props.message === undefined || horsLigne) return null;
  return (
    <>
      <MessageErreur message={props.message} />
      {sessionExpiree ? (
        <p>
          <LienInterne vers="/connexion">{t.se_reconnecter}</LienInterne>
        </p>
      ) : (
        <button type="button" class="secondaire" onClick={props.reessayer}>
          {t.reessayer}
        </button>
      )}
    </>
  );
}

/** Hors ligne, la seule ligne d'un écran qui veut le serveur : calme, sans alerte (U5-D5). */
export function SeulementEnLigne() {
  const { t, horsLigne } = useApp();
  return horsLigne ? (
    <p class="muted" role="status">
      {t.seulement_en_ligne}
    </p>
  ) : null;
}

/** Le temps laissé pour le second toucher d'un `BoutonConfirme`. */
const DELAI_CONFIRMATION_MS = 5000;

/**
 * Le bouton d'une action à confirmer, en deux temps, au même endroit : le premier toucher le change
 * en « Confirmer ? », le second, dans les 5 secondes, lance l'action. Passé ce délai, le bouton
 * revient à son état de départ. Un geste grave prend `ActionProtegee`. Pas de `window.confirm` : sa
 * boîte bloque la page (et les tests de bout en bout).
 */
export function BoutonConfirme(props: {
  libelle: string;
  /** Le libellé du second temps (« Confirmer ? »). */
  confirmer: string;
  /** Le nom du bouton pour les lecteurs d'écran : l'action et ce qu'elle touche. */
  description: string;
  disabled?: boolean;
  onConfirme: () => void;
}) {
  const [aConfirmer, setAConfirmer] = useState(false);

  useEffect(() => {
    if (!aConfirmer) {
      return;
    }
    const minuterie = setTimeout(() => setAConfirmer(false), DELAI_CONFIRMATION_MS);
    return () => clearTimeout(minuterie);
  }, [aConfirmer]);

  const toucher = () => {
    if (!aConfirmer) {
      setAConfirmer(true);
      return;
    }
    setAConfirmer(false);
    props.onConfirme();
  };

  return (
    <button
      type="button"
      class={aConfirmer ? 'secondaire a-confirmer' : 'secondaire'}
      disabled={props.disabled}
      aria-label={aConfirmer ? `${props.confirmer} ${props.description}` : props.description}
      onClick={toucher}
    >
      {aConfirmer ? props.confirmer : props.libelle}
    </button>
  );
}

/** Le temps d'un double toucher : rien ne bouge à l'écran avant, sous le doigt. */
const DELAI_DOUBLE_TOUCHER_MS = 600;

/**
 * Un geste grave (AD1-D1) : le bouton reste à sa place et ouvre dessous un panneau, qui nomme ce qui
 * est touché, dit ce qui est perdu, et porte seul le bouton de l'action. Toucher deux fois le premier
 * bouton ne lance donc rien, et le panneau ne se ferme pas tout seul.
 *
 * Le focus va à « Annuler », sans défilement ; le panneau n'est amené à l'écran qu'une fois passé le
 * temps d'un double toucher, sinon le bouton rouge pourrait venir sous le doigt (AD1-D2).
 */
export function ActionProtegee(props: {
  libelle: string;
  /** Le nom du premier bouton pour les lecteurs d'écran : l'action et ce qu'elle touche. */
  description: string;
  /** La question du panneau, qui nomme la personne ou la chose touchée. */
  question: string;
  /** Ce qui est perdu, et ce qui ne l'est pas : un paragraphe par phrase. */
  consequences: readonly string[];
  /** Le libellé du bouton qui lance l'action. */
  confirmer: string;
  annuler: string;
  disabled?: boolean;
  onConfirme: () => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const panneau = useRef<HTMLDivElement>(null);
  const annuler = useRef<HTMLButtonElement>(null);
  const idQuestion = useId();
  const idConsequences = useId();

  useEffect(() => {
    if (!ouvert) {
      return;
    }
    annuler.current?.focus({ preventScroll: true });
    const minuterie = setTimeout(
      () => panneau.current?.scrollIntoView({ block: 'nearest' }),
      DELAI_DOUBLE_TOUCHER_MS,
    );
    return () => clearTimeout(minuterie);
  }, [ouvert]);

  const fermer = () => {
    setOuvert(false);
    bouton.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <button
        type="button"
        class="secondaire"
        ref={bouton}
        disabled={props.disabled}
        aria-label={props.description}
        aria-expanded={ouvert}
        onClick={() => setOuvert(true)}
      >
        {props.libelle}
      </button>
      {ouvert && (
        // biome-ignore lint/a11y/useSemanticElements: un `fieldset` rassemble des champs, pas une question et ses deux boutons.
        <div
          class="panneau-grave"
          role="group"
          ref={panneau}
          aria-labelledby={idQuestion}
          aria-describedby={idConsequences}
        >
          <p id={idQuestion}>
            <strong>{props.question}</strong>
          </p>
          <div id={idConsequences}>
            {props.consequences.map((consequence) => (
              <p key={consequence}>{consequence}</p>
            ))}
          </div>
          <div class="actions">
            <button type="button" class="secondaire" ref={annuler} onClick={fermer}>
              {props.annuler}
            </button>
            <button
              type="button"
              class="secondaire a-confirmer"
              disabled={props.disabled}
              onClick={() => {
                fermer();
                props.onConfirme();
              }}
            >
              {props.confirmer}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Le filet d'une erreur d'affichage (1e-D13) : si le rendu de ses enfants échoue, il les remplace
 * par `message` et un bouton « Recharger », et le reste de l'application garde la main (l'en-tête,
 * la barre des onglets). L'erreur est consignée dans la console.
 *
 * Avec `lienAccueil`, il offre aussi ce lien vers l'accueil, après « Recharger » (1f-D11). Il reste
 * facultatif : le filet de l'onglet du cours n'en a pas, et celui de l'accueil non plus, car le lien
 * ne mènerait nulle part.
 *
 * Il ne se réarme pas de lui-même : l'appelant lui donne une `key` qui change avec ce qu'il
 * entoure (l'onglet, l'écran), et un filet neuf montre de nouveau ses enfants. Il ne retient que
 * le rendu (et les effets) : l'échec d'une promesse ou d'un gestionnaire d'événement lui échappe.
 */
export class Rattrapage extends Component<
  { message: string; libelleRecharger: string; lienAccueil?: string; children: ComponentChildren },
  { erreur: boolean }
> {
  state = { erreur: false };

  static getDerivedStateFromError(): { erreur: boolean } {
    return { erreur: true };
  }

  componentDidCatch(erreur: unknown): void {
    console.error('ancrage : l’affichage a échoué', erreur);
  }

  render() {
    if (!this.state.erreur) {
      return this.props.children;
    }
    return (
      <div role="alert">
        <p class="erreur">{this.props.message}</p>
        <button type="button" class="secondaire" onClick={() => location.reload()}>
          {this.props.libelleRecharger}
        </button>
        {this.props.lienAccueil !== undefined && (
          <p>
            <LienInterne vers="/">{this.props.lienAccueil}</LienInterne>
          </p>
        )}
      </div>
    );
  }
}

type LibellesPartage = Pick<
  Record<CleTexte, string>,
  'partager' | 'copier' | 'lien_copie' | 'copie_impossible' | 'lien_secret'
>;

/**
 * Un lien à usage unique, montré tel qu'il vient d'être créé, avec « Partager ». Le téléphone
 * ouvre son menu de partage (`navigator.share`) ; sans lui, le lien est copié. Le lien n'est
 * gardé nulle part : ni `localStorage`, ni l'adresse de la page.
 */
export function LienAPartager(props: {
  lien: string;
  t: LibellesPartage;
  /** Une phrase au-dessus du lien : à qui il sert, combien de temps. */
  consigne?: string;
  /** La consigne dit que le geste a réussi : elle s'annonce et reçoit le focus (AD2-D6). */
  annoncer?: boolean;
  /** Montre aussi le lien en code QR, sous cette phrase : pour l'ouvrir sur un autre appareil. */
  codeQr?: string;
}) {
  const consigne = useRef<HTMLParagraphElement>(null);
  const [message, setMessage] = useState<string | undefined>();
  const peutPartager = typeof navigator.share === 'function';
  const { annoncer = false } = props;

  // Au montage seulement : l'appelant donne une `key` neuve à chaque lien.
  useEffect(() => {
    if (annoncer) {
      consigne.current?.focus();
    }
  }, [annoncer]);

  const partager = async () => {
    setMessage(undefined);
    if (peutPartager) {
      try {
        await navigator.share({ title: 'ancrage', url: props.lien });
        return;
      } catch (echec) {
        // La personne a refermé le menu : ce n'est pas un échec.
        if (echec instanceof Error && echec.name === 'AbortError') {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(props.lien);
      setMessage(props.t.lien_copie);
    } catch {
      setMessage(props.t.copie_impossible);
    }
  };

  return (
    <div class="partage">
      {props.consigne !== undefined &&
        (annoncer ? (
          <p role="status" tabIndex={-1} ref={consigne}>
            {props.consigne}
          </p>
        ) : (
          <p>{props.consigne}</p>
        ))}
      <code class="lien-genere" data-testid="lien-genere">
        {props.lien}
      </code>
      {props.codeQr !== undefined && (
        <>
          <p>{props.codeQr}</p>
          <CodeQr texte={props.lien} nom={props.codeQr} />
        </>
      )}
      <p class="detail">{props.t.lien_secret}</p>
      <button type="button" class="principal" data-testid="partager" onClick={partager}>
        {peutPartager ? props.t.partager : props.t.copier}
      </button>
      {message !== undefined && (
        <p class="ok" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

/** Une date et une heure à la façon de la langue ; vide si `iso` n'est pas une date. */
export function formaterDate(iso: string, langue: Langue): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(langue, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
