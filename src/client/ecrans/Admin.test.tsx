// @vitest-environment happy-dom
/*
 * L'écran d'administration, sur un faux serveur (`fetch` simulé) : la liste des personnes, leurs
 * passkeys et la suppression d'un compte (lot 1e, décisions 4 et 8), puis l'état d'échec propre à
 * chaque fiche et la suppression que seul un serveur du lot 1e connaît (lot 1f, 1f-D10).
 */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Utilisation } from '../../domaine/utilisation.js';
import type { Moi, PasskeyEnregistree } from '../api.js';
import { formaterDate } from '../composants.js';
import { contexteAppDeTest, rendreDansLApp } from '../contexte.fixture.js';
import { json } from '../reponse.fixture.js';
import { textes, textesAdmin } from '../textes.js';
import { Admin } from './Admin.js';
import type {
  Correction,
  Droit,
  Editeurs,
  ElementSignale,
  Groupe,
  InvitationEnAttente,
  Suivi,
} from './admin-commun.js';

const PROPRIETAIRE = 'p-proprietaire';
const LERNENDE = 'p-lernende';
const GROUPE = 'g-test';
const COURS = 'cours-de-test';

const MOI: Moi = {
  id: PROPRIETAIRE,
  nomAffiche: 'Propriétaire Test',
  langue: 'fr',
  proprietaire: true,
};
const t = textes.fr;
const T = textesAdmin;

/** Une personne comme `GET /api/admin/personnes` la donne ; `passkeys` manque d'un serveur d'avant. */
interface PersonneServie {
  id: string;
  nomAffiche: string;
  proprietaire: boolean;
  groupes: string[];
  droits: string[];
  nbAppareils: number;
  /** Manquent d'un serveur d'avant. */
  droitsDeGroupe?: { cours: string; suspendu: boolean }[];
  derniereActivite?: string | null;
  passkeys?: PasskeyEnregistree[];
  creeLe?: string;
}

/** Le faux serveur : les personnes qu'il connaît, et ce qu'il a reçu. */
interface FauxServeur {
  personnes: PersonneServie[];
  droits: Droit[];
  groupes: Groupe[];
  /** Les invitations en attente ; `undefined` pour un serveur d'avant, qui n'a pas la route. */
  invitations: InvitationEnAttente[] | undefined;
  /** Le corps de la dernière invitation créée. */
  octroi: unknown;
  /** Les éléments signalés ; `undefined` pour un serveur d'avant, qui n'a pas la route. */
  signalements: ElementSignale[] | undefined;
  /** Les chiffres ; `undefined` pour un serveur d'avant, qui n'a pas la route. */
  utilisation: Utilisation | undefined;
  /** Qui corrige et les corrections ; `undefined` pour un serveur d'avant, qui n'a pas ces routes. */
  editeurs?: Editeurs;
  suivi?: Suivi;
  /** Les écritures reçues, dans l'ordre. */
  appels: string[];
  /** La suppression d'un compte répond 409 `proprietaire`, quelle que soit la personne. */
  refuseLesComptes: boolean;
  /** Les écritures qui échouent (500 `interne`), nommées comme dans `appels` : `POST lien <id>`… */
  echecs: Set<string>;
}

let serveur: FauxServeur;

/** Note une écriture reçue ; rend la réponse d'échec si `echecs` la nomme. */
function recevoir(appel: string): Response | undefined {
  serveur.appels.push(appel);
  return serveur.echecs.has(appel) ? json({ erreur: 'interne' }, 500) : undefined;
}

function repondre(url: string, methode: string, corps: unknown): Response {
  // Chaque segment est décodé : une adresse mal encodée n'aurait pas la forme d'une route.
  const segments = (url.split('?')[0] ?? '').split('/').map(decodeURIComponent);
  const [, api, admin, ressource, id, sous, passkey] = segments;
  if (url === '/api/cours') return json([{ id: COURS, titre: 'Cours Test', langue: 'de' }]);
  if (api !== 'api' || admin !== 'admin') return json({ erreur: 'introuvable' }, 404);
  if (ressource === 'groupes' && methode === 'PATCH') {
    const echec = recevoir(`PATCH groupe ${id}`);
    if (echec !== undefined) return echec;
    const { nom } = corps as { nom: string };
    serveur.groupes = serveur.groupes.map((groupe) =>
      groupe.id === id ? { ...groupe, nom } : groupe,
    );
    return json({ id, nom });
  }
  if (ressource === 'groupes' && methode === 'DELETE' && sous === undefined) {
    const echec = recevoir(`DELETE groupe ${id}`);
    if (echec !== undefined) return echec;
    serveur.groupes = serveur.groupes.filter((groupe) => groupe.id !== id);
    return new Response(null, { status: 204 });
  }
  if (ressource === 'groupes' && methode === 'DELETE') {
    return recevoir(`DELETE membre ${id} ${passkey}`) ?? new Response(null, { status: 204 });
  }
  if (ressource === 'groupes' && methode === 'POST') {
    const appel = id === undefined ? 'POST groupe' : `POST membre ${id}`;
    return recevoir(appel) ?? json({ id: 'g-neuf' }, 201);
  }
  if (ressource === 'groupes') return json(serveur.groupes);
  if (ressource === 'autorisations' && methode === 'DELETE') {
    return recevoir(`DELETE droit ${id}`) ?? new Response(null, { status: 204 });
  }
  if (ressource === 'autorisations' && methode === 'POST') {
    return recevoir('POST droit') ?? json({ id: 'd-neuf' }, 201);
  }
  if (ressource === 'autorisations') return json(serveur.droits);
  if (ressource === 'invitations' && methode === 'POST') {
    serveur.octroi = corps;
    return recevoir('POST invitation') ?? json({ lien: 'https://ancrage.test/invitation/essai' });
  }
  if (ressource === 'invitations' && serveur.invitations !== undefined) {
    if (methode === 'GET') return json(serveur.invitations);
    const echec = recevoir(`DELETE invitation ${id}`);
    if (echec !== undefined) return echec;
    serveur.invitations = serveur.invitations.filter((invitation) => invitation.id !== id);
    return new Response(null, { status: 204 });
  }
  if (ressource === 'signalements' && serveur.signalements !== undefined) {
    if (methode === 'GET') return json(serveur.signalements);
    const echec = recevoir(`DELETE signalements ${id} ${sous}`);
    if (echec !== undefined) return echec;
    const vus = Number(new URL(url, 'https://ancrage.test').searchParams.get('vus'));
    if (serveur.signalements.find(({ element }) => element === sous)?.total !== vus) {
      return json({ erreur: 'signalements_changes' }, 409);
    }
    serveur.signalements = serveur.signalements.filter(({ element }) => element !== sous);
    return new Response(null, { status: 204 });
  }
  if (ressource === 'editeurs' && serveur.editeurs !== undefined) {
    if (methode === 'GET') return json(serveur.editeurs);
    const verifie = (corps as { verifie?: boolean } | undefined)?.verifie;
    const echec = recevoir(`${methode} editeur ${id} ${sous} ${verifie}`);
    return echec ?? new Response(null, { status: 204 });
  }
  if (ressource === 'corrections' && serveur.suivi !== undefined) {
    if (methode === 'GET') return json(serveur.suivi);
    const qui = (corps as { personne?: string } | undefined)?.personne;
    return recevoir(`POST ${id} ${qui ?? sous}`) ?? new Response(null, { status: 204 });
  }
  if (ressource === 'utilisation' && serveur.utilisation !== undefined) {
    return json(serveur.utilisation);
  }
  if (ressource !== 'personnes') return json({ erreur: 'introuvable' }, 404);

  if (id === undefined) return json(serveur.personnes);
  const personne = serveur.personnes.find((candidate) => candidate.id === id);
  if (personne === undefined) return json({ erreur: 'introuvable' }, 404);

  if (sous === undefined && methode === 'DELETE') {
    serveur.appels.push(`DELETE compte ${id}`);
    if (serveur.refuseLesComptes || personne.proprietaire) {
      return json({ erreur: 'proprietaire' }, 409);
    }
    serveur.personnes = serveur.personnes.filter((candidate) => candidate.id !== id);
    return new Response(null, { status: 204 });
  }
  if (sous === 'passkeys' && passkey !== undefined && methode === 'DELETE') {
    serveur.appels.push(`DELETE passkey ${id} ${passkey}`);
    const gardees = (personne.passkeys ?? []).filter((candidate) => candidate.id !== passkey);
    // Une clé qui n'est pas à cette personne répond comme une clé inconnue.
    if (gardees.length === (personne.passkeys ?? []).length) {
      return json({ erreur: 'introuvable' }, 404);
    }
    personne.passkeys = gardees;
    return new Response(null, { status: 204 });
  }
  if (sous === 'lien' && methode === 'POST') {
    return recevoir(`POST lien ${id}`) ?? json({ lien: 'https://ancrage.test/lien/exemple' });
  }
  if (sous === 'sessions' && methode === 'DELETE') {
    const echec = recevoir(`DELETE sessions ${id}`);
    if (echec !== undefined) return echec;
    // Les appareils sont déconnectés : la liste relue le montre.
    personne.nbAppareils = 0;
    return new Response(null, { status: 204 });
  }
  return json({ erreur: 'introuvable' }, 404);
}

/** Deux passkeys : un identifiant avec des caractères qui s'encodent, pour vérifier l'adresse. */
const PASSKEY_TELEPHONE: PasskeyEnregistree = {
  id: 'passkey/telephone+1',
  appareil: 'Android',
  creeLe: '2026-10-10T08:00:00.000Z',
  utiliseLe: '2026-10-17T09:30:00.000Z',
};
const PASSKEY_AUTRE: PasskeyEnregistree = {
  id: 'passkey/autre+2',
  appareil: 'autre',
  creeLe: '2026-10-12T08:00:00.000Z',
  utiliseLe: null,
};

const definirMoi = vi.fn();

function afficher() {
  return rendreDansLApp(<Admin />, contexteAppDeTest({ langue: 'fr', moi: MOI, definirMoi }));
}

/** La fiche d'une personne dans la liste, une fois les données chargées. */
async function fiche(nom: string): Promise<HTMLElement> {
  const liste = await screen.findByTestId('liste-personnes');
  const trouvee = within(liste)
    .getAllByRole('listitem')
    .find((candidate) => within(candidate).queryByText(nom, { selector: 'strong' }) !== null);
  if (trouvee === undefined) throw new Error(`pas de fiche pour ${nom}`);
  return trouvee;
}

/** La phrase d'un geste réussi : annoncée, et elle a le focus (AD2-D6). */
async function attendreLeFait(texte: string): Promise<void> {
  const phrase = await screen.findByText(texte);
  expect(phrase.getAttribute('role')).toBe('status');
  await waitFor(() => expect(document.activeElement).toBe(phrase));
}

/** Touche le bouton nommé, qui ouvre un panneau, et rend ce panneau. */
function ouvrirLePanneau(nom: string): HTMLElement {
  const bouton = screen.getByRole('button', { name: nom });
  fireEvent.click(bouton);
  // Un second toucher au même endroit ne lance rien (AD1-D1).
  fireEvent.click(bouton);
  expect(serveur.appels).toEqual([]);
  return screen.getByRole('group', { name: /\?$/ });
}

/** Le corps JSON d'une requête, s'il y en a un. */
function corpsDe(init: RequestInit | undefined): unknown {
  return typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
}

beforeEach(() => {
  serveur = {
    personnes: [
      {
        id: PROPRIETAIRE,
        nomAffiche: 'Propriétaire Test',
        proprietaire: true,
        groupes: [],
        droits: [],
        nbAppareils: 1,
        passkeys: [{ ...PASSKEY_TELEPHONE, id: 'passkey/proprietaire+0' }],
      },
      {
        id: LERNENDE,
        nomAffiche: 'Lernende Test',
        proprietaire: false,
        groupes: [GROUPE],
        droits: [COURS],
        nbAppareils: 2,
        passkeys: [{ ...PASSKEY_TELEPHONE }, { ...PASSKEY_AUTRE }],
      },
    ],
    droits: [],
    groupes: [{ id: GROUPE, nom: 'Groupe Test' }],
    invitations: [],
    octroi: undefined,
    signalements: [],
    utilisation: undefined,
    appels: [],
    refuseLesComptes: false,
    echecs: new Set(),
  };
  vi.stubGlobal('fetch', async (entree: string | URL | Request, init?: RequestInit) =>
    repondre(String(entree), init?.method ?? 'GET', corpsDe(init)),
  );
  definirMoi.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('personnes', () => {
  it('admin_liste_les_personnes', async () => {
    afficher();

    const proprietaire = await fiche('Propriétaire Test');
    expect(within(proprietaire).getByText(T.proprietaire)).toBeTruthy();
    expect(proprietaire.textContent).toContain(`${T.groupes_de} : ${T.aucun}`);

    const lernende = await fiche('Lernende Test');
    expect(within(lernende).queryByText(T.proprietaire)).toBeNull();
    // Les noms viennent des groupes et des cours chargés, pas de leurs identifiants.
    expect(lernende.textContent).toContain(`${T.groupes_de} : Groupe Test`);
    expect(lernende.textContent).toContain(`${T.cours_de} : Cours Test`);
    expect(lernende.textContent).toContain(`${T.appareils_connectes} : 2`);
  });

  it('chaque_personne_tient_en_une_ligne_qui_s_ouvre', async () => {
    const [, eleve] = serveur.personnes;
    if (eleve === undefined) throw new Error('personnes de test');
    eleve.derniereActivite = '2026-12-23T19:14:00.000Z';
    afficher();

    const lernende = await fiche('Lernende Test');
    const details = lernende.querySelector('details');
    expect(details?.open).toBe(false);
    // La ligne dit le nom, la dernière activité et les appareils ; le reste est dans la fiche.
    const ligne = details?.querySelector('summary')?.textContent;
    expect(ligne).toBe(
      `Lernende Test${t.derniere_activite} : ${formaterDate('2026-12-23T19:14:00.000Z', 'fr')} · 2 appareils`,
    );
    // Un serveur d'avant ne donne pas la dernière activité ; un appareil se dit au singulier.
    const chef = await fiche('Propriétaire Test');
    expect(chef.querySelector('summary')?.textContent).toBe(
      `Propriétaire Test${T.proprietaire}1 appareil`,
    );
  });

  it('admin_montre_les_cours_recus_par_un_groupe', async () => {
    const lernende = serveur.personnes[1];
    if (lernende === undefined) throw new Error('personnes de test');
    lernende.droitsDeGroupe = [{ cours: COURS, suspendu: false }];
    const montre = async (cours: string) => {
      afficher();
      expect((await fiche('Lernende Test')).textContent).toContain(
        `${T.cours_de} : ${cours}${T.appareils_connectes}`,
      );
      cleanup();
    };

    // Son droit à elle l'emporte sur celui du groupe.
    await montre('Cours Test');
    lernende.droits = [];
    await montre('Cours Test (par un groupe)');
    lernende.droitsDeGroupe = [{ cours: COURS, suspendu: true }];
    await montre('Cours Test (par un groupe, suspendu)');
  });

  it('admin_dit_que_le_proprietaire_a_tous_les_cours', async () => {
    afficher();

    expect((await fiche('Propriétaire Test')).textContent).toContain(
      `${T.cours_de} : ${T.tous_les_cours}${T.appareils_connectes}`,
    );
  });

  it('admin_distingue_deux_personnes_du_meme_nom', async () => {
    const commune = { proprietaire: false, groupes: [], droits: [], nbAppareils: 0 };
    const [chef] = serveur.personnes;
    if (chef === undefined) throw new Error('personnes de test');
    const creeLe = '2026-12-01T09:00:00.000Z';
    serveur.personnes = [
      { ...chef, creeLe },
      { ...commune, id: 'p-1', nomAffiche: 'Mira', creeLe },
      { ...commune, id: 'p-2', nomAffiche: 'mira', creeLe: '2026-12-02T09:00:00.000Z' },
      { ...commune, id: 'abcdef', nomAffiche: 'Noa', creeLe },
      { ...commune, id: 'ghijkl', nomAffiche: 'Noa', creeLe },
    ];
    afficher();

    const date = formaterDate(creeLe, 'fr');
    expect(await fiche(`Mira (compte du ${date})`)).toBeTruthy();
    expect(
      await fiche(`mira (compte du ${formaterDate('2026-12-02T09:00:00.000Z', 'fr')})`),
    ).toBeTruthy();
    // Deux comptes de la même minute : le début de l'identifiant tranche.
    expect(await fiche(`Noa (compte du ${date}) · abcd`)).toBeTruthy();
    expect(await fiche(`Noa (compte du ${date}) · ghij`)).toBeTruthy();
    expect(await fiche('Propriétaire Test')).toBeTruthy();
  });

  it('admin_se_relit_au_retour_sur_la_page', async () => {
    afficher();
    await fiche('Lernende Test');
    serveur.personnes = serveur.personnes.map((personne) =>
      personne.id === LERNENDE ? { ...personne, nomAffiche: 'Neue Test' } : personne,
    );

    document.dispatchEvent(new Event('visibilitychange'));

    await screen.findByText('Neue Test', { selector: 'strong' });
  });

  it('admin_montre_la_derniere_activite_d_une_personne', async () => {
    const [chef, lernende] = serveur.personnes;
    if (chef === undefined || lernende === undefined) throw new Error('personnes de test');
    chef.derniereActivite = null;
    lernende.derniereActivite = '2026-12-23T19:14:00.000Z';
    afficher();

    expect((await fiche('Lernende Test')).textContent).toContain(
      `${t.derniere_activite} : ${formaterDate('2026-12-23T19:14:00.000Z', 'fr')}`,
    );
    // Sans session, il n'y a plus de date à lire.
    expect((await fiche('Propriétaire Test')).textContent).toContain(
      `${t.derniere_activite} : ${T.activite_inconnue}`,
    );
  });

  it('admin_sans_derniere_activite_devant_un_serveur_d_avant', async () => {
    afficher();

    expect((await fiche('Lernende Test')).textContent).not.toContain(t.derniere_activite);
  });

  it('admin_cree_un_lien_de_secours', async () => {
    afficher();
    const lernende = await fiche('Lernende Test');

    fireEvent.click(
      within(lernende).getByRole('button', { name: `${T.lien_secours} : Lernende Test` }),
    );

    expect((await within(lernende).findByTestId('lien-genere')).textContent).toBe(
      'https://ancrage.test/lien/exemple',
    );
    expect(serveur.appels).toEqual([`POST lien ${LERNENDE}`]);
    await attendreLeFait(T.lien_secours_pret);
  });

  it('deconnecter_ses_appareils_appelle_le_serveur_et_recharge', async () => {
    afficher();
    const lernende = await fiche('Lernende Test');
    expect(lernende.textContent).toContain(`${T.appareils_connectes} : 2`);
    const deconnecter = within(lernende).getByRole('button', {
      name: `${T.deconnecter_appareils} : Lernende Test`,
    });

    // Un seul toucher ne déconnecte rien : le bouton demande confirmation.
    fireEvent.click(deconnecter);
    expect(deconnecter.textContent).toBe(t.confirmer);
    expect(serveur.appels).toEqual([]);

    // Le second part vers le serveur, une seule fois, puis la liste est relue : le faux serveur
    // n'a plus d'appareil connecté à cette personne.
    fireEvent.click(deconnecter);
    await waitFor(() => expect(lernende.textContent).toContain(`${T.appareils_connectes} : 0`));
    expect(serveur.appels).toEqual([`DELETE sessions ${LERNENDE}`]);
    await attendreLeFait('Les appareils de Lernende Test sont déconnectés.');
    // Dans sa fiche, là où l'on a touché.
    expect(within(lernende).getByRole('status')).toBeTruthy();

    // Un geste qui échoue ensuite n'est pas dit réussi.
    serveur.echecs.add(`DELETE sessions ${LERNENDE}`);
    fireEvent.click(deconnecter);
    fireEvent.click(deconnecter);
    expect(await within(lernende).findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('l_erreur_d_une_action_s_affiche_dans_sa_fiche', async () => {
    // Le lien de secours de la première personne échoue ; la seconde n'a rien à voir avec lui.
    serveur.echecs.add(`POST lien ${LERNENDE}`);
    afficher();
    const ficheA = await fiche('Lernende Test');
    const ficheB = await fiche('Propriétaire Test');

    fireEvent.click(
      within(ficheA).getByRole('button', { name: `${T.lien_secours} : Lernende Test` }),
    );

    // L'échec se lit dans la fiche de A, après ses boutons, et nulle part ailleurs.
    expect((await within(ficheA).findByRole('alert')).textContent).toBe(t.erreur_interne);
    expect(within(ficheB).queryByRole('alert')).toBeNull();
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    // Une action réussie sur B ne touche pas l'échec de A.
    const deconnecterB = within(ficheB).getByRole('button', {
      name: `${T.deconnecter_appareils} : Propriétaire Test`,
    });
    fireEvent.click(deconnecterB);
    fireEvent.click(deconnecterB);
    await waitFor(() => expect(ficheB.textContent).toContain(`${T.appareils_connectes} : 0`));
    expect(within(ficheA).getByRole('alert').textContent).toBe(t.erreur_interne);

    // Une action réussie sur A efface son échec : plus aucune alerte.
    serveur.echecs.clear();
    fireEvent.click(
      within(ficheA).getByRole('button', { name: `${T.lien_secours} : Lernende Test` }),
    );
    expect(await within(ficheA).findByTestId('lien-genere')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

/** Les lignes de la liste des passkeys d'une fiche. */
function lignesDePasskeys(laFiche: HTMLElement): HTMLElement[] {
  return within(within(laFiche).getByRole('list', { name: T.passkeys_titre })).getAllByRole(
    'listitem',
  );
}

/** Le nom accessible du bouton qui supprime une passkey, avant le toucher qui confirme. */
function nomDeSuppression(personne: string, passkey: PasskeyEnregistree): string {
  const appareil = passkey.appareil === 'autre' ? t.appareil_autre : passkey.appareil;
  return `Retirer la passkey : ${personne}, ${appareil}, ${formaterDate(passkey.creeLe, 'fr')}`;
}

describe('passkeys', () => {
  it('admin_liste_les_passkeys_d_une_personne', async () => {
    // Une troisième personne n'a aucune passkey : l'écran le dit.
    serveur.personnes.push({
      id: 'p-sans-passkey',
      nomAffiche: 'Sans Passkey Test',
      proprietaire: false,
      groupes: [],
      droits: [],
      nbAppareils: 0,
      passkeys: [],
    });
    afficher();

    const lignes = lignesDePasskeys(await fiche('Lernende Test'));
    expect(lignes).toHaveLength(2);
    // Le type d'appareil, la création et le dernier usage.
    const [telephone, autre] = lignes.map((ligne) => ligne.textContent);
    expect(telephone).toContain('Android');
    expect(telephone).toContain(`${t.depuis} ${formaterDate(PASSKEY_TELEPHONE.creeLe, 'fr')}`);
    expect(telephone).toContain(
      `${t.derniere_reconnexion} ${formaterDate(PASSKEY_TELEPHONE.utiliseLe ?? '', 'fr')}`,
    );
    // « autre » est un mot à traduire ; une passkey qui n'a pas resservi le dit.
    expect(autre).toContain(t.appareil_autre);
    expect(autre).toContain(t.aucune_reconnexion);
    for (const ligne of lignes) {
      expect(within(ligne).getByRole('button').textContent).toBe('Retirer la passkey');
    }

    const sans = await fiche('Sans Passkey Test');
    expect(within(sans).getByText(T.aucune_passkey)).toBeTruthy();
    expect(within(sans).queryByRole('list', { name: T.passkeys_titre })).toBeNull();
  });

  it('admin_supprime_une_passkey', async () => {
    afficher();
    const lernende = await fiche('Lernende Test');
    const telephone = ouvrirLePanneau(nomDeSuppression('Lernende Test', PASSKEY_TELEPHONE));
    expect(telephone.textContent).toContain('Retirer cette passkey de Lernende Test ?');
    // Ses appareils connectés le restent (AD1-D6) ; il lui reste une passkey.
    expect(telephone.textContent).toContain('Ses 2 appareils connectés le restent');
    expect(telephone.textContent).toContain(T.deconnecter_appareils);
    expect(telephone.textContent).not.toContain(T.retirer_passkey_derniere);

    // La passkey part, son identifiant encodé dans l'adresse.
    fireEvent.click(within(telephone).getByRole('button', { name: T.retirer_passkey_confirmer }));
    await waitFor(() => expect(lignesDePasskeys(lernende)).toHaveLength(1));
    expect(serveur.appels).toEqual([`DELETE passkey ${LERNENDE} ${PASSKEY_TELEPHONE.id}`]);
    expect(lignesDePasskeys(lernende)[0]?.textContent).toContain(t.appareil_autre);

    // Même la dernière : le propriétaire retire ainsi la clé d'un téléphone perdu (1e-D8).
    serveur.appels = [];
    const derniere = ouvrirLePanneau(nomDeSuppression('Lernende Test', PASSKEY_AUTRE));
    expect(derniere.textContent).toContain(T.retirer_passkey_derniere);
    fireEvent.click(within(derniere).getByRole('button', { name: T.retirer_passkey_confirmer }));
    expect(await within(lernende).findByText(T.aucune_passkey)).toBeTruthy();
    expect(serveur.appels).toEqual([`DELETE passkey ${LERNENDE} ${PASSKEY_AUTRE.id}`]);
    await attendreLeFait('La passkey de Lernende Test est retirée.');
  });

  it('admin_dit_l_etat_des_appareils_au_retrait_d_une_passkey', async () => {
    const [, lernende] = serveur.personnes;
    if (lernende === undefined) throw new Error('personnes de test');
    const panneau = async (nbAppareils: number) => {
      lernende.nbAppareils = nbAppareils;
      afficher();
      await fiche('Lernende Test');
      const { textContent } = ouvrirLePanneau(nomDeSuppression('Lernende Test', PASSKEY_AUTRE));
      cleanup();
      return textContent;
    };

    expect(await panneau(1)).toContain(T.retirer_passkey_un_appareil);
    expect(await panneau(0)).not.toContain('connecté');
  });

  it('admin_garde_la_derniere_passkey_du_proprietaire', async () => {
    afficher();

    // Le bouton manque et l'écran dit pourquoi (AD1-D5) ; de deux, chacune se retire.
    const chef = await fiche('Propriétaire Test');
    expect(within(chef).getByText(T.passkey_derniere_proprietaire)).toBeTruthy();
    expect(within(chef).queryByRole('button', { name: /^Retirer la passkey/ })).toBeNull();
    cleanup();

    serveur.personnes[0]?.passkeys?.push({ ...PASSKEY_AUTRE });
    afficher();
    const aDeux = await fiche('Propriétaire Test');
    expect(within(aDeux).queryByText(T.passkey_derniere_proprietaire)).toBeNull();
    expect(within(aDeux).getAllByRole('button', { name: /^Retirer la passkey/ })).toHaveLength(2);
  });

  it('admin_supporte_un_serveur_sans_passkeys', async () => {
    // Après un retour arrière, l'application précachée lit la réponse d'un serveur d'avant le
    // lot 1e : ses personnes n'ont pas de champ `passkeys` (ADR-0008, §3).
    for (const personne of serveur.personnes) {
      delete personne.passkeys;
    }
    afficher();

    const lernende = await fiche('Lernende Test');
    expect(lernende.textContent).toContain(`${T.appareils_connectes} : 2`);
    // Rien n'est dit des passkeys, plutôt qu'« aucune » : on ne les connaît pas.
    expect(within(lernende).queryByRole('list', { name: T.passkeys_titre })).toBeNull();
    expect(within(lernende).queryByText(T.aucune_passkey)).toBeNull();
    expect(within(await fiche('Propriétaire Test')).queryByText(T.aucune_passkey)).toBeNull();
  });
});

describe('suppression d’un compte', () => {
  it('admin_supprime_un_compte', async () => {
    afficher();
    await fiche('Lernende Test');

    // Le panneau nomme la personne et dit ce qui est perdu.
    const panneau = ouvrirLePanneau(`${T.supprimer_compte} : Lernende Test`);
    expect(panneau.textContent).toContain('Supprimer le compte de Lernende Test ?');
    expect(panneau.textContent).toContain(T.supprimer_compte_perte);

    // Son bouton supprime le compte, et la liste est relue.
    fireEvent.click(within(panneau).getByRole('button', { name: T.supprimer_compte_confirmer }));
    await waitFor(() =>
      expect(screen.queryByText('Lernende Test', { selector: 'strong' })).toBeNull(),
    );
    expect(serveur.appels).toEqual([`DELETE compte ${LERNENDE}`]);
    expect(await fiche('Propriétaire Test')).toBeTruthy();
    // Sa fiche a disparu : la phrase est sous la liste.
    await attendreLeFait('Le compte de Lernende Test est supprimé.');
  });

  it('admin_pas_de_suppression_pour_le_proprietaire', async () => {
    afficher();

    // Le compte du propriétaire ne se supprime pas (1e-D4) ; ses autres actions restent.
    const proprietaire = await fiche('Propriétaire Test');
    expect(within(proprietaire).queryByRole('button', { name: /Supprimer le compte/ })).toBeNull();
    expect(
      within(proprietaire).getByRole('button', { name: `${T.lien_secours} : Propriétaire Test` }),
    ).toBeTruthy();
    // Une autre personne a le bouton.
    expect(
      within(await fiche('Lernende Test')).getByRole('button', {
        name: `${T.supprimer_compte} : Lernende Test`,
      }),
    ).toBeTruthy();
  });

  it('serveur_d_avant_le_lot_1e_sans_suppression_de_compte', async () => {
    // Un serveur d'avant le lot 1e ne connaît pas la suppression d'un compte, et ses personnes
    // n'ont pas de champ `passkeys` : l'application précachée n'offre pas le bouton (1f-D10).
    for (const personne of serveur.personnes) {
      delete personne.passkeys;
    }
    afficher();

    const lernende = await fiche('Lernende Test');
    // La fiche est bien là, avec ses autres actions.
    expect(
      within(lernende).getByRole('button', { name: `${T.lien_secours} : Lernende Test` }),
    ).toBeTruthy();
    expect(
      within(lernende).getByRole('button', { name: `${T.deconnecter_appareils} : Lernende Test` }),
    ).toBeTruthy();
    expect(within(lernende).queryByRole('button', { name: /Supprimer le compte/ })).toBeNull();
  });

  it('admin_suppression_refusee_dit_pourquoi_et_garde_la_personne', async () => {
    // La liste date d'avant : le serveur refuse un compte devenu celui du propriétaire.
    serveur.refuseLesComptes = true;
    afficher();
    await fiche('Lernende Test');
    const panneau = ouvrirLePanneau(`${T.supprimer_compte} : Lernende Test`);

    fireEvent.click(within(panneau).getByRole('button', { name: T.supprimer_compte_confirmer }));

    expect((await screen.findByRole('alert')).textContent).toBe(t.erreur_proprietaire);
    expect(serveur.appels).toEqual([`DELETE compte ${LERNENDE}`]);
    expect(await fiche('Lernende Test')).toBeTruthy();
  });
});

describe('droits et groupes', () => {
  const DROIT_DU_GROUPE: Droit = {
    id: 'd-groupe',
    cours: COURS,
    coursTitre: 'Cours Test',
    sujet: { type: 'groupe', id: GROUPE },
  };
  const DROIT_DE_LERNENDE: Droit = {
    ...DROIT_DU_GROUPE,
    id: 'd-lernende',
    sujet: { type: 'personne', id: LERNENDE },
  };

  /** Ajoute au groupe une seconde personne, sans droit à elle. */
  function ajouterAuGroupe() {
    serveur.personnes.push({
      id: 'p-zweite',
      nomAffiche: 'Zweite Test',
      proprietaire: false,
      groupes: [GROUPE],
      droits: [],
      nbAppareils: 0,
    });
  }

  it('retirer_un_droit_dit_qui_perd_le_cours', async () => {
    serveur.droits = [DROIT_DU_GROUPE];
    ajouterAuGroupe();
    afficher();
    await screen.findByTestId('liste-droits');

    const panneau = ouvrirLePanneau(`${T.retirer} : Cours Test, Groupe Test`);

    expect(panneau.textContent).toContain('Fermer « Cours Test » à « Groupe Test » ?');
    expect(panneau.textContent).toContain(
      '2 personnes perdent ce cours : Lernende Test, Zweite Test.',
    );
    expect(panneau.textContent).toContain(T.progression_gardee);
    fireEvent.click(within(panneau).getByRole('button', { name: T.retirer_droit_confirmer }));
    await attendreLeFait('Le droit de « Groupe Test » sur « Cours Test » est retiré.');
    expect(serveur.appels).toEqual(['DELETE droit d-groupe']);
  });

  it('retirer_un_droit_ne_compte_pas_qui_garde_le_cours', async () => {
    serveur.droits = [DROIT_DU_GROUPE, DROIT_DE_LERNENDE];
    ajouterAuGroupe();
    afficher();
    await screen.findByTestId('liste-droits');

    expect(ouvrirLePanneau(`${T.retirer} : Cours Test, Groupe Test`).textContent).toContain(
      '1 personne perd ce cours : Zweite Test.',
    );
    fireEvent.click(screen.getByRole('button', { name: t.annuler }));
    const sien = ouvrirLePanneau(`${T.retirer} : Cours Test, Lernende Test`).textContent;
    expect(sien).toContain(T.retirer_droit_sans_perte);
    expect(sien).not.toContain(T.progression_gardee);
  });

  it('retirer_un_membre_dit_les_cours_perdus', async () => {
    serveur.droits = [DROIT_DU_GROUPE];
    afficher();
    await screen.findByTestId('liste-groupes');

    const panneau = ouvrirLePanneau(`${T.retirer} : Lernende Test, Groupe Test`);

    expect(panneau.textContent).toContain('Retirer Lernende Test du groupe « Groupe Test » ?');
    expect(panneau.textContent).toContain('Cette personne perd : Cours Test.');
    expect(panneau.textContent).toContain(T.progression_gardee);
    fireEvent.click(within(panneau).getByRole('button', { name: T.retirer_membre_confirmer }));
    await attendreLeFait('Lernende Test n’est plus dans le groupe « Groupe Test ».');
    expect(serveur.appels).toEqual([`DELETE membre ${GROUPE} ${LERNENDE}`]);
  });

  it('ajouter_un_membre_ouvrir_un_droit_et_creer_un_groupe_se_disent', async () => {
    afficher();
    await screen.findByTestId('liste-groupes');

    fireEvent.change(screen.getByRole('combobox', { name: `${T.membre_choisir} (Groupe Test)` }), {
      target: { value: PROPRIETAIRE },
    });
    fireEvent.click(screen.getByRole('button', { name: `${T.membre_ajouter} : Groupe Test` }));
    await attendreLeFait('Propriétaire Test est dans le groupe « Groupe Test ».');

    fireEvent.change(screen.getByRole('combobox', { name: T.droit_cours }), {
      target: { value: COURS },
    });
    fireEvent.change(screen.getByRole('combobox', { name: T.droit_sujet }), {
      target: { value: `groupe:${GROUPE}` },
    });
    fireEvent.click(screen.getByRole('button', { name: T.droit_ouvrir }));
    await attendreLeFait('« Cours Test » est ouvert à « Groupe Test ».');

    fireEvent.input(screen.getByRole('textbox', { name: T.groupe_nom }), {
      target: { value: ' Neue Klasse ' },
    });
    fireEvent.click(screen.getByRole('button', { name: T.groupe_creer }));
    await attendreLeFait('Le groupe « Neue Klasse » est créé.');

    expect(serveur.appels).toEqual([`POST membre ${GROUPE}`, 'POST droit', 'POST groupe']);
  });

  it('creer_une_invitation_se_dit', async () => {
    serveur.droits = [DROIT_DU_GROUPE];
    afficher();

    // Le groupe unique est coché d'avance (AD3-D2).
    fireEvent.click(await screen.findByRole('button', { name: T.inviter_creer }));

    await attendreLeFait(T.inviter_prete);
    expect(serveur.appels).toEqual(['POST invitation']);
    expect(serveur.octroi).toEqual({ groupes: [GROUPE], cours: [] });

    // Changer une case retire le lien : il ne donne pas ce qui est coché maintenant.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Cours Test' }));
    expect(screen.queryByText(T.inviter_prete)).toBeNull();
  });

  it('une_invitation_sans_cours_previent_avant', async () => {
    afficher();
    await screen.findByRole('button', { name: T.inviter_creer });

    // Le groupe coché n'a aucun droit : le compte serait vide.
    const panneau = ouvrirLePanneau(T.inviter_creer);
    expect(panneau.textContent).toContain(T.inviter_sans_cours_perte);
    fireEvent.click(within(panneau).getByRole('button', { name: T.inviter_sans_cours_confirmer }));

    await attendreLeFait(T.inviter_prete);
    expect(serveur.appels).toEqual(['POST invitation']);
  });

  it('les_invitations_en_attente_se_voient_et_s_annulent', async () => {
    const expireLe = '2026-12-30T10:00:00.000Z';
    serveur.invitations = [
      { id: 'i-1', expireLe, groupes: [GROUPE, 'g-supprime'], cours: [COURS] },
      { id: 'i-2', expireLe: '2026-12-31T10:00:00.000Z', groupes: [], cours: [] },
    ];
    afficher();

    const [premiere, seconde] = within(await screen.findByTestId('liste-invitations')).getAllByRole(
      'listitem',
    );
    if (premiere === undefined || seconde === undefined) throw new Error('invitations de test');
    const echeance = `Valable jusqu’au ${formaterDate(expireLe, 'fr')}`;
    expect(premiere.textContent).toContain(echeance);
    // Un groupe supprimé depuis ne donne plus rien.
    expect(premiere.textContent).toContain(
      `${T.groupes_de} : Groupe Test${T.cours_de} : Cours Test`,
    );
    expect(seconde.textContent).toContain(`${T.groupes_de} : ${T.aucun}${T.cours_de} : ${T.aucun}`);

    const nom = `${T.invitation_annuler} : ${echeance}`;
    fireEvent.click(screen.getByRole('button', { name: nom }));
    expect(serveur.appels).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: `${t.confirmer} ${nom}` }));

    await attendreLeFait(T.fait_invitation_annulee);
    expect(serveur.appels).toEqual(['DELETE invitation i-1']);
    expect(screen.queryByText(echeance)).toBeNull();
  });

  it('renommer_un_groupe', async () => {
    afficher();
    fireEvent.click(
      await screen.findByRole('button', { name: `${T.groupe_renommer} : Groupe Test` }),
    );
    const champ = screen.getByRole('textbox', { name: T.groupe_nouveau_nom });
    expect(champ).toHaveProperty('value', 'Groupe Test');

    // Trop long : le message dit la limite, et rien ne part (AD3-D4).
    fireEvent.input(champ, { target: { value: 'x'.repeat(61) } });
    fireEvent.click(screen.getByRole('button', { name: t.enregistrer }));
    expect(screen.getByRole('alert').textContent).toBe(T.groupe_nom_trop_long);
    expect(T.groupe_nom_trop_long).toContain('60');
    expect(serveur.appels).toEqual([]);

    fireEvent.input(champ, { target: { value: 'Neue Klasse' } });
    fireEvent.click(screen.getByRole('button', { name: t.enregistrer }));
    await attendreLeFait('Le groupe s’appelle maintenant « Neue Klasse ».');
    expect(serveur.appels).toEqual([`PATCH groupe ${GROUPE}`]);
    expect(screen.queryByRole('textbox', { name: T.groupe_nouveau_nom })).toBeNull();
    expect(screen.getByRole('button', { name: `${T.groupe_renommer} : Neue Klasse` })).toBeTruthy();
  });

  it('seul_un_groupe_sans_membre_ni_droit_se_supprime', async () => {
    serveur.groupes.push({ id: 'g-vide', nom: 'Vide Test' }, { id: 'g-droit', nom: 'Droit Test' });
    serveur.droits = [{ ...DROIT_DU_GROUPE, sujet: { type: 'groupe', id: 'g-droit' } }];
    afficher();
    await screen.findByTestId('liste-groupes');

    const supprimer = (groupe: string) => `${T.groupe_supprimer} : ${groupe}`;
    expect(screen.queryByRole('button', { name: supprimer('Groupe Test') })).toBeNull();
    expect(screen.queryByRole('button', { name: supprimer('Droit Test') })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: supprimer('Vide Test') }));
    fireEvent.click(
      screen.getByRole('button', { name: `${t.confirmer} ${supprimer('Vide Test')}` }),
    );

    await attendreLeFait('Le groupe « Vide Test » est supprimé.');
    expect(serveur.appels).toEqual(['DELETE groupe g-vide']);
  });

  it('serveur_d_avant_sans_invitations_ni_gestes_sur_les_groupes', async () => {
    serveur.invitations = undefined;
    afficher();
    await screen.findByTestId('liste-groupes');

    expect(screen.queryByText(T.invitations_titre)).toBeNull();
    expect(screen.queryByText(T.groupes_aide)).toBeNull();
    expect(screen.queryByRole('button', { name: `${T.groupe_renommer} : Groupe Test` })).toBeNull();
  });

  it('retirer_un_membre_qui_garde_ses_cours_le_dit', async () => {
    serveur.droits = [DROIT_DU_GROUPE, DROIT_DE_LERNENDE];
    afficher();
    await screen.findByTestId('liste-groupes');

    const { textContent } = ouvrirLePanneau(`${T.retirer} : Lernende Test, Groupe Test`);

    expect(textContent).toContain(T.retirer_membre_sans_perte);
    expect(textContent).not.toContain(T.progression_gardee);
  });
});

describe('les erreurs signalées', () => {
  const SIGNALE: ElementSignale = {
    cours: COURS,
    coursTitre: 'Cours Test',
    element: 'c1000001',
    fichier: 'essai/cartes.yaml',
    texte: 'Herz',
    reponse: 'Organ im Brustkorb',
    total: 3,
    motifs: { autre: 1, reponse_fausse: 2 },
  };
  const DISPARU: ElementSignale = {
    cours: 'disparu',
    coursTitre: null,
    element: 'zzzzzzz1',
    fichier: null,
    texte: null,
    total: 1,
    motifs: { faute_de_frappe: 1 },
  };
  const liste = () => screen.findByTestId('liste-signalements');

  it('admin_liste_les_elements_signales_avec_le_nombre_de_chaque_motif', async () => {
    serveur.signalements = [SIGNALE, DISPARU];
    afficher();

    const [premier, second] = Array.from((await liste()).children);
    expect(premier.textContent).toContain('Herz');
    expect(premier.textContent).toContain('Réponse attendue : Organ im Brustkorb');
    expect(second.textContent).not.toContain('Réponse attendue');
    expect(premier.textContent).toContain('Cours Test · essai/cartes.yaml · c1000001');
    // Dans l'ordre des motifs.
    expect(Array.from(premier.querySelectorAll('ul li')).map((li) => li.textContent)).toEqual([
      `${T.signalement_reponse_fausse} : 2`,
      `${T.signalement_autre} : 1`,
    ]);
    expect(second.textContent).toContain(T.signalement_retire);
    expect(second.textContent).toContain(`${T.signalement_cours_absent} · zzzzzzz1`);
  });

  it('admin_traite_efface_l_element_et_relit_la_liste', async () => {
    serveur.signalements = [SIGNALE, DISPARU];
    afficher();
    const traite = { name: `${T.signalement_traite} : Herz (c1000001)` };

    fireEvent.click(within(await liste()).getByRole('button', traite));

    await waitFor(() => expect(screen.queryByRole('button', traite)).toBeNull());
    expect(serveur.appels).toEqual([`DELETE signalements ${COURS} c1000001`]);
    expect((await liste()).children).toHaveLength(1);
    await attendreLeFait('Les signalements de « Herz » sont effacés.');
  });

  /** Les titres des sections, dans l'ordre de l'écran, puis les liens du sommaire. */
  const titres = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
  const sommaire = () =>
    within(screen.getByRole('navigation', { name: T.admin_sommaire }))
      .getAllByRole('link')
      .map((lien) => lien.textContent);

  it('les_erreurs_signalees_passent_en_tete_et_y_restent_une_fois_traitees', async () => {
    serveur.signalements = [SIGNALE];
    afficher();
    await liste();
    expect(titres()[0]).toBe(T.signalements_titre);
    expect(sommaire()[0]).toBe(`${T.signalements_titre} (1)`);

    fireEvent.click(within(await liste()).getByRole('button'));

    expect(await screen.findByText(T.signalements_aucun)).toBeTruthy();
    // La section ne part pas sous le doigt ; à l'ouverture suivante, elle est revenue en bas.
    expect(titres()[0]).toBe(T.signalements_titre);
    cleanup();
    afficher();
    await fiche('Lernende Test');
    expect(titres()[4]).toBe(T.signalements_titre);
  });

  it('le_sommaire_mene_a_chaque_section', async () => {
    const amener = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    afficher();
    await fiche('Lernende Test');

    expect(sommaire()).toEqual([
      `${T.personnes_titre} (2)`,
      T.inviter_titre,
      `${T.groupes_titre} (1)`,
      T.droits_titre,
      `${T.signalements_titre} (0)`,
    ]);
    for (const [rang, lien] of screen
      .getAllByRole('link')
      .filter((a) => a.getAttribute('href')?.startsWith('#'))
      .entries()) {
      // Le clic est pris par l'écran : l'adresse ne change pas.
      expect(fireEvent.click(lien)).toBe(false);
      const titre = screen.getAllByRole('heading', { level: 3 })[rang];
      expect(document.activeElement).toBe(titre);
      expect(amener.mock.contexts.at(-1)).toBe(titre);
    }
  });

  it('admin_devant_un_serveur_sans_reponse_attendue', async () => {
    const { reponse: _, ...dAvant } = SIGNALE;
    serveur.signalements = [dAvant];
    afficher();

    expect((await liste()).textContent).toContain('Herz');
    expect((await liste()).textContent).not.toContain('Réponse attendue');
  });

  it('admin_dit_l_echec_de_traite_et_garde_l_element', async () => {
    serveur.signalements = [SIGNALE];
    serveur.echecs.add(`DELETE signalements ${COURS} c1000001`);
    afficher();

    fireEvent.click(within(await liste()).getByRole('button'));

    expect((await screen.findByRole('alert')).textContent).toBe(t.erreur_interne);
    expect((await liste()).children).toHaveLength(1);
  });

  it('admin_montre_les_signalements_arrives_depuis_au_lieu_de_les_effacer', async () => {
    serveur.signalements = [SIGNALE];
    afficher();
    const bouton = within(await liste()).getByRole('button');
    serveur.signalements = [{ ...SIGNALE, total: 4, motifs: { autre: 1, reponse_fausse: 3 } }];

    fireEvent.click(bouton);

    expect((await screen.findByRole('alert')).textContent).toBe(T.erreur_signalements_changes);
    expect((await liste()).textContent).toContain(`${T.signalement_reponse_fausse} : 3`);
  });

  it('admin_devant_un_serveur_d_avant_s_affiche_sans_erreur_signalee', async () => {
    serveur.signalements = undefined;
    afficher();

    expect(await screen.findByText(T.signalements_aucun)).toBeTruthy();
    expect(await fiche('Lernende Test')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Utilisation (AD4)', () => {
  const UTILISATION: Utilisation = {
    aRelancer: [
      { id: LERNENDE, raison: 'sans_activite' },
      { id: 'p-supprimee', raison: 'sans_reponse' },
    ],
    cours: [
      {
        cours: COURS,
        titre: 'Cours Test',
        personnes: 9,
        activite: [6, null, 0, 7],
        ratees: [
          {
            unite: 'abcd1234:inverse',
            fichier: 'essai/cartes/01.yaml',
            texte: 'Une question inventée',
            reponse: 'Sa réponse',
            erreur: 62,
            personnes: 8,
          },
        ],
        etapes: [
          { titre: 'Étape 2', enCours: true, personnes: 5, reussite: 71 },
          { titre: 'Étape 1', enCours: false, personnes: null, reussite: null },
        ],
        fonctions: [
          { fonction: 'cartes', personnes: 8 },
          { fonction: 'examen', personnes: null },
        ],
        comparaison: {
          avant: { debut: '2026-11-02', fin: '2026-11-29' },
          maintenant: { debut: '2026-11-30', fin: '2026-12-27' },
          personnes: 6,
          mesures: [
            { mesure: 'jours', avant: 3.5, maintenant: 4 },
            { mesure: 'reponses', avant: 120, maintenant: 90 },
            { mesure: 'reussite', avant: 78, maintenant: 81 },
            { mesure: 'difficiles', avant: 22, maintenant: 15 },
            { mesure: 'programme', avant: null, maintenant: null },
          ],
          fonctions: [{ fonction: 'ecoute', avant: 0, maintenant: null }],
        },
      },
    ],
    versions: { aJour: 5, ancienne: null, inconnue: 0 },
  };
  /** Le texte de chaque ligne d'une liste nommée. */
  const lignes = (nom: string) =>
    within(screen.getByRole('list', { name: nom }))
      .getAllByRole('listitem')
      .map((ligne) => ligne.textContent);

  it('l_utilisation_dit_les_chiffres_de_la_classe_et_masque_les_petits', async () => {
    serveur.utilisation = UTILISATION;
    serveur.invitations = [{ id: 'i1', expireLe: '2027-01-01', groupes: [], cours: [] }];
    serveur.personnes[1] = {
      ...serveur.personnes[1],
      derniereActivite: '2026-12-01T08:00:00.000Z',
    };
    afficher();
    await screen.findByRole('heading', { name: T.utilisation_titre });

    expect(lignes(T.relance_titre)).toEqual([
      `Lernende Test${T.relance_sans_activite.replace('{date}', formaterDate('2026-12-01T08:00:00.000Z', 'fr'))}`,
    ]);
    expect(screen.getByText(/^Invitations pas encore ouvertes : 1\./)).toBeTruthy();
    expect(lignes(T.activite_titre)).toEqual([
      '7 derniers jours6',
      'il y a 1 semainemoins de 5',
      'il y a 2 semaines0',
      'il y a 3 semaines7',
    ]);
    expect(screen.getByText('commencée par 5 · 71 % de réponses justes')).toBeTruthy();
    expect(screen.getByText('commencée par moins de 5')).toBeTruthy();
    expect(screen.getByText(/62 % de réponses fausses, 8 personnes/)).toBeTruthy();
    expect(lignes(T.fonctions_titre)).toEqual(['Cartes et quiz8', 'Examen d’essaimoins de 5']);
    expect(lignes(T.versions_titre)).toEqual([
      `${T.versions_aJour}5`,
      `${T.versions_ancienne}moins de 5`,
      `${T.versions_inconnue}0`,
    ]);
  });

  it('une_relance_dit_pourquoi_selon_ce_que_l_on_sait_du_compte', async () => {
    serveur.utilisation = {
      ...UTILISATION,
      aRelancer: [
        { id: LERNENDE, raison: 'sans_activite' },
        { id: 'p-muette', raison: 'sans_reponse' },
      ],
    };
    serveur.personnes = [
      { ...serveur.personnes[1], derniereActivite: null },
      {
        ...serveur.personnes[1],
        id: 'p-muette',
        nomAffiche: 'Muette Test',
        creeLe: '2026-12-01T08:00:00.000Z',
      },
    ];
    afficher();
    await screen.findByRole('heading', { name: T.utilisation_titre });
    const date = formaterDate('2026-12-01T08:00:00.000Z', 'fr');
    expect(lignes(T.relance_titre)).toEqual([
      `Lernende Test${T.relance_sans_appareil}`,
      `Muette Test${T.relance_sans_reponse.replace('{date}', date)}`,
    ]);
  });

  /** Les cases de chaque ligne d'un tableau nommé, sans son en-tête. */
  const cases = (nom: string) =>
    within(screen.getByRole('table', { name: nom, hidden: true }))
      .getAllByRole('row', { hidden: true })
      .slice(1)
      .map((ligne) => [...ligne.children].map((c) => c.textContent));

  it('la_comparaison_met_les_deux_periodes_cote_a_cote', async () => {
    serveur.utilisation = UTILISATION;
    afficher();
    await screen.findByRole('heading', { name: T.compare_titre });

    expect(screen.getByText(/^Avant : du 2 nov\. 2026 au 29 nov\. 2026\./)).toBeTruthy();
    expect(screen.getByText(/Après : du 30 nov\. 2026 au 27 déc\. 2026\./)).toBeTruthy();
    expect(screen.getByText(/dans les deux périodes \(6\)/)).toBeTruthy();
    expect(cases(T.compare_titre)).toEqual([
      [T.compare_jours, '3,5', '4'],
      [T.compare_reponses, '120', '90'],
      [T.compare_reussite, '78 %', '81 %'],
      [T.compare_difficiles, '22 %', '15 %'],
      [T.compare_programme, T.compare_sans, T.compare_sans],
    ]);
    expect(cases(T.compare_fonctions)).toEqual([[T.fonction_ecoute, '0', T.moins_de_cinq]]);
  });

  it('trop_peu_de_personnes_dans_les_deux_periodes_n_ont_pas_de_moyenne', async () => {
    const [cours] = UTILISATION.cours;
    const avec = (personnes: number | null) => ({
      ...UTILISATION,
      cours: [{ ...cours, comparaison: cours.comparaison && { ...cours.comparaison, personnes } }],
    });
    for (const personnes of [null, 0]) {
      serveur.utilisation = avec(personnes);
      afficher();
      await screen.findByText(T.compare_trop_peu);
      expect(screen.queryByRole('table', { name: T.compare_titre })).toBeNull();
      cleanup();
    }
  });

  it('un_serveur_d_avant_la_comparaison_garde_le_reste', async () => {
    const [{ comparaison: _, ...cours }] = UTILISATION.cours;
    serveur.utilisation = { ...UTILISATION, cours: [cours] };
    afficher();
    await screen.findByRole('list', { name: T.activite_titre });
    expect(screen.queryByRole('heading', { name: T.compare_titre })).toBeNull();
  });

  it('une_classe_de_moins_de_cinq_personnes_n_a_pas_de_chiffres', async () => {
    serveur.utilisation = {
      ...UTILISATION,
      aRelancer: [],
      cours: UTILISATION.cours.map((cours) => ({ ...cours, personnes: null })),
    };
    afficher();
    await screen.findByText(T.utilisation_trop_peu);
    expect(screen.getByText(T.relance_personne)).toBeTruthy();
    expect(screen.queryByRole('list', { name: T.activite_titre })).toBeNull();
  });

  it('sans_la_route_la_section_ne_se_montre_pas', async () => {
    afficher();
    await screen.findByTestId('liste-personnes');
    expect(screen.queryByRole('heading', { name: T.utilisation_titre })).toBeNull();
  });
});

describe('corriger dans l’application (ADR-0024)', () => {
  const EDITEURS: Editeurs = {
    cours: [
      { id: COURS, titre: 'Cours Test', modifiable: true },
      { id: 'cours/ferme', titre: 'Cours fermé', modifiable: false },
    ],
    editeurs: [],
  };
  const CORRECTION: Correction = {
    id: 'co-1',
    cours: COURS,
    coursTitre: 'Cours Test',
    carte: 'c1000001',
    question: 'rüsten',
    champs: [{ champ: 'aide', avant: null, apres: 'Mit dem Messer.' }],
    creeLe: '2027-01-02T10:00:00.000Z',
    etat: 'active',
    auteur: { id: LERNENDE, nom: 'Lernende Test' },
  };
  const AUCUNE: Suivi = { corrections: [], enAttente: 0, depuis: null, ecarts: [] };
  const choisir = (libelle: string, valeur: string) =>
    fireEvent.change(
      within(screen.getByRole('region', { name: T.editeurs_titre })).getByLabelText(libelle),
      { target: { value: valeur } },
    );

  it('un_serveur_d_avant_ne_montre_pas_les_deux_sections', async () => {
    afficher();
    await screen.findByText(T.droits_titre, { selector: 'h3' });
    expect(screen.queryByText(T.editeurs_titre)).toBeNull();
    expect(screen.queryByText(T.corrections_titre)).toBeNull();
  });

  it('donne_le_droit_a_une_personne_nommee_sur_un_cours_qui_se_corrige', async () => {
    serveur.editeurs = EDITEURS;
    afficher();
    const section = await screen.findByRole('region', { name: T.editeurs_titre });
    const options = [...section.querySelectorAll('option')].map((o) => o.textContent);
    // Ni le cours fermé, ni un groupe. Le propriétaire y est, pour se donner le droit de vérifier.
    expect(options).toEqual([
      T.droit_choisir,
      'Cours Test',
      T.droit_choisir,
      'Propriétaire Test',
      'Lernende Test',
    ]);
    expect(section.textContent).toContain('dans l’application : Cours fermé.');

    choisir(T.droit_cours, COURS);
    choisir(T.editeur_personne, LERNENDE);
    fireEvent.click(screen.getByLabelText(T.editeur_case));
    fireEvent.click(screen.getByRole('button', { name: T.editeur_donner }));

    await attendreLeFait(
      '« Lernende Test » peut corriger et vérifier les cartes de « Cours Test ».',
    );
    expect(serveur.appels).toEqual([`PUT editeur ${COURS} ${LERNENDE} true`]);
  });

  it('change_et_retire_un_droit_donne', async () => {
    serveur.editeurs = {
      ...EDITEURS,
      editeurs: [{ cours: COURS, personne: LERNENDE, verifie: true, apprend: false }],
    };
    afficher();
    const liste = await screen.findByTestId('liste-editeurs');
    expect(liste.textContent).toContain(T.editeur_sans_le_cours);
    const panneau = ouvrirLePanneau(`${T.retirer} : Lernende Test, Cours Test`);
    fireEvent.click(within(panneau).getByRole('button', { name: T.retirer_droit_confirmer }));
    await attendreLeFait('« Lernende Test » ne corrige plus les cartes de « Cours Test ».');

    fireEvent.click(
      screen.getByRole('button', {
        name: `${T.editeur_ne_verifie_plus} : Lernende Test, Cours Test`,
      }),
    );
    await attendreLeFait('« Lernende Test » peut corriger les cartes de « Cours Test ».');
    expect(serveur.appels).toEqual([
      `DELETE editeur ${COURS} ${LERNENDE} undefined`,
      `PUT editeur ${COURS} ${LERNENDE} false`,
    ]);
  });

  it('le_proprietaire_ne_se_retire_que_le_droit_de_verifier', async () => {
    serveur.editeurs = {
      ...EDITEURS,
      editeurs: [{ cours: COURS, personne: PROPRIETAIRE, verifie: true, apprend: true }],
    };
    afficher();
    const liste = await screen.findByTestId('liste-editeurs');
    const boutons = within(liste).getAllByRole('button');
    expect(boutons.map((bouton) => bouton.textContent)).toEqual([T.editeur_ne_verifie_plus]);
  });

  it('montre_chaque_correction_et_ce_qui_attend_d_etre_reporte', async () => {
    serveur.suivi = {
      ...AUCUNE,
      corrections: [CORRECTION, { ...CORRECTION, id: 'co-0', etat: 'annulee', auteur: null }],
      enAttente: 1,
      depuis: CORRECTION.creeLe,
    };
    afficher();
    const [premiere, annulee] = Array.from(
      (await screen.findByTestId('liste-corrections')).children,
    );
    expect(premiere.textContent).toContain('rüsten');
    expect(premiere.textContent).toContain('Cours Test · c1000001 · Lernende Test');
    expect(premiere.querySelector('ins')?.textContent).toBe('Mit dem Messer.');
    expect(premiere.querySelector('del')?.textContent).toBe('(vide)');
    expect(annulee.textContent).toContain(T.correction_sans_auteur);
    expect(within(annulee as HTMLElement).queryByRole('button')).toBeNull();
    expect(screen.getByText(/^1 correction attend/).textContent).toContain(
      formaterDate(CORRECTION.creeLe, 'fr'),
    );
    const lien = screen.getByText(T.corrections_telecharger);
    expect(lien.getAttribute('href')).toBe('/api/admin/corrections/report');
    expect(lien.hasAttribute('download')).toBe(true);
    // Une seule : son bouton suffit.
    expect(screen.queryByText(/^Annuler les/)).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: `${T.correction_annuler} : rüsten (c1000001)` }),
    );
    await attendreLeFait('La correction de « rüsten » est annulée.');
    expect(serveur.appels).toEqual(['POST co-1 annulation']);
  });

  it('annule_toutes_celles_d_une_personne', async () => {
    serveur.suivi = {
      ...AUCUNE,
      corrections: [CORRECTION, { ...CORRECTION, id: 'co-0', etat: 'ecartee' }],
      enAttente: 2,
      depuis: CORRECTION.creeLe,
    };
    afficher();
    await screen.findByTestId('liste-corrections');
    const panneau = ouvrirLePanneau('Annuler les 2 corrections de Lernende Test');
    fireEvent.click(
      within(panneau).getByRole('button', { name: T.corrections_tout_annuler_confirmer }),
    );
    await attendreLeFait('Les 2 corrections de « Lernende Test » sont annulées.');
    expect(serveur.appels).toEqual([`POST annulations ${LERNENDE}`]);
  });

  it('signale_ce_que_le_depot_dit_autrement', async () => {
    serveur.suivi = {
      ...AUCUNE,
      ecarts: [{ cours: COURS, carte: 'c1000001', champ: 'verso', git: 'A', montre: 'B' }],
    };
    afficher();
    const [ecart] = Array.from((await screen.findByTestId('liste-ecarts')).children);
    expect(ecart.textContent).toContain('Dépôt : A');
    expect(ecart.textContent).toContain('Application : B');
  });
});
