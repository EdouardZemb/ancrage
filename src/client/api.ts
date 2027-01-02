/*
 * Les appels à l'API du serveur. Le navigateur joint lui-même le cookie de session (`HttpOnly`,
 * que ce code ne lit jamais) et l'en-tête `Origin` que le serveur exige sur toute requête qui
 * modifie quelque chose.
 *
 * Un échec devient une `ErreurApi` dont le code est l'un de ceux que le serveur connaît : le corps
 * brut d'une erreur n'est jamais montré, un texte traduit le remplace (`erreurs.ts`).
 */
import { lirePonts, type PontServi } from '../domaine/cours/ponts-servis.js';
import type { CoteDemande } from '../domaine/ecoute/cotes.js';
import type { EvenementDuJournal } from '../domaine/journal/evenement.js';
import type { Signalement } from '../domaine/signalements.js';
import { type ReponseLimitee, requeteLimitee } from './requete.js';
import type { Langue } from './textes.js';

/** Les codes d'erreur que le serveur connaît : un autre code d'un corps de réponse devient `inconnue`. */
export const CODES_DU_SERVEUR = [
  'lien_invalide',
  'connexion_impossible',
  'requete',
  'trop_de_requetes',
  'derniere_passkey',
  'nom_deja_pris',
  // Un groupe qui a encore un membre ou un droit ne se supprime pas (AD3-D3).
  'groupe_utilise',
  'signalements_changes',
  'cours_a_verifier_sans_derogation',
  // Corriger une carte (ADR-0024) : changée depuis sa lecture, refusée par le contrôle, ou d'un cours fermé.
  'carte_changee',
  'correction_refusee',
  'cours_non_modifiable',
  'introuvable',
  'non_connecte',
  // Une requête qui nomme une autre personne que celle de la session (R21, R32, R36).
  'autre_personne',
  // Le compte du propriétaire ne se supprime pas depuis l'application (1e-D4).
  'proprietaire',
  // Une panne du serveur, qui ne dit rien de plus (1e-D14).
  'interne',
  // Une requête qui modifie quelque chose et dont l'`Origin` n'est pas celui du serveur (403).
  'origine',
] as const;

export type CodeErreur =
  | (typeof CODES_DU_SERVEUR)[number]
  // Pas de réponse du serveur, ou une réponse coupée en route (H1-D1).
  | 'reseau'
  // Une réponse qui n'est pas dans le format du serveur (un mandataire, une page d'erreur…).
  | 'inconnue';

const CODES_CONNUS: ReadonlySet<string> = new Set<string>(CODES_DU_SERVEUR);

export class ErreurApi extends Error {
  readonly statut: number;
  readonly code: CodeErreur;
  /**
   * Vrai pour un 401 `{"erreur":"compte_supprime"}` : le compte de l'en-tête `x-ancrage-personne`
   * est supprimé (2d-D3). Le code reste `non_connecte`, pour que chaque contrôle existant
   * de ce code garde son sens.
   */
  readonly compteSupprime: boolean;
  /** Le reste du corps de la réponse : ce qu'un refus dit de plus que son code. Jamais montré tel quel. */
  readonly corps: Readonly<Record<string, unknown>>;

  constructor(
    statut: number,
    code: CodeErreur,
    compteSupprime = false,
    corps: Readonly<Record<string, unknown>> = {},
  ) {
    super(`erreur de l'API : ${statut} ${code}`);
    this.name = 'ErreurApi';
    this.statut = statut;
    this.code = code;
    this.compteSupprime = compteSupprime;
    this.corps = corps;
  }
}

export type Methode = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * L'erreur d'une réponse en échec : le code d'un corps `{"erreur":"…"}`, ou celui que dit le
 * statut, ou `inconnue`. Un 401 `compte_supprime` est un `non_connecte` marqué (2d-D3).
 */
function erreurDeLaReponse(statut: number, corps: string): ErreurApi {
  try {
    const { erreur, ...reste } = JSON.parse(corps) as { erreur?: unknown };
    if (statut === 401 && erreur === 'compte_supprime') {
      return new ErreurApi(statut, 'non_connecte', true);
    }
    if (typeof erreur === 'string' && CODES_CONNUS.has(erreur)) {
      return new ErreurApi(statut, erreur as CodeErreur, false, reste);
    }
  } catch {
    // Pas du JSON : le statut seul parle.
  }
  if (statut === 401) {
    return new ErreurApi(statut, 'non_connecte');
  }
  return new ErreurApi(statut, statut === 429 ? 'trop_de_requetes' : 'inconnue');
}

/**
 * Envoie une requête à l'API et rend la réponse, quel que soit son statut. Le corps, s'il y en a un,
 * part en JSON ; sans corps, la requête n'a pas d'en-tête `content-type` : Fastify refuse un
 * `content-type` JSON sans corps par une erreur à lui, d'un autre format. `entetes` s'ajoutent aux
 * en-têtes de la requête. Un serveur qui se tait trop longtemps (`silence`) vaut une absence de réseau.
 */
async function demander(
  methode: Methode,
  chemin: string,
  corps: unknown,
  recuperer: typeof fetch,
  entetes: Readonly<Record<string, string>>,
  silence?: number,
): Promise<ReponseLimitee> {
  const init: RequestInit = { method: methode, credentials: 'same-origin' };
  const tous: Record<string, string> = { ...entetes };
  if (corps !== undefined) {
    tous['content-type'] = 'application/json';
    init.body = JSON.stringify(corps);
  }
  if (Object.keys(tous).length > 0) {
    init.headers = tous;
  }

  try {
    return await requeteLimitee(recuperer, chemin, init, silence);
  } catch {
    throw new ErreurApi(0, 'reseau');
  }
}

/** Le corps d'une réponse. @throws `ErreurApi` `reseau` s'il se coupe en route. */
async function lireLeCorps({ lire }: ReponseLimitee): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return await lire();
  } catch {
    throw new ErreurApi(0, 'reseau');
  }
}

const enTexte = (octets: Uint8Array): string => new TextDecoder().decode(octets);

/** Le JSON d'une réponse, ou `undefined` pour un 204. @throws `ErreurApi` pour un échec. */
async function lireLaReponse<T>(limitee: ReponseLimitee): Promise<T> {
  const { reponse } = limitee;
  if (!reponse.ok) {
    throw erreurDeLaReponse(reponse.status, enTexte(await lireLeCorps(limitee)));
  }
  if (reponse.status === 204) {
    return undefined as T;
  }
  const corps = enTexte(await lireLeCorps(limitee));
  try {
    return JSON.parse(corps) as T;
  } catch {
    throw new ErreurApi(reponse.status, 'inconnue');
  }
}

/** Appelle l'API (`demander`). Rend le JSON de la réponse, ou `undefined` pour un 204. */
export async function appeler<T = void>(
  methode: Methode,
  chemin: string,
  corps?: unknown,
  recuperer: typeof fetch = fetch,
  entetes: Readonly<Record<string, string>> = {},
  silence?: number,
): Promise<T> {
  return lireLaReponse<T>(await demander(methode, chemin, corps, recuperer, entetes, silence));
}

/** La réponse des routes `…/options` : les options WebAuthn, et la clé de la cérémonie. */
export interface ReponseOptions<Options> {
  options: Options;
  ceremonie: string;
}

/** La personne connectée (`GET /api/moi`). */
export interface Moi {
  id: string;
  nomAffiche: string;
  langue: Langue;
  proprietaire: boolean;
  /**
   * La date ISO de la création du compte. Absente d'un serveur d'avant le lot A1, et d'une identité que
   * l'application d'avant a rangée sur l'appareil (A1-D5).
   */
  creeLe?: string;
}

/** Un cours de la liste : le titre vient de l'API, jamais du code du client. */
export interface CoursResume {
  id: string;
  titre: string;
  langue: string;
  /** La personne corrige les cartes de ce cours (ADR-0024) ; absent sinon. */
  modifiable?: true;
}

/**
 * La personne dont l'écran est ouvert : celle sous laquelle le téléphone rangera ce qu'il lit
 * (liste des cours, contenu, journal : R32, R36), dont il envoie la file (R21), dont il supprime le
 * compte (1e-R13), lit les appareils (1e-R15), change le profil ou crée et annule le lien pour un
 * autre appareil. Le serveur la compare à celle de la session, et refuse (409 `autre_personne`) si
 * c'en est une autre : rien d'une autre personne n'est rendu pour être rangé chez elle, la file
 * d'une personne ne part jamais sous la session d'une autre, et l'écran d'une personne n'agit
 * jamais sur le compte d'une autre. Voir `src/serveur/entete-personne.ts`.
 */
const ENTETE_PERSONNE = 'x-ancrage-personne';

/** L'en-tête qui nomme `personne` ; aucun sans personne connue : le serveur ne contrôle rien. */
export function entetePersonne(personne: string | undefined): Record<string, string> {
  return personne === undefined ? {} : { [ENTETE_PERSONNE]: personne };
}

/**
 * Change le profil de la session (`PATCH /api/moi`, 1e-D6), au nom de `personne`, celle dont
 * l'écran est ouvert. Sur un téléphone partagé, une autre personne a pu se connecter entre-temps :
 * le serveur refuse (409 `autre_personne`) plutôt que de changer son profil. Un serveur d'avant le
 * lot 1e (un retour arrière) ignore l'en-tête et rend le profil de la session : s'il ne nomme pas
 * `personne`, c'est le même refus. L'écran ne prend jamais le profil d'une autre pour le sien, ni
 * ne le signale au téléphone.
 */
export async function modifierMoi(
  personne: string,
  changement: { nomAffiche?: string; langue?: Langue },
  recuperer: typeof fetch = fetch,
): Promise<Moi> {
  const modifie = await appeler<Moi | null>(
    'PATCH',
    '/api/moi',
    changement,
    recuperer,
    entetePersonne(personne),
  );
  if (modifie?.id !== personne) {
    throw new ErreurApi(200, 'autre_personne');
  }
  return modifie;
}

/**
 * Crée le lien de connexion pour un autre appareil (`POST /api/moi/lien`, 1e-D7), qui annule le
 * précédent, au nom de `personne` : sous la session d'une autre personne, le serveur refuse (409
 * `autre_personne`) plutôt que de montrer son lien et d'annuler le sien. Rend le lien.
 */
export async function creerLienDeConnexion(
  personne: string | undefined,
  recuperer: typeof fetch = fetch,
): Promise<string> {
  const { lien } = await appeler<{ lien: string }>(
    'POST',
    '/api/moi/lien',
    undefined,
    recuperer,
    entetePersonne(personne),
  );
  return lien;
}

/**
 * Annule le lien de connexion actif (`DELETE /api/moi/lien`, 1e-D7), au nom de `personne` : sous la
 * session d'une autre personne, le serveur refuse (409 `autre_personne`) plutôt que d'annuler le
 * sien.
 */
export function annulerLienDeConnexion(
  personne: string | undefined,
  recuperer: typeof fetch = fetch,
): Promise<void> {
  return appeler('DELETE', '/api/moi/lien', undefined, recuperer, entetePersonne(personne));
}

/**
 * Supprime le compte de la session (`DELETE /api/moi`, 1e-D4), au nom de `personne`, celle dont
 * l'écran demande la suppression (1e-R13). Sur un téléphone partagé, une autre personne a pu se
 * connecter entre-temps : le serveur refuse (409 `autre_personne`) plutôt que de supprimer son
 * compte, et exige l'en-tête (400 sans lui). Refusé aussi (409 `proprietaire`) pour le compte du
 * propriétaire. La session part avec le compte.
 */
export function supprimerSonCompte(
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<void> {
  return appeler('DELETE', '/api/moi', undefined, recuperer, { [ENTETE_PERSONNE]: personne });
}

/** Une session ouverte de la personne (`GET /api/moi/appareils`). */
export interface SessionOuverte {
  id: string;
  appareil: string;
  creeLe: string;
  utiliseLe: string;
  courante: boolean;
}

/** Une passkey enregistrée de la personne : `id` est l'identifiant WebAuthn, en base64url. */
export interface PasskeyEnregistree {
  id: string;
  appareil: string;
  creeLe: string;
  utiliseLe: string | null;
}

/** Les appareils de la personne (`GET /api/moi/appareils`). */
export interface ReponseAppareils {
  sessions: SessionOuverte[];
  passkeys: PasskeyEnregistree[];
  /**
   * Le lien de connexion encore utilisable, `null` sans lien (1e-D7). Absent d'un serveur d'avant
   * le lot 1e (ADR-0008, §3) : après un retour arrière, l'application précachée lit sa réponse.
   */
  lien?: { expireLe: string } | null;
}

/**
 * Les appareils de la personne de la session (`GET /api/moi/appareils`), lus au nom de `personne`,
 * celle dont l'écran est ouvert (1e-R15). L'écran dit ensuite au téléphone quelles passkeys garder :
 * sur un téléphone partagé, la liste d'une autre personne, signalée sous l'identifiant de la
 * première, ferait retirer ses passkeys. Le serveur refuse donc (409 `autre_personne`) si la session
 * est celle d'une autre personne. Sans personne connue, la requête ne nomme personne : le serveur ne
 * contrôle rien, comme pour l'application d'une version précédente.
 */
export function lireAppareils(
  personne: string | undefined,
  recuperer: typeof fetch = fetch,
): Promise<ReponseAppareils> {
  return appeler<ReponseAppareils>(
    'GET',
    '/api/moi/appareils',
    undefined,
    recuperer,
    entetePersonne(personne),
  );
}

/** L'en-tête par lequel l'application dit la révision de son code (AD4-D5). */
const ENTETE_REVISION = 'x-ancrage-revision';

/** La session se lit en quelques octets : un serveur muet se sait plus tôt qu'ailleurs (H1-D1). */
const SILENCE_DE_LA_SESSION_MS = 8000;

/**
 * La personne connectée, ou `undefined` sans session valide. C'est la requête de chaque ouverture :
 * elle dit au serveur quelle version cet appareil fait tourner (`revision`).
 */
export async function lireMoi(
  revision: string,
  recuperer: typeof fetch = fetch,
): Promise<Moi | undefined> {
  try {
    return await appeler<Moi>(
      'GET',
      '/api/moi',
      undefined,
      recuperer,
      { [ENTETE_REVISION]: revision },
      SILENCE_DE_LA_SESSION_MS,
    );
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.code === 'non_connecte') {
      return undefined;
    }
    throw erreur;
  }
}

/**
 * Le compte de `personne` est-il supprimé ? `GET /api/moi` sans session valide, avec son
 * identifiant en en-tête (2d-D4). Vrai seulement si le serveur le dit ; un 200, un autre 401 (un
 * ancien serveur), le réseau ou une panne rendent `false`. Ne lève jamais.
 */
export async function compteSupprime(
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<boolean> {
  try {
    await appeler<Moi>('GET', '/api/moi', undefined, recuperer, entetePersonne(personne));
    return false;
  } catch (erreur) {
    return erreur instanceof ErreurApi && erreur.compteSupprime;
  }
}

const estResume = (valeur: unknown): valeur is CoursResume => {
  const cours = valeur as Partial<CoursResume> | null;
  return (
    typeof cours === 'object' &&
    cours !== null &&
    typeof cours.id === 'string' &&
    typeof cours.titre === 'string' &&
    typeof cours.langue === 'string'
  );
};

/**
 * La liste des cours que `personne` peut lire (`GET /api/cours`). Le serveur refuse (409) si la
 * session est celle d'une autre personne. Une réponse qui n'a pas la forme du serveur est une
 * erreur : la liste sert à confirmer qu'un cours n'est plus accessible, et une liste mal formée ne
 * doit pas passer pour la liste des cours d'une personne.
 */
export async function listerCours(
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<CoursResume[]> {
  const liste = await appeler<unknown>('GET', '/api/cours', undefined, recuperer, {
    [ENTETE_PERSONNE]: personne,
  });
  if (!Array.isArray(liste) || !liste.every(estResume)) {
    throw new ErreurApi(200, 'inconnue');
  }
  return liste;
}

/**
 * Les ponts entre les cours de `personne` (`GET /api/ponts`, ADR-0028). Un serveur d'avant, qui n'a pas la
 * route, répond `introuvable`. Une réponse qui n'est pas une liste est une erreur : elle ne doit pas
 * vider les ponts de l'appareil.
 */
export async function listerPonts(
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<PontServi[]> {
  const ponts = await appeler<unknown>('GET', '/api/ponts', undefined, recuperer, {
    [ENTETE_PERSONNE]: personne,
  });
  if (!Array.isArray(ponts)) throw new ErreurApi(200, 'inconnue');
  return lirePonts(ponts);
}

/** L'empreinte d'un contenu : voir `src/serveur/routes-cours.ts`. */
const ENTETE_EMPREINTE = 'x-ancrage-empreinte';

/**
 * Ce que rend la lecture d'un cours : son contenu, avec l'empreinte que le serveur lui donne (aucune
 * pour un serveur de la version précédente), ou `inchange` : la copie dont on a envoyé l'empreinte
 * est encore celle du serveur.
 */
export type LectureDuCours = { contenu: unknown; empreinte: string | undefined } | 'inchange';

/**
 * Le contenu d'un cours (`GET /api/cours/:id`), qui ne sort que par ici (invariant 3), pour le
 * ranger chez `personne` : le serveur refuse (409) si la session est celle d'une autre personne.
 * Il est rendu tel que le serveur l'a servi : un serveur d'une autre version (un retour arrière)
 * peut le servir sous une autre forme. À contrôler (`coursServiUtilisable`) avant de le ranger ou
 * de l'afficher.
 *
 * `connue` est l'empreinte de la copie de l'appareil : si le contenu n'a pas changé, le serveur le
 * dit sans le renvoyer (204). À ne passer que pour une copie qu'on sait afficher. L'en-tête est à
 * l'application, et non `if-none-match`, que le tunnel retire (`src/serveur/routes-cours.ts`).
 */
export async function lireCours(
  id: string,
  personne: string,
  connue: string | undefined,
  recuperer: typeof fetch = fetch,
): Promise<LectureDuCours> {
  const limitee = await demander(
    'GET',
    `/api/cours/${encodeURIComponent(id)}`,
    undefined,
    recuperer,
    {
      [ENTETE_PERSONNE]: personne,
      ...(connue === undefined ? {} : { [ENTETE_EMPREINTE]: connue }),
    },
  );
  const { reponse } = limitee;
  if (reponse.status === 204) {
    if (connue === undefined) throw new ErreurApi(204, 'inconnue');
    return 'inchange';
  }
  const contenu = await lireLaReponse<unknown>(limitee);
  return { contenu, empreinte: reponse.headers.get(ENTETE_EMPREINTE) ?? undefined };
}

/**
 * Un son d'un cours (`GET /api/cours/:id/sons/:unite/:cote`, ADR-0017), au nom de `personne` :
 * ce que la voix dit d'un côté d'une carte, le thème qui l'annonce, ou un texte entier. `undefined` si le cours ne l'a pas (404).
 */
export function lireSon(
  cours: string,
  unite: string,
  cote: CoteDemande,
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<Uint8Array | undefined> {
  const chemin = `${encodeURIComponent(cours)}/sons/${encodeURIComponent(unite)}/${cote}`;
  return lireDesOctets(chemin, personne, recuperer);
}

/** Ce que rend `/api/cours/<chemin>`, au nom de `personne` ; `undefined` si le cours ne l'a pas (404). */
async function lireDesOctets(
  chemin: string,
  personne: string,
  recuperer: typeof fetch,
): Promise<Uint8Array | undefined> {
  const limitee = await demander('GET', `/api/cours/${chemin}`, undefined, recuperer, {
    [ENTETE_PERSONNE]: personne,
  });
  const { reponse } = limitee;
  if (reponse.status === 404) return undefined;
  const octets = await lireLeCorps(limitee);
  if (!reponse.ok) throw erreurDeLaReponse(reponse.status, enTexte(octets));
  return octets;
}

/** La table des mots d'un cours de langue (LG3-D6), telle qu'elle est servie ; `undefined` s'il n'en a pas. */
export async function lireLesMots(
  cours: string,
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<unknown> {
  const octets = await lireDesOctets(`${encodeURIComponent(cours)}/mots`, personne, recuperer);
  return octets === undefined ? undefined : JSON.parse(enTexte(octets));
}

/** Les sons d'un paquet de mots, bout à bout ; `undefined` si le cours ne l'a plus. */
export function lireUnPaquet(
  cours: string,
  paquet: string,
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<Uint8Array | undefined> {
  const chemin = `${encodeURIComponent(cours)}/mots/${encodeURIComponent(paquet)}`;
  return lireDesOctets(chemin, personne, recuperer);
}

/** Le modèle qui juge une réponse dite (`GET /api/voix`, ADR-0023). */
export interface DescriptionDuModele {
  /** En octets. */
  taille: number;
  /** Le SHA-256 du modèle, en hexadécimal. */
  empreinte: string;
  jetons: string;
}

/** La description du modèle ; `undefined` si le serveur n'en propose pas (la prod, pour l'instant). */
export async function lireLaVoix(
  recuperer: typeof fetch = fetch,
): Promise<DescriptionDuModele | undefined> {
  try {
    return await appeler<DescriptionDuModele>('GET', '/api/voix', undefined, recuperer);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.code === 'introuvable') return undefined;
    throw erreur;
  }
}

/** Une page du journal de la personne dans un cours (`GET /api/cours/:id/journal`). */
export interface PageJournal {
  evenements: EvenementDuJournal[];
  /** Le dernier numéro rendu : c'est le `depuis` de la lecture suivante. */
  curseur: number;
  /** Vrai s'il reste des événements après cette page. */
  suite: boolean;
}

const estEntierNaturel = (valeur: unknown): valeur is number =>
  Number.isSafeInteger(valeur) && (valeur as number) >= 0;

/**
 * Envoie un lot d'événements (`POST /api/cours/:id/journal`, de 1 à 500) de la file de
 * `personne`. Le serveur refuse le lot (409 `autre_personne`) si la session n'est pas la sienne.
 * Rend le nombre des nouveaux, `0` si le serveur les connaissait tous. Un succès qui n'a pas la
 * forme du serveur est une erreur : l'appelant ne doit jamais vider sa file sur une réponse qu'il
 * ne comprend pas.
 */
export async function envoyerJournal(
  cours: string,
  evenements: readonly EvenementDuJournal[],
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<{ acceptes: number }> {
  const reponse = await appeler<{ acceptes?: unknown } | null>(
    'POST',
    `/api/cours/${encodeURIComponent(cours)}/journal`,
    { evenements },
    recuperer,
    { [ENTETE_PERSONNE]: personne },
  );
  if (!estEntierNaturel(reponse?.acceptes)) {
    throw new ErreurApi(200, 'inconnue');
  }
  return { acceptes: reponse.acceptes };
}

/**
 * Envoie un signalement (`POST /api/cours/:id/signalements`, ADR-0016) de `personne`. Le serveur le
 * refuse (409 `autre_personne`) si la session n'est pas la sienne, et n'écrit pas de qui il vient.
 */
export function envoyerSignalement(
  cours: string,
  signalement: Signalement,
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<void> {
  return appeler(
    'POST',
    `/api/cours/${encodeURIComponent(cours)}/signalements`,
    signalement,
    recuperer,
    { [ENTETE_PERSONNE]: personne },
  );
}

/**
 * Les événements de `personne` dans ce cours après le numéro `depuis`, au plus 1000. Le serveur
 * refuse (409 `autre_personne`) si la session n'est pas la sienne : rien d'une autre personne
 * n'est rendu pour être rangé chez elle.
 */
export async function lireJournal(
  cours: string,
  depuis: number,
  personne: string,
  recuperer: typeof fetch = fetch,
): Promise<PageJournal> {
  const page = await appeler<Partial<PageJournal> | null>(
    'GET',
    `/api/cours/${encodeURIComponent(cours)}/journal?depuis=${depuis}`,
    undefined,
    recuperer,
    { [ENTETE_PERSONNE]: personne },
  );
  if (
    !Array.isArray(page?.evenements) ||
    !estEntierNaturel(page.curseur) ||
    typeof page.suite !== 'boolean'
  ) {
    throw new ErreurApi(200, 'inconnue');
  }
  return { evenements: page.evenements, curseur: page.curseur, suite: page.suite };
}
