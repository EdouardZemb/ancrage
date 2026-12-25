/*
 * La section « Personnes » de l'administration (ancrage-donnees#39 : elle quitte `Admin.tsx`). Une
 * ligne par personne (AD2-D1) : son nom, sa dernière activité et ses appareils. La toucher ouvre sa
 * fiche : ses groupes, ses cours, le lien de secours, la déconnexion de ses
 * appareils, ses passkeys (que le propriétaire supprime, même la dernière : un téléphone perdu,
 * 1e-D8 ; sauf la sienne, AD1-D5) et la suppression de son compte, sauf pour le propriétaire (1e-D4). Chaque fiche a son
 * propre état d'échec, affiché dans la fiche (1f-D10).
 */
import { useState } from 'preact/hooks';
import { appeler, type PasskeyEnregistree } from '../api.js';
import {
  ActionProtegee,
  BoutonConfirme,
  formaterDate,
  LienAPartager,
  MessageErreur,
} from '../composants.js';
import { formater } from '../cours/textes-cours.js';
import { textes } from '../textes.js';
import { LIBELLES, type Personne, type PropsSection, T } from './admin-commun.js';
import { DetailPasskey, nomAppareil } from './detail-appareil.js';
import { type Fait, MessageFait, useGeste } from './gestes-admin.js';

/** Les noms d'après les identifiants ; l'identifiant lui-même si le nom n'est pas connu. */
function noms(ids: readonly string[], parId: ReadonlyMap<string, string>): string {
  return ids.length === 0 ? T.aucun : ids.map((id) => parId.get(id) ?? id).join(', ');
}

/** Les cours qu'elle a en son nom, puis ceux qu'elle ne tient que d'un groupe, qui le disent. */
function nomsDesCours(personne: Personne, titres: ReadonlyMap<string, string>): string {
  const parGroupe = (personne.droitsDeGroupe ?? [])
    .filter(({ cours }) => !personne.droits.includes(cours))
    .map(
      ({ cours, suspendu }) =>
        `${titres.get(cours) ?? cours} (${suspendu ? T.par_un_groupe_suspendu : T.par_un_groupe})`,
    );
  return [...personne.droits.map((id) => titres.get(id) ?? id), ...parGroupe].join(', ') || T.aucun;
}

/** Sa dernière activité et ses appareils, en une ligne ; sans la première devant un serveur d'avant. */
function resumeDActivite({ derniereActivite, nbAppareils: n }: Personne): string {
  // L'activité inconnue dit déjà qu'aucun appareil n'est connecté.
  if (derniereActivite === null) {
    return `${textes.fr.derniere_activite} : ${T.activite_inconnue}`;
  }
  const appareils = n === 1 ? T.un_appareil : formater(T.n_appareils, { n });
  return derniereActivite === undefined
    ? appareils
    : `${textes.fr.derniere_activite} : ${formaterDate(derniereActivite, 'fr')} · ${appareils}`;
}

/** Ce que le retrait d'une passkey ne ferme pas, et ce qu'il faudra ensuite (AD1-D6). */
function consequencesPourLaPasskey(personne: Personne, derniere: boolean): string[] {
  const { nbAppareils: n } = personne;
  return [
    T.retirer_passkey_perte,
    ...(derniere ? [T.retirer_passkey_derniere] : []),
    ...(n === 1 ? [T.retirer_passkey_un_appareil] : []),
    ...(n > 1 ? [formater(T.retirer_passkey_appareils, { n })] : []),
  ];
}

/** Les passkeys d'une personne, en français seulement (décision 2) : `textes.fr`, jamais `t`. */
function Passkeys(props: {
  personne: Personne;
  passkeys: readonly PasskeyEnregistree[];
  occupe: boolean;
  supprimer: (passkey: PasskeyEnregistree) => void;
}) {
  const { personne, passkeys, occupe, supprimer } = props;
  const derniere = passkeys.length === 1;
  // Personne ne pourrait lui donner un lien de secours : le serveur la refuse aussi (AD1-D5).
  const aGarder = derniere && personne.proprietaire;
  return (
    <>
      <p class="detail">
        <strong>{T.passkeys_titre}</strong>
      </p>
      {passkeys.length === 0 && <p class="detail">{T.aucune_passkey}</p>}
      {passkeys.length > 0 && (
        <ul class="sous-liste" aria-label={T.passkeys_titre}>
          {passkeys.map((passkey) => (
            <li key={passkey.id}>
              <span>
                {nomAppareil(passkey.appareil, textes.fr.appareil_autre)}
                <br />
                <span class="detail">
                  <DetailPasskey
                    creeLe={passkey.creeLe}
                    utiliseLe={passkey.utiliseLe}
                    langue="fr"
                    textes={textes.fr}
                  />
                </span>
              </span>
              {!aGarder && (
                <ActionProtegee
                  libelle={T.retirer_passkey}
                  description={`${T.retirer_passkey} : ${personne.nomAffiche}, ${nomAppareil(passkey.appareil, textes.fr.appareil_autre)}, ${formaterDate(passkey.creeLe, 'fr')}`}
                  question={formater(T.retirer_passkey_question, { nom: personne.nomAffiche })}
                  consequences={consequencesPourLaPasskey(personne, derniere)}
                  confirmer={T.retirer_passkey_confirmer}
                  annuler={LIBELLES.annuler}
                  disabled={occupe}
                  onConfirme={() => supprimer(passkey)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {aGarder && <p class="detail">{T.passkey_derniere_proprietaire}</p>}
    </>
  );
}

/**
 * La fiche d'une personne. Elle a son propre état d'échec, affiché après ses boutons : l'échec
 * d'une action ne parle que dans la fiche où l'on a touché, et l'action réussie suivante de cette
 * fiche l'efface (1f-D10).
 */
function LignePersonne(props: {
  personne: Personne;
  nomsGroupes: ReadonlyMap<string, string>;
  titresCours: ReadonlyMap<string, string>;
  recharger: () => Promise<void>;
  /** Le lien de secours montré dans cette fiche, s'il y en a un. */
  lien: string | undefined;
  montrerLien: (url: string) => void;
  /** Dit la suppression de ce compte, dont la fiche disparaît. */
  direSupprime: (fait: Fait) => void;
}) {
  const { personne, nomsGroupes, titresCours, recharger, lien, montrerLien } = props;
  const action = useGeste(recharger);
  const { faire } = action;
  const nom = personne.nomAffiche;
  const identifiant = encodeURIComponent(personne.id);

  const lienDeSecours = () => {
    action.setFait(undefined);
    return action.lancer(async () => {
      const { lien: url } = await appeler<{ lien: string }>(
        'POST',
        `/api/admin/personnes/${identifiant}/lien`,
      );
      montrerLien(url);
    });
  };

  const deconnecterAppareils = () =>
    faire(
      () => appeler('DELETE', `/api/admin/personnes/${identifiant}/sessions`),
      formater(T.fait_appareils, { nom }),
    );

  // L'identifiant de la passkey (du base64url) est encodé comme tout identifiant d'une adresse.
  const supprimerPasskey = (passkey: PasskeyEnregistree) =>
    faire(
      () =>
        appeler(
          'DELETE',
          `/api/admin/personnes/${identifiant}/passkeys/${encodeURIComponent(passkey.id)}`,
        ),
      formater(T.fait_passkey, { nom }),
    );

  const supprimerCompte = () =>
    faire(
      () => appeler('DELETE', `/api/admin/personnes/${identifiant}`),
      formater(T.fait_compte, { nom }),
      props.direSupprime,
    );

  return (
    <li>
      <details class="fiche">
        <summary>
          <span class="nom">
            <strong>{nom}</strong>
            {personne.proprietaire && <span class="badge">{T.proprietaire}</span>}
          </span>
          <span class="detail">{resumeDActivite(personne)}</span>
        </summary>
        <p class="detail">
          {T.groupes_de} : {noms(personne.groupes, nomsGroupes)}
          <br />
          {T.cours_de} :{' '}
          {personne.proprietaire ? T.tous_les_cours : nomsDesCours(personne, titresCours)}
          <br />
          {T.appareils_connectes} : {personne.nbAppareils}
        </p>
        {personne.passkeys !== undefined && (
          <Passkeys
            personne={personne}
            passkeys={personne.passkeys}
            occupe={action.occupe}
            supprimer={supprimerPasskey}
          />
        )}
        <p class="detail">{T.lien_secours_aide}</p>
        <div class="actions">
          <button
            type="button"
            class="secondaire"
            disabled={action.occupe}
            aria-label={`${T.lien_secours} : ${personne.nomAffiche}`}
            onClick={lienDeSecours}
          >
            {T.lien_secours}
          </button>
          <BoutonConfirme
            libelle={T.deconnecter_appareils}
            confirmer={textes.fr.confirmer}
            description={`${T.deconnecter_appareils} : ${personne.nomAffiche}`}
            disabled={action.occupe}
            onConfirme={deconnecterAppareils}
          />
          {/* Les passkeys sont le signe d'un serveur du lot 1e ou plus récent : d'avant, la route de
            suppression n'existe pas (après un retour arrière, l'application précachée la
            proposerait pour rien, 1f-D10). */}
          {!personne.proprietaire && personne.passkeys !== undefined && (
            <ActionProtegee
              libelle={T.supprimer_compte}
              description={`${T.supprimer_compte} : ${personne.nomAffiche}`}
              question={formater(T.supprimer_compte_question, { nom: personne.nomAffiche })}
              consequences={[T.supprimer_compte_perte]}
              confirmer={T.supprimer_compte_confirmer}
              annuler={LIBELLES.annuler}
              disabled={action.occupe}
              onConfirme={supprimerCompte}
            />
          )}
        </div>
        <MessageErreur message={action.erreur} />
        <MessageFait fait={action.fait} />
        {lien !== undefined && (
          <LienAPartager
            key={lien}
            lien={lien}
            t={LIBELLES}
            consigne={T.lien_secours_pret}
            annoncer
          />
        )}
      </details>
    </li>
  );
}

export function SectionPersonnes({ donnees, recharger }: PropsSection) {
  // Un seul lien de secours est montré à la fois : celui qu'on vient de créer, dans sa fiche.
  const [lien, setLien] = useState<{ pour: string; url: string } | undefined>();
  const [supprime, setSupprime] = useState<Fait | undefined>();
  const nomsGroupes = new Map(donnees.groupes.map((groupe) => [groupe.id, groupe.nom]));
  const titresCours = new Map(donnees.cours.map((cours) => [cours.id, cours.titre]));

  return (
    <section aria-labelledby="titre-personnes">
      <h3 id="titre-personnes">{T.personnes_titre}</h3>
      <ul class="liste" data-testid="liste-personnes">
        {donnees.personnes.map((personne) => (
          <LignePersonne
            key={personne.id}
            personne={personne}
            nomsGroupes={nomsGroupes}
            titresCours={titresCours}
            recharger={recharger}
            lien={lien?.pour === personne.id ? lien.url : undefined}
            montrerLien={(url) => setLien({ pour: personne.id, url })}
            direSupprime={setSupprime}
          />
        ))}
      </ul>
      <MessageFait fait={supprime} />
    </section>
  );
}
