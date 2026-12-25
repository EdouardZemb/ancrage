/*
 * La section « Groupes » de l'administration : la liste des groupes avec leurs membres, l'ajout
 * et le retrait d'un membre, le nom et la suppression d'un groupe vide, et la création d'un groupe (elle quitte `Admin.tsx`, 2b-D6).
 */
import { useState } from 'preact/hooks';
import { coursPerdusEnQuittant } from '../../domaine/cours-perdus.js';
import { NOM_GROUPE_MAX, nomValide } from '../../domaine/nom-affiche.js';
import { appeler } from '../api.js';
import { ActionProtegee, BoutonConfirme, MessageErreur } from '../composants.js';
import { formater } from '../cours/textes-cours.js';
import {
  type Donnees,
  type Groupe,
  LIBELLES,
  type Personne,
  type PropsSection,
  T,
} from './admin-commun.js';
import { MessageFait, useGeste } from './gestes-admin.js';

/** Les cours que cette personne n'aura plus hors du groupe, et sa progression (AD1-D4). */
function consequencesDuDepart(membre: Personne, groupe: Groupe, donnees: Donnees): string[] {
  const perdus = coursPerdusEnQuittant(membre, groupe.id, donnees.personnes, donnees.droits);
  if (perdus.length === 0) {
    return [T.retirer_membre_sans_perte];
  }
  const titres = new Map(donnees.cours.map(({ id, titre }) => [id, titre]));
  const cours = perdus.map((id) => titres.get(id) ?? id).join(', ');
  return [formater(T.retirer_membre_perte, { cours }), T.progression_gardee];
}

/**
 * Saisir le nom d'un groupe, neuf ou non. La règle du serveur est appliquée avant la requête : le
 * message dit la limite (AD3-D4).
 */
function FormulaireDeNom(props: {
  /** L'identifiant du champ. */
  id: string;
  libelle: string;
  bouton: string;
  depart: string;
  occupe: boolean;
  /** `vider` remet le champ à vide, une fois le groupe créé. */
  soumettre: (nom: string, vider: () => void) => void;
}) {
  const { id, libelle, bouton, depart, occupe, soumettre } = props;
  const [nom, setNom] = useState(depart);
  const [refuse, setRefuse] = useState(false);
  const idRefus = `${id}-refus`;

  const envoyer = (evenement: Event) => {
    evenement.preventDefault();
    const valide = nomValide(nom, NOM_GROUPE_MAX);
    setRefuse(valide === undefined);
    if (valide !== undefined) {
      soumettre(valide, () => setNom(''));
    }
  };

  return (
    <form onSubmit={envoyer}>
      <label for={id}>{libelle}</label>
      <input
        id={id}
        type="text"
        value={nom}
        autocomplete="off"
        aria-invalid={refuse}
        aria-describedby={refuse ? idRefus : undefined}
        onInput={(evenement) => setNom(evenement.currentTarget.value)}
      />
      {refuse && (
        <p class="erreur" id={idRefus} role="alert">
          {T.groupe_nom_trop_long}
        </p>
      )}
      <button type="submit" class="secondaire" disabled={occupe || nom.trim() === ''}>
        {bouton}
      </button>
    </form>
  );
}

/** Renommer le groupe, et le supprimer s'il n'a ni membre ni droit (AD3-D3). */
function GestesDuGroupe(props: {
  groupe: Groupe;
  vide: boolean;
  occupe: boolean;
  faire: ReturnType<typeof useGeste>['faire'];
}) {
  const { groupe, vide, occupe, faire } = props;
  const [renomme, setRenomme] = useState(false);
  const chemin = `/api/admin/groupes/${encodeURIComponent(groupe.id)}`;
  return (
    <>
      <div class="actions">
        <button
          type="button"
          class="secondaire"
          disabled={occupe}
          aria-expanded={renomme}
          aria-label={`${T.groupe_renommer} : ${groupe.nom}`}
          onClick={() => setRenomme(!renomme)}
        >
          {T.groupe_renommer}
        </button>
        {vide && (
          <BoutonConfirme
            libelle={T.groupe_supprimer}
            confirmer={LIBELLES.confirmer}
            description={`${T.groupe_supprimer} : ${groupe.nom}`}
            disabled={occupe}
            onConfirme={() =>
              faire(
                () => appeler('DELETE', chemin),
                formater(T.fait_groupe_supprime, { groupe: groupe.nom }),
              )
            }
          />
        )}
      </div>
      {renomme && (
        <FormulaireDeNom
          id={`nom-groupe-${groupe.id}`}
          libelle={T.groupe_nouveau_nom}
          bouton={LIBELLES.enregistrer}
          depart={groupe.nom}
          occupe={occupe}
          soumettre={(nom) =>
            faire(
              async () => {
                await appeler('PATCH', chemin, { nom });
                setRenomme(false);
              },
              formater(T.fait_groupe_renomme, { groupe: nom }),
            )
          }
        />
      )}
    </>
  );
}

function LigneGroupe(props: {
  groupe: Groupe;
  donnees: Donnees;
  membres: Personne[];
  candidates: Personne[];
  occupe: boolean;
  faire: ReturnType<typeof useGeste>['faire'];
}) {
  const { groupe, donnees, membres, candidates, occupe, faire } = props;
  const [choix, setChoix] = useState('');
  const chemin = `/api/admin/groupes/${encodeURIComponent(groupe.id)}/membres`;

  return (
    <li>
      <p class="nom">
        <strong>{groupe.nom}</strong>
      </p>
      {membres.length === 0 && <p class="detail">{T.groupe_sans_membre}</p>}
      {membres.length > 0 && (
        <ul class="sous-liste">
          {membres.map((membre) => (
            <li key={membre.id}>
              <span>{membre.nomAffiche}</span>
              <ActionProtegee
                libelle={T.retirer}
                description={`${T.retirer} : ${membre.nomAffiche}, ${groupe.nom}`}
                question={formater(T.retirer_membre_question, {
                  nom: membre.nomAffiche,
                  groupe: groupe.nom,
                })}
                consequences={consequencesDuDepart(membre, groupe, donnees)}
                confirmer={T.retirer_membre_confirmer}
                annuler={LIBELLES.annuler}
                disabled={occupe}
                onConfirme={() =>
                  faire(
                    () => appeler('DELETE', `${chemin}/${encodeURIComponent(membre.id)}`),
                    formater(T.fait_membre_retire, {
                      nom: membre.nomAffiche,
                      groupe: groupe.nom,
                    }),
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
      {candidates.length > 0 && (
        <div class="actions">
          <select
            aria-label={`${T.membre_choisir} (${groupe.nom})`}
            value={choix}
            onChange={(evenement) => setChoix(evenement.currentTarget.value)}
          >
            <option value="">{T.membre_choisir}</option>
            {candidates.map((personne) => (
              <option key={personne.id} value={personne.id}>
                {personne.nomAffiche}
              </option>
            ))}
          </select>
          <button
            type="button"
            class="secondaire"
            disabled={occupe || choix === ''}
            aria-label={`${T.membre_ajouter} : ${groupe.nom}`}
            onClick={() =>
              faire(
                async () => {
                  await appeler('POST', chemin, { personne: choix });
                  setChoix('');
                },
                formater(T.fait_membre_ajoute, {
                  nom: candidates.find(({ id }) => id === choix)?.nomAffiche ?? choix,
                  groupe: groupe.nom,
                }),
              )
            }
          >
            {T.membre_ajouter}
          </button>
        </div>
      )}
      {donnees.invitations !== undefined && (
        <GestesDuGroupe
          groupe={groupe}
          vide={
            membres.length === 0 &&
            !donnees.droits.some(({ sujet }) => sujet.type === 'groupe' && sujet.id === groupe.id)
          }
          occupe={occupe}
          faire={faire}
        />
      )}
    </li>
  );
}

export function SectionGroupes({ donnees, recharger }: PropsSection) {
  const action = useGeste(recharger);
  const { faire } = action;

  return (
    <section aria-labelledby="titre-groupes">
      <h3 id="titre-groupes">{T.groupes_titre}</h3>
      {donnees.groupes.length === 0 && <p>{T.groupe_aucun}</p>}
      {donnees.groupes.length > 0 && donnees.invitations !== undefined && (
        <p class="detail">{T.groupes_aide}</p>
      )}
      {donnees.groupes.length > 0 && (
        <ul class="liste" data-testid="liste-groupes">
          {donnees.groupes.map((groupe) => (
            <LigneGroupe
              key={groupe.id}
              groupe={groupe}
              donnees={donnees}
              membres={donnees.personnes.filter((personne) => personne.groupes.includes(groupe.id))}
              candidates={donnees.personnes.filter(
                (personne) => !personne.groupes.includes(groupe.id),
              )}
              occupe={action.occupe}
              faire={faire}
            />
          ))}
        </ul>
      )}
      <FormulaireDeNom
        id="nom-groupe"
        libelle={T.groupe_nom}
        bouton={T.groupe_creer}
        depart=""
        occupe={action.occupe}
        soumettre={(nom, vider) =>
          faire(
            async () => {
              await appeler('POST', '/api/admin/groupes', { nom });
              vider();
            },
            formater(T.fait_groupe, { groupe: nom }),
          )
        }
      />
      <MessageErreur message={action.erreur} />
      <MessageFait fait={action.fait} />
    </section>
  );
}
