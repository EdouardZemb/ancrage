/*
 * La section « Groupes » de l'administration : la liste des groupes avec leurs membres, l'ajout
 * et le retrait d'un membre, et la création d'un groupe (elle quitte `Admin.tsx`, 2b-D6).
 */
import { useState } from 'preact/hooks';
import { coursPerdusEnQuittant } from '../../domaine/cours-perdus.js';
import { appeler } from '../api.js';
import { ActionProtegee, MessageErreur } from '../composants.js';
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
    </li>
  );
}

export function SectionGroupes({ donnees, recharger }: PropsSection) {
  const action = useGeste(recharger);
  const { faire } = action;
  const [nom, setNom] = useState('');

  const creer = (evenement: Event) => {
    evenement.preventDefault();
    const nomGroupe = nom.trim();
    if (nomGroupe === '') {
      return;
    }
    void faire(
      async () => {
        await appeler('POST', '/api/admin/groupes', { nom: nomGroupe });
        setNom('');
      },
      formater(T.fait_groupe, { groupe: nomGroupe }),
    );
  };

  return (
    <section aria-labelledby="titre-groupes">
      <h3 id="titre-groupes">{T.groupes_titre}</h3>
      {donnees.groupes.length === 0 && <p>{T.groupe_aucun}</p>}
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
      <form onSubmit={creer}>
        <label for="nom-groupe">{T.groupe_nom}</label>
        <input
          id="nom-groupe"
          type="text"
          value={nom}
          autocomplete="off"
          onInput={(evenement) => setNom(evenement.currentTarget.value)}
        />
        <button type="submit" class="secondaire" disabled={action.occupe || nom.trim() === ''}>
          {T.groupe_creer}
        </button>
      </form>
      <MessageErreur message={action.erreur} />
      <MessageFait fait={action.fait} />
    </section>
  );
}
