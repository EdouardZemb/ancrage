import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ReponseSante } from '../domaine/sante.js';
import { adresseFausseRetenue, retenirAdresseFausse } from './adresse-fausse.js';
import { lireMoi, type Moi } from './api.js';
import { retenirLeChemin } from './chemin-d-avant.js';
import { LienInterne, Rattrapage } from './composants.js';
import { ContexteApp, useApp } from './contexte.js';
import { EcranCours } from './cours/EcranCours.js';
import { annoncerLeRetour } from './declencheurs.js';
import { Accueil } from './ecrans/Accueil.js';
import { Admin } from './ecrans/Admin.js';
import { Appareils } from './ecrans/Appareils.js';
import { Compte } from './ecrans/Compte.js';
import { Confidentialite } from './ecrans/Confidentialite.js';
import { adresseApresSuppression, Connexion } from './ecrans/Connexion.js';
import { Invitation } from './ecrans/Invitation.js';
import { Lien } from './ecrans/Lien.js';
import { Mesure } from './ecrans/Mesure.js';
import { chargerNotice } from './notice-locale.js';
import { signalerNom } from './passkeys-signal.js';
import { demanderLaPersistance } from './persistance.js';
import {
  cheminDuCours,
  naviguer,
  type Route,
  rechargerSur,
  redirection,
  route,
  surNavigation,
  useChemin,
  type Visiteur,
} from './routeur.js';
import { lireSante } from './sante.js';
import {
  adopterPersonne,
  type EtatSession,
  memoriserMoi,
  personneConnue,
  resoudreSession,
  verifierLaSuppression,
} from './session-locale.js';
import { fermerJusquALaSession } from './session-verifiee.js';
import { baseDeLaPage } from './stockage/base-de-la-page.js';
import type { BaseLocale } from './stockage/base-locale.js';
import { langueDuNavigateur, textes } from './textes.js';
import { titreDeLEcran, useTitreDePage } from './titre-de-page.js';
import { REVISION_CLIENT, texteDeVersion } from './version.js';

/** Le temps pendant lequel une navigation passe pour la suite d'un toucher ou d'une touche. */
const GESTE_RECENT_MS = 1000;

/** L'écart entre deux relectures de la session tant que le serveur ne répond pas. */
const RELECTURE_SANS_RESEAU_MS = 30_000;

type EtatSante =
  { etat: 'chargement' } | { etat: 'erreur' } | { etat: 'pret'; sante: ReponseSante };

/**
 * Les écrans que l'appareil sait montrer avant que la session soit vérifiée (H1-D2) : l'accueil et les
 * cours. Les autres ne vivent que du serveur, ou changent la session : ils l'attendent.
 */
const vitDeLAppareil = (ecran: Route): boolean =>
  ecran.ecran === 'accueil' || ecran.ecran === 'cours';

/**
 * Ce que l'on sait du visiteur pour le choix des écrans. Hors ligne ou en session expirée, la
 * personne connue de l'appareil garde ses écrans : elle révise (décision 14).
 */
function visiteurDe(session: EtatSession): Visiteur {
  switch (session.etat) {
    case 'chargement':
    case 'injoignable':
      return 'inconnu';
    case 'anonyme':
      return 'anonyme';
    case 'a_verifier':
    case 'connecte':
    case 'hors_ligne':
    case 'expiree':
      return session.moi.proprietaire ? 'proprietaire' : 'connecte';
  }
}

/** La session après un 401 : la personne connue continue, en session expirée. */
function apresUneSessionPerdue(avant: EtatSession): EtatSession {
  return 'moi' in avant ? { etat: 'expiree', moi: avant.moi } : { etat: 'anonyme' };
}

/** La base locale de la page, ou `undefined` si IndexedDB ne s'ouvre pas. */
function baseSiPossible(): Promise<BaseLocale | undefined> {
  return baseDeLaPage().catch(() => undefined);
}

/**
 * La mise en page de tous les écrans : en tête, le titre `ancrage` et, pour une personne connectée,
 * le lien vers son compte ; puis, hors ligne ou en session expirée, un bandeau qui le dit ; en pied
 * de page, le lien vers la notice de confidentialité (1e-D15), puis
 * `environnement · version · révision`, que l'exploitation et le test de bout en bout lisent ; quand
 * le code du téléphone n'est pas celui du serveur, s'y ajoute `Gerät: <révision>` (2a-D5).
 *
 * L'écran est sous un `Rattrapage` (1e-D13) : si son rendu échoue, l'en-tête, le bandeau et le pied
 * de page restent, avec le message, « Recharger » et, hors de l'accueil, « ← Accueil » (1f-D11) à
 * la place de l'écran.
 */
function MiseEnPage(props: {
  serveurInjoignable: string;
  /** Le modèle du texte de la révision du téléphone, avec `{revision}` (2a-D5). */
  versionAppareil: string;
  /** Le libellé du lien vers le compte ; pas de lien sans personne connectée. */
  lienCompte: string | undefined;
  /** L'écran affiché est le compte : son nom y est un texte, pas un lien. */
  surLeCompte: boolean;
  /** Le libellé du lien vers la notice de confidentialité, sur tous les écrans. */
  lienNotice: string;
  bandeau: ComponentChildren;
  /** La clé du filet de l'écran : un autre écran le remet à neuf (`cleDuFiletDEcran`). */
  cleEcran: string;
  ecranEnErreur: string;
  recharger: string;
  /** Le libellé du lien vers l'accueil, au filet ; `undefined` sur l'accueil lui-même (1f-D11). */
  lienAccueil: string | undefined;
  children: ComponentChildren;
}) {
  const [sante, setSante] = useState<EtatSante>({ etat: 'chargement' });

  useEffect(() => {
    let actif = true;
    lireSante().then(
      (lue) => {
        if (actif) {
          setSante({ etat: 'pret', sante: lue });
        }
      },
      () => {
        if (actif) {
          setSante({ etat: 'erreur' });
        }
      },
    );
    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => {
    // La notice de l'instance, au démarrage comme la santé : l'appareil en range la copie, pour la
    // lire hors ligne (S1-D8). Sans attendre, et sans bruit : `chargerNotice` ne lève pas.
    void baseSiPossible().then((base) => chargerNotice(base));
  }, []);

  let version: string;
  switch (sante.etat) {
    case 'chargement':
      version = '…';
      break;
    case 'erreur':
      version = props.serveurInjoignable;
      break;
    case 'pret':
      version = texteDeVersion(sante.sante, REVISION_CLIENT, props.versionAppareil);
      break;
  }

  return (
    <>
      <header class="app">
        <h1>ancrage</h1>
        {/* Sur le compte, son nom n'est pas un lien vers la page où l'on est (U5-D7). */}
        {props.lienCompte !== undefined &&
          (props.surLeCompte ? (
            <span aria-current="page">{props.lienCompte}</span>
          ) : (
            <LienInterne vers="/compte">{props.lienCompte}</LienInterne>
          ))}
      </header>
      <main>
        {props.bandeau}
        <Rattrapage
          key={props.cleEcran}
          message={props.ecranEnErreur}
          libelleRecharger={props.recharger}
          lienAccueil={props.lienAccueil}
        >
          {props.children}
        </Rattrapage>
      </main>
      <footer>
        <p>
          <LienInterne vers="/confidentialite" class="lien-notice">
            {props.lienNotice}
          </LienInterne>
        </p>
        <p data-testid="version">{version}</p>
      </footer>
    </>
  );
}

/**
 * La clé du filet de l'écran (1e-D13) : elle change avec l'écran, pas d'un onglet du cours à
 * l'autre. L'onglet a son propre filet (`CoursOuvert`) ; remettre à neuf tout l'écran du cours à
 * chaque onglet le ferait relire et perdrait la mémoire de ses onglets.
 */
function cleDuFiletDEcran(ecran: Route): string {
  switch (ecran.ecran) {
    case 'cours':
      return `cours/${ecran.cours}`;
    case 'invitation':
    case 'lien':
      return `${ecran.ecran}/${ecran.jeton}`;
    // Sans `default` : un écran ajouté à `Route` doit dire ici sa clé, et `types` échoue tant qu'il
    // ne le fait pas.
    case 'accueil':
    case 'compte':
    case 'connexion':
    case 'appareils':
    case 'admin':
    case 'confidentialite':
    case 'mesure':
      return ecran.ecran;
  }
}

function Ecran(props: { ecran: Route }) {
  const { ecran } = props;
  const { moi, t } = useApp();
  useTitreDePage(titreDeLEcran(ecran, t));
  switch (ecran.ecran) {
    case 'accueil':
      // Un écran qui demande une session ne s'affiche qu'à une personne connue (`redirection`).
      // La personne est sa clé, comme pour un cours : la liste d'une autre ne reste pas à l'écran.
      return moi === undefined ? null : <Accueil key={moi.id} personne={moi.id} />;
    case 'compte':
      return <Compte />;
    case 'cours':
      // La personne fait partie de la clé : rien de ce qui a été lu pour une autre ne reste à
      // l'écran, ni ne s'écrit après elle.
      return (
        <EcranCours key={`${moi?.id}/${ecran.cours}`} cours={ecran.cours} onglet={ecran.onglet} />
      );
    case 'connexion':
      return <Connexion />;
    case 'invitation':
      return <Invitation key={ecran.jeton} jeton={ecran.jeton} />;
    case 'lien':
      return <Lien key={ecran.jeton} jeton={ecran.jeton} />;
    case 'appareils':
      return <Appareils />;
    case 'admin':
      return <Admin />;
    case 'confidentialite':
      return <Confidentialite />;
    case 'mesure':
      return <Mesure />;
  }
}

export function App() {
  const chemin = useChemin();
  const [session, setSession] = useState<EtatSession>({ etat: 'chargement' });
  // Chaque essai relit la session : « Erneut versuchen », le retour du réseau.
  const [essai, setEssai] = useState(0);
  // Le réseau perdu page ouverte, d'après le navigateur (plus bas).
  const [reseauPerdu, setReseauPerdu] = useState(false);
  // Le nombre de fois où la session s'est relue après une absence de réseau (H1-D8).
  const [retours, setRetours] = useState(0);

  // La porte de l'ouverture (H1-D3) s'ouvre après l'affichage de la session résolue : l'écran d'une
  // autre personne est alors déjà démonté, et n'envoie rien.
  const ouvrirLaPorte = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    ouvrirLaPorte.current = fermerJusquALaSession();
    return () => ouvrirLaPorte.current();
  }, []);
  const resolue = session.etat !== 'chargement' && session.etat !== 'a_verifier';
  useEffect(() => {
    if (resolue) ouvrirLaPorte.current();
  }, [resolue]);
  useEffect(() => {
    if (retours > 0) annoncerLeRetour();
  }, [retours]);
  const sansServeur = useRef(false);
  sansServeur.current = session.etat === 'hors_ligne' || reseauPerdu;

  const actualiserMoi = useCallback(async () => {
    const moi = await lireMoi(REVISION_CLIENT);
    if (moi === undefined) {
      setSession(apresUneSessionPerdue);
      return undefined;
    }
    // Avant d'afficher quoi que ce soit pour elle : l'appareil est à elle (décision 12). Un échec
    // du stockage est signalé (R35).
    const reservee = await adopterPersonne(await baseSiPossible(), moi);
    setSession(
      reservee ? { etat: 'connecte', moi } : { etat: 'connecte', moi, stockageEnEchec: true },
    );
    // L'appareil garde maintenant la file de cette personne : on demande qu'il ne l'efface pas
    // (1e-D12). Sans attendre, et sans bruit.
    void demanderLaPersistance();
    // Le téléphone apprend le nom que portent ses passkeys (1e-D6). Sans attendre, et sans bruit.
    void signalerNom(moi);
    return moi;
  }, []);
  const definirMoi = useCallback((moi: Moi | undefined) => {
    if (moi === undefined) {
      setSession(apresUneSessionPerdue);
      return;
    }
    // L'alerte de stockage dit l'état de l'appareil pour la session : elle reste.
    setSession((courante) =>
      courante.etat === 'connecte' ? { ...courante, moi } : { etat: 'connecte', moi },
    );
    // Son nom ou sa langue ont changé : l'appareil s'en souvient pour démarrer hors ligne.
    void baseSiPossible().then((base) => base && memoriserMoi(base, moi).catch(() => {}));
  }, []);
  const fermerSession = useCallback(() => setSession({ etat: 'anonyme' }), []);

  useEffect(() => {
    let actif = true;
    void (async () => {
      const lecture = lireMoi(REVISION_CLIENT);
      // Son échec se lit plus bas : il ne doit pas passer pour oublié d'ici là.
      lecture.catch(() => {});
      const base = await baseSiPossible();
      const connue = await personneConnue(base);
      if (!actif) return;
      if (connue !== undefined) {
        setSession((courante) =>
          courante.etat === 'chargement' ? { etat: 'a_verifier', moi: connue } : courante,
        );
      }
      const resolue = await resoudreSession(base, () => lecture);
      if (!actif) return;
      if (resolue.etat === 'connecte' && sansServeur.current) setRetours((n) => n + 1);
      // Une relecture qui trouve encore le serveur muet ne change rien à l'écran.
      setSession((courante) =>
        courante.etat === 'hors_ligne' && resolue.etat === 'hors_ligne' ? courante : resolue,
      );
      // Le serveur vient de répondre : le réseau est là, quoi qu'ait dit le navigateur (U5-D5).
      if (resolue.etat === 'connecte') setReseauPerdu(false);
      // Une personne que l'appareil connaît, en ligne ou non : sa file y est (1e-D12). Redemandé à
      // chaque relecture de la session, sans effet si le navigateur a déjà accordé la persistance.
      if ('moi' in resolue) void demanderLaPersistance();
    })();
    return () => {
      actif = false;
    };
  }, [essai]);

  // La seule porte de détection d'un compte supprimé depuis un autre appareil : la session
  // expirée, au démarrage comme en séance (2d-D4). Si le serveur le dit, l'appareil s'efface, puis
  // la page se recharge, sans regarder si l'écran a changé entre-temps : ce qui est effacé ne se
  // défait pas (2d-D5). Deux exceptions, où elle ferme seulement la session :
  // - sur une invitation ou un lien de secours, le rechargement perdrait le lien ;
  // - déjà sur l'adresse que rendrait le rechargement (effacement incomplet), il ferait une boucle ;
  //   l'effacement sera retenté à la prochaine ouverture.
  const expireePour = session.etat === 'expiree' ? session.moi.id : undefined;
  useEffect(() => {
    if (expireePour === undefined) return;
    void (async () => {
      const effacement = await verifierLaSuppression(await baseSiPossible(), expireePour);
      if (effacement === undefined) return;
      fermerSession();
      const adresse = adresseApresSuppression(effacement, true);
      const ecranDuLien = ['invitation', 'lien'].includes(route(location.pathname).ecran);
      if (ecranDuLien || location.pathname + location.search === adresse) return;
      rechargerSur(adresse);
    })().catch(() => {});
  }, [expireePour, fermerSession]);

  // Sans réseau, son retour relit la session : le bandeau disparaît, la session reprend. Le
  // navigateur ne dit pas tout : un serveur muet un moment (un déploiement, un portail) ne donne
  // aucun événement `online`. La page revenue au premier plan, puis chaque demi-minute, relit donc
  // aussi la session : l'écran éteint hors ligne ne reste pas sans issue (U5-D5). Il en va de même
  // quand c'est le navigateur qui a dit le réseau parti : son `online` peut ne jamais venir.
  const sansReseau = session.etat === 'hors_ligne' || session.etat === 'injoignable';
  const aRelire = sansReseau || reseauPerdu;
  useEffect(() => {
    if (!aRelire) return;
    const relire = () => setEssai((n) => n + 1);
    const relireSiVisible = () => {
      if (document.visibilityState === 'visible') relire();
    };
    window.addEventListener('online', relire);
    document.addEventListener('visibilitychange', relireSiVisible);
    const minuterie = setInterval(relireSiVisible, RELECTURE_SANS_RESEAU_MS);
    return () => {
      window.removeEventListener('online', relire);
      document.removeEventListener('visibilitychange', relireSiVisible);
      clearInterval(minuterie);
    };
  }, [aRelire]);

  // Le réseau perdu en cours de route (U5-D5) : le navigateur le dit, sans attendre un appel qui
  // échoue ni un rechargement. Au démarrage, c'est la session qui le dit : `navigator.onLine` peut
  // être faux alors que le serveur répond, et rien ne viendrait le démentir.
  useEffect(() => {
    const perdu = () => setReseauPerdu(true);
    const revenu = () => setReseauPerdu(false);
    window.addEventListener('offline', perdu);
    window.addEventListener('online', revenu);
    return () => {
      window.removeEventListener('offline', perdu);
      window.removeEventListener('online', revenu);
    };
  }, []);

  const moi = 'moi' in session ? session.moi : undefined;
  const horsLigne = session.etat === 'hors_ligne' || (reseauPerdu && session.etat === 'connecte');
  const sessionExpiree = session.etat === 'expiree';
  const langue = moi?.langue ?? langueDuNavigateur();
  useEffect(() => {
    document.documentElement.lang = langue;
  }, [langue]);

  const ecran = route(chemin);
  const attendLaSession = session.etat === 'a_verifier' && !vitDeLAppareil(ecran);
  // En session expirée, l'écran de connexion reste ouvert : c'est là que mène le bandeau.
  const cible =
    attendLaSession || (session.etat === 'expiree' && ecran.ecran === 'connexion')
      ? undefined
      : redirection(ecran, visiteurDe(session));
  useEffect(() => {
    if (cible !== undefined) {
      naviguer(cible, { remplacer: true });
    }
  }, [cible]);

  // Une adresse fausse (U5-D9) : l'écran le plus proche s'affiche, l'adresse devient la sienne, et
  // une ligne le dit. Une redirection (sans geste de la personne) la garde ; le premier pas que la
  // personne fait elle-même, un toucher ou une touche puis une navigation, ou « retour », l'efface.
  const [adresseFausse, setAdresseFausse] = useState(adresseFausseRetenue);
  const cheminInconnu = 'inconnu' in ecran;
  const cheminReel = ecran.ecran === 'cours' ? cheminDuCours(ecran.cours, ecran.onglet) : '/';
  useEffect(() => {
    if (!cheminInconnu) return;
    retenirAdresseFausse(true);
    setAdresseFausse(true);
    naviguer(cheminReel, { remplacer: true });
  }, [cheminInconnu, cheminReel]);
  useEffect(() => {
    if (!adresseFausse) return;
    // Un geste ne vaut que pour la navigation qui le suit de près : un toucher sans rapport ne
    // fait pas passer la redirection suivante pour un pas de la personne.
    let geste = 0;
    const noter = () => {
      geste = Date.now();
    };
    const oublier = () => {
      retenirAdresseFausse(false);
      setAdresseFausse(false);
    };
    const retirer = surNavigation(() => {
      if (Date.now() - geste < GESTE_RECENT_MS) oublier();
    });
    window.addEventListener('popstate', oublier);
    document.addEventListener('click', noter, true);
    document.addEventListener('keydown', noter, true);
    return () => {
      retirer();
      window.removeEventListener('popstate', oublier);
      document.removeEventListener('click', noter, true);
      document.removeEventListener('keydown', noter, true);
    };
  }, [adresseFausse]);

  // Le dernier écran montré hors de la notice : elle y ramène (U5-D10). Une adresse fausse n'en
  // est pas un.
  useEffect(() => {
    if (ecran.ecran !== 'confidentialite' && !cheminInconnu) retenirLeChemin(chemin);
  }, [chemin, ecran.ecran, cheminInconnu]);

  const contexte = useMemo(
    () => ({
      langue,
      t: textes[langue],
      moi,
      horsLigne,
      sessionExpiree,
      actualiserMoi,
      definirMoi,
      fermerSession,
    }),
    [langue, moi, horsLigne, sessionExpiree, actualiserMoi, definirMoi, fermerSession],
  );
  const { t } = contexte;

  let contenu: ComponentChildren;
  if (['confidentialite', 'mesure'].includes(ecran.ecran)) {
    // La notice s'ouvre à tous : elle n'attend pas la session, et reste lisible sans réseau ni
    // personne connue, sur la copie de l'appareil (1e-D15, S1-D8). L'écran de mesure ne lit rien :
    // il s'ouvre de même (M3-P7).
    contenu = <Ecran ecran={ecran} />;
  } else if (session.etat === 'injoignable') {
    contenu = (
      <>
        <p class="erreur" role="alert">
          {t.sans_connexion}
        </p>
        <button type="button" class="secondaire" onClick={() => setEssai((n) => n + 1)}>
          {t.reessayer}
        </button>
      </>
    );
  } else if (session.etat === 'chargement' || attendLaSession || cible !== undefined) {
    contenu = <p>{t.chargement}</p>;
  } else {
    contenu = <Ecran ecran={ecran} />;
  }

  let bandeau: ComponentChildren;
  if (session.etat === 'connecte' && session.stockageEnEchec) {
    bandeau = (
      <p class="erreur" role="alert" data-testid="alerte-stockage">
        {t.stockage_en_echec}
      </p>
    );
  } else if (horsLigne) {
    bandeau = (
      <p class="bandeau" role="status" data-testid="bandeau-session">
        {t.session_hors_ligne}
      </p>
    );
  } else if (session.etat === 'expiree' && ecran.ecran !== 'connexion') {
    bandeau = (
      <p class="bandeau" role="status" data-testid="bandeau-session">
        <LienInterne vers="/connexion">{t.session_expiree}</LienInterne>
      </p>
    );
  }

  if (adresseFausse) {
    bandeau = (
      <>
        {bandeau}
        <p class="bandeau" role="status" data-testid="adresse-fausse">
          {t.adresse_fausse}
        </p>
      </>
    );
  }

  return (
    <ContexteApp.Provider value={contexte}>
      <MiseEnPage
        serveurInjoignable={t.serveur_injoignable}
        versionAppareil={t.version_appareil}
        lienCompte={moi === undefined ? undefined : t.compte_lien}
        surLeCompte={ecran.ecran === 'compte'}
        lienNotice={t.notice_lien}
        bandeau={bandeau}
        cleEcran={cleDuFiletDEcran(ecran)}
        ecranEnErreur={t.ecran_en_erreur}
        recharger={t.recharger}
        lienAccueil={ecran.ecran === 'accueil' ? undefined : t.retour_accueil}
      >
        {contenu}
      </MiseEnPage>
    </ContexteApp.Provider>
  );
}
