/*
 * La section « Inviter quelqu'un » de l'administration : créer une invitation, puis suivre celles qui
 * attendent. Le lien ne se montre qu'à sa création : le serveur n'en garde que l'empreinte. Une
 * invitation perdue ou erronée s'annule, et se refait.
 */
import { useState } from 'preact/hooks';
import { coursDesGroupes } from '../../domaine/cours-perdus.js';
import { appeler } from '../api.js';
import {
  ActionProtegee,
  BoutonConfirme,
  formaterDate,
  LienAPartager,
  MessageErreur,
} from '../composants.js';
import { formater } from '../cours/textes-cours.js';
import {
  type Donnees,
  type InvitationEnAttente,
  LIBELLES,
  type PropsSection,
  T,
} from './admin-commun.js';
import { basculer, Case } from './composants-admin.js';
import { MessageFait, useGeste } from './gestes-admin.js';

/** Les noms de ce qu'une invitation donne encore ; un groupe supprimé depuis ne donne rien. */
function nommer(ids: readonly string[], noms: ReadonlyMap<string, string>): string {
  return ids.flatMap((id) => noms.get(id) ?? []).join(', ') || T.aucun;
}

function InvitationsEnAttente(props: {
  invitations: readonly InvitationEnAttente[];
  donnees: Donnees;
  occupe: boolean;
  annuler: (invitation: InvitationEnAttente) => void;
}) {
  const { invitations, donnees, occupe, annuler } = props;
  const nomsGroupes = new Map(donnees.groupes.map(({ id, nom }) => [id, nom]));
  const titres = new Map(donnees.cours.map(({ id, titre }) => [id, titre]));
  return (
    <>
      <h4>{T.invitations_titre}</h4>
      {invitations.length === 0 && <p class="detail">{T.invitations_aucune}</p>}
      {invitations.length > 0 && (
        <>
          <p class="detail">{T.invitations_aide}</p>
          <ul class="liste" data-testid="liste-invitations">
            {invitations.map((invitation) => {
              const echeance = formater(T.invitation_expire, {
                date: formaterDate(invitation.expireLe, 'fr'),
              });
              return (
                <li key={invitation.id}>
                  <p class="nom">{echeance}</p>
                  <p class="detail">
                    {T.groupes_de} : {nommer(invitation.groupes, nomsGroupes)}
                    <br />
                    {T.cours_de} : {nommer(invitation.cours, titres)}
                  </p>
                  <BoutonConfirme
                    libelle={T.invitation_annuler}
                    confirmer={LIBELLES.confirmer}
                    description={`${T.invitation_annuler} : ${echeance}`}
                    disabled={occupe}
                    onConfirme={() => annuler(invitation)}
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

export function SectionInvitation({ donnees, recharger }: PropsSection) {
  const action = useGeste(recharger);
  // Un seul groupe : c'est presque toujours lui, et l'oublier donnait un compte sans cours (AD3-D2).
  const [groupesCoches, setGroupes] = useState<ReadonlySet<string>>(
    () => new Set(donnees.groupes.length === 1 ? donnees.groupes.map(({ id }) => id) : []),
  );
  const [cours, setCours] = useState<ReadonlySet<string>>(new Set());
  const [lien, setLien] = useState<string | undefined>();
  // Un groupe coché a pu être supprimé depuis, plus bas dans l'écran.
  const groupes = donnees.groupes.map(({ id }) => id).filter((id) => groupesCoches.has(id));
  const sansCours =
    cours.size === 0 && coursDesGroupes(groupes, donnees.personnes, donnees.droits).length === 0;

  // Le lien affiché donne ce qui était coché : d'autres cases le retirent.
  const cocher = (changer: () => void) => {
    setLien(undefined);
    changer();
  };

  const inviter = () => {
    action.setFait(undefined);
    void action.lancer(async () => {
      // Sans groupe ni cours, la requête n'a pas de corps : une invitation sans octroi.
      const octroi = groupes.length + cours.size === 0 ? undefined : { groupes, cours: [...cours] };
      const reponse = await appeler<{ lien: string }>('POST', '/api/admin/invitations', octroi);
      setLien(reponse.lien);
      await recharger();
    });
  };

  const annuler = ({ id }: InvitationEnAttente) => {
    // C'est peut-être celle du lien affiché : le serveur ne dit pas laquelle.
    setLien(undefined);
    void action.faire(
      () => appeler('DELETE', `/api/admin/invitations/${encodeURIComponent(id)}`),
      T.fait_invitation_annulee,
    );
  };

  return (
    <section aria-labelledby="titre-inviter">
      <h3 id="titre-inviter">{T.inviter_titre}</h3>
      <form
        onSubmit={(evenement) => {
          evenement.preventDefault();
          if (!sansCours) {
            inviter();
          }
        }}
      >
        <p class="detail">{T.inviter_aide}</p>
        {donnees.groupes.length > 0 && (
          <fieldset>
            <legend>{T.inviter_groupes}</legend>
            {donnees.groupes.map((groupe) => (
              <Case
                key={groupe.id}
                libelle={groupe.nom}
                cochee={groupesCoches.has(groupe.id)}
                onChange={() => cocher(() => setGroupes(basculer(groupesCoches, groupe.id)))}
              />
            ))}
          </fieldset>
        )}
        {donnees.cours.length > 0 && (
          <fieldset>
            <legend>{T.inviter_cours}</legend>
            {donnees.cours.map((unCours) => (
              <Case
                key={unCours.id}
                libelle={unCours.titre}
                cochee={cours.has(unCours.id)}
                onChange={() => cocher(() => setCours(basculer(cours, unCours.id)))}
              />
            ))}
          </fieldset>
        )}
        {sansCours ? (
          <ActionProtegee
            libelle={T.inviter_creer}
            description={T.inviter_creer}
            question={T.inviter_sans_cours_question}
            consequences={[T.inviter_sans_cours_perte]}
            confirmer={T.inviter_sans_cours_confirmer}
            annuler={LIBELLES.annuler}
            disabled={action.occupe}
            onConfirme={inviter}
          />
        ) : (
          <button type="submit" class="principal" disabled={action.occupe}>
            {T.inviter_creer}
          </button>
        )}
      </form>
      <MessageErreur message={action.erreur} />
      {lien !== undefined && (
        <LienAPartager key={lien} lien={lien} t={LIBELLES} consigne={T.inviter_prete} annoncer />
      )}
      {donnees.invitations !== undefined && (
        <InvitationsEnAttente
          invitations={donnees.invitations}
          donnees={donnees}
          occupe={action.occupe}
          annuler={annuler}
        />
      )}
      <MessageFait fait={action.fait} />
    </section>
  );
}
