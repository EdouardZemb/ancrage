/*
 * Les corrections faites dans l'application, côté administration (ADR-0024) : qui corrige les cartes
 * d'un cours, ce que chacun a changé, de quoi l'annuler, et le fichier qui reporte le tout dans git.
 */
import { useState } from 'preact/hooks';
import { enTexte } from '../../domaine/corrections/saisie.js';
import { appeler } from '../api.js';
import { ActionProtegee, formaterDate, MessageErreur } from '../composants.js';
import { formater, TEXTES_COURS } from '../cours/textes-cours.js';
import {
  type Correction,
  type Editeur,
  type Editeurs,
  LIBELLES,
  type PropsSection,
  type Suivi,
  T,
} from './admin-commun.js';
import { Case } from './composants-admin.js';
import { MessageFait, useGeste } from './gestes-admin.js';

/** Les noms des champs et des états, les mêmes que sur l'écran de correction. */
const COMMUNS = TEXTES_COURS.fr;

const cheminDEditeur = ({ cours, personne }: Pick<Editeur, 'cours' | 'personne'>) =>
  `/api/admin/editeurs/${encodeURIComponent(cours)}/${encodeURIComponent(personne)}`;

export function SectionEditeurs({
  donnees,
  recharger,
  editeurs: { cours, editeurs },
}: PropsSection & { editeurs: Editeurs }) {
  const { faire, occupe, erreur, fait } = useGeste(recharger);
  const [choisi, setChoisi] = useState('');
  const [personne, setPersonne] = useState('');
  const [verifie, setVerifie] = useState(false);

  const nomDe = (id: string) =>
    donnees.personnes.find((candidate) => candidate.id === id)?.nomAffiche ?? T.sujet_inconnu;
  const estProprietaire = (id: string) =>
    donnees.personnes.some((candidate) => candidate.id === id && candidate.proprietaire);
  const titreDe = (id: string) => cours.find((candidat) => candidat.id === id)?.titre ?? id;
  const donner = (editeur: Pick<Editeur, 'cours' | 'personne' | 'verifie'>) =>
    faire(
      () => appeler('PUT', cheminDEditeur(editeur), { verifie: editeur.verifie }),
      formater(editeur.verifie ? T.fait_editeur_verifie : T.fait_editeur, {
        nom: nomDe(editeur.personne),
        cours: titreDe(editeur.cours),
      }),
    );
  const fermes = cours.filter(({ modifiable }) => !modifiable);

  return (
    <section aria-labelledby="titre-editeurs">
      <h3 id="titre-editeurs">{T.editeurs_titre}</h3>
      <p class="detail">{T.editeurs_aide}</p>
      {editeurs.length === 0 && <p>{T.editeurs_aucun}</p>}
      {editeurs.length > 0 && (
        <ul class="liste" data-testid="liste-editeurs">
          {editeurs.map((editeur) => {
            const noms = { nom: nomDe(editeur.personne), cours: titreDe(editeur.cours) };
            const verifier = editeur.verifie ? T.editeur_ne_verifie_plus : T.editeur_verifie;
            return (
              <li key={`${editeur.cours} ${editeur.personne}`}>
                <p class="nom">
                  <strong>{noms.nom}</strong>{' '}
                  {editeur.verifie && <span class="badge">{T.editeur_badge}</span>}
                </p>
                <p class="detail">{noms.cours}</p>
                {!editeur.apprend && <p class="detail">{T.editeur_sans_le_cours}</p>}
                <button
                  type="button"
                  class="secondaire"
                  disabled={occupe}
                  aria-label={`${verifier} : ${noms.nom}, ${noms.cours}`}
                  onClick={() => donner({ ...editeur, verifie: !editeur.verifie })}
                >
                  {verifier}
                </button>
                {/* Le propriétaire corrige toujours : il ne se retire que le droit de vérifier. */}
                {!estProprietaire(editeur.personne) && (
                  <ActionProtegee
                    libelle={T.retirer}
                    description={`${T.retirer} : ${noms.nom}, ${noms.cours}`}
                    question={formater(T.retirer_editeur_question, noms)}
                    consequences={[T.retirer_editeur_reste]}
                    confirmer={T.retirer_droit_confirmer}
                    annuler={LIBELLES.annuler}
                    disabled={occupe}
                    onConfirme={() =>
                      faire(
                        () => appeler('DELETE', cheminDEditeur(editeur)),
                        formater(T.fait_editeur_retire, noms),
                      )
                    }
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <form
        onSubmit={(evenement) => {
          evenement.preventDefault();
          void donner({ cours: choisi, personne, verifie });
        }}
      >
        <Choix
          libelle={T.droit_cours}
          id="editeur-cours"
          valeur={choisi}
          options={cours
            .filter(({ modifiable }) => modifiable)
            .map(({ id, titre }) => ({ id, nom: titre }))}
          onChange={setChoisi}
        />
        <Choix
          libelle={T.editeur_personne}
          id="editeur-personne"
          valeur={personne}
          options={donnees.personnes.map(({ id, nomAffiche }) => ({ id, nom: nomAffiche }))}
          onChange={setPersonne}
        />
        <Case
          libelle={T.editeur_case}
          cochee={verifie}
          onChange={() => setVerifie((avant) => !avant)}
        />
        <button
          type="submit"
          class="secondaire"
          disabled={occupe || choisi === '' || personne === ''}
        >
          {T.editeur_donner}
        </button>
      </form>
      {fermes.length > 0 && (
        <p class="detail">
          {formater(T.editeurs_fermes, { cours: fermes.map(({ titre }) => titre).join(', ') })}
        </p>
      )}
      <MessageErreur message={erreur} />
      <MessageFait fait={fait} />
    </section>
  );
}

function Choix(props: {
  libelle: string;
  id: string;
  valeur: string;
  options: readonly { id: string; nom: string }[];
  onChange(id: string): void;
}) {
  return (
    <>
      <label for={props.id}>{props.libelle}</label>
      <select
        id={props.id}
        value={props.valeur}
        onChange={({ currentTarget }) => props.onChange(currentTarget.value)}
      >
        <option value="">{T.droit_choisir}</option>
        {props.options.map(({ id, nom }) => (
          <option key={id} value={id}>
            {nom}
          </option>
        ))}
      </select>
    </>
  );
}

/** Une correction qui n'est ni annulée ni reprise dans git. */
const vit = ({ etat }: Correction) => etat !== 'annulee' && etat !== 'reportee';

export function SectionCorrections({ recharger, suivi }: PropsSection & { suivi: Suivi }) {
  const { faire, occupe, erreur, fait } = useGeste(recharger);
  const { corrections, enAttente, depuis, ecarts } = suivi;
  const nomDe = ({ auteur }: Correction) => auteur?.nom ?? T.correction_sans_auteur;

  // Les auteurs qui ont plus d'une correction vivante : pour une seule, son bouton suffit.
  const vivantes = corrections.filter(vit);
  const auteurs = new Map(
    vivantes.flatMap(({ auteur }) => (auteur ? [[auteur.id, auteur.nom]] : [])),
  );
  const nombreux = [...auteurs]
    .map(([id, nom]) => ({ id, nom, n: vivantes.filter((c) => c.auteur?.id === id).length }))
    .filter(({ n }) => n > 1);

  return (
    <section aria-labelledby="titre-corrections">
      <h3 id="titre-corrections">{T.corrections_titre}</h3>
      <p class="detail">{T.corrections_aide}</p>
      {corrections.length === 0 && <p>{T.corrections_aucune}</p>}
      {enAttente > 0 && depuis !== null && (
        <>
          <p>
            {formater(enAttente === 1 ? T.corrections_une_attente : T.corrections_attente, {
              n: enAttente,
              date: formaterDate(depuis, 'fr'),
            })}
          </p>
          <p>
            <a href="/api/admin/corrections/report" download>
              {T.corrections_telecharger}
            </a>
          </p>
        </>
      )}
      {ecarts.length > 0 && (
        <>
          <h4>{T.ecarts_titre}</h4>
          <p class="detail">{T.ecarts_aide}</p>
          <ul class="liste" data-testid="liste-ecarts">
            {ecarts.map(({ cours, carte, champ, git, montre }) => (
              <li key={`${cours} ${carte} ${champ}`}>
                <p class="detail">
                  {carte} · {COMMUNS[`corriger_champ_${champ}`]}
                </p>
                <p class="lignes">{formater(T.ecart_git, { texte: enTexte(git) })}</p>
                <p class="lignes">{formater(T.ecart_montre, { texte: enTexte(montre) })}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      {nombreux.map(({ id, ...noms }) => {
        return (
          <ActionProtegee
            key={id}
            libelle={formater(T.corrections_tout_annuler, noms)}
            description={formater(T.corrections_tout_annuler, noms)}
            question={formater(T.corrections_tout_annuler_question, noms)}
            consequences={[T.corrections_tout_annuler_reste]}
            confirmer={T.corrections_tout_annuler_confirmer}
            annuler={LIBELLES.annuler}
            disabled={occupe}
            onConfirme={() =>
              faire(
                () => appeler('POST', '/api/admin/corrections/annulations', { personne: id }),
                formater(T.fait_corrections_annulees, noms),
              )
            }
          />
        );
      })}
      <MessageErreur message={erreur} />
      <MessageFait fait={fait} />
      {corrections.length > 0 && (
        <ul class="liste" data-testid="liste-corrections">
          {corrections.map((correction) => {
            const { id, carte, question, champs, coursTitre, creeLe, etat } = correction;
            const nom = question ?? T.signalement_retire;
            return (
              <li key={id}>
                <p class="nom">
                  <strong>{nom}</strong>{' '}
                  <span class="badge">{COMMUNS[`corriger_etat_${etat}`]}</span>
                </p>
                <p class="detail">
                  {[
                    coursTitre ?? T.signalement_cours_absent,
                    carte,
                    nomDe(correction),
                    formaterDate(creeLe, 'fr'),
                  ].join(' · ')}
                </p>
                {champs.map(({ champ, avant, apres }) => (
                  <div key={champ}>
                    <p class="detail">{COMMUNS[`corriger_champ_${champ}`]}</p>
                    <del class="lignes">{enTexte(avant) || COMMUNS.corriger_vide}</del>
                    <ins class="lignes">{enTexte(apres) || COMMUNS.corriger_vide}</ins>
                  </div>
                ))}
                {vit(correction) && (
                  <button
                    type="button"
                    class="secondaire"
                    disabled={occupe}
                    aria-label={`${T.correction_annuler} : ${nom} (${carte})`}
                    onClick={() =>
                      faire(
                        () =>
                          appeler(
                            'POST',
                            `/api/admin/corrections/${encodeURIComponent(id)}/annulation`,
                          ),
                        formater(T.fait_correction_annulee, { nom }),
                      )
                    }
                  >
                    {T.correction_annuler}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
