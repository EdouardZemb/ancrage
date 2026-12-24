/*
 * La section « Erreurs signalées » de l'administration (ADR-0016) : les éléments signalés, du plus
 * signalé au moins signalé, avec la réponse attendue, le nombre de chaque motif et de quoi retrouver l'élément dans le
 * contenu. Elle ne dit pas qui a signalé : le serveur ne le sait pas.
 */
import { MOTIFS } from '../../domaine/signalements.js';
import { appeler, ErreurApi } from '../api.js';
import { MessageErreur } from '../composants.js';
import { formater } from '../cours/textes-cours.js';
import { type PropsSection, T } from './admin-commun.js';
import { MessageFait, useGeste } from './gestes-admin.js';

export function SectionSignalements({ donnees, recharger }: PropsSection) {
  const { faire, occupe, erreur, fait } = useGeste(recharger);
  const { signalements } = donnees;

  // Des signalements arrivés depuis l'affichage ne s'effacent pas sans avoir été lus : la liste se
  // relit, et le refus se dit.
  const traiter = async (chemin: string, vus: number) => {
    try {
      await appeler('DELETE', `/api/admin/signalements/${chemin}?vus=${vus}`);
    } catch (echec) {
      if (echec instanceof ErreurApi && echec.statut === 409) await recharger();
      throw echec;
    }
  };

  return (
    <section aria-labelledby="titre-signalements">
      <h3 id="titre-signalements">{T.signalements_titre}</h3>
      <p class="detail">{T.signalements_aide}</p>
      {signalements.length === 0 && <p>{T.signalements_aucun}</p>}
      {signalements.length > 0 && (
        <ul class="liste" data-testid="liste-signalements">
          {signalements.map((signale) => {
            const { cours, coursTitre, element, fichier, texte, reponse, total, motifs } = signale;
            const nom = texte ?? T.signalement_retire;
            const chemin = `${encodeURIComponent(cours)}/${encodeURIComponent(element)}`;
            return (
              <li key={chemin}>
                <p class="nom">
                  <strong>{nom}</strong>
                </p>
                {typeof reponse === 'string' && (
                  <p>{formater(T.signalement_reponse, { reponse })}</p>
                )}
                <p class="detail">
                  {[coursTitre ?? T.signalement_cours_absent, fichier, element]
                    .filter((morceau) => morceau !== null)
                    .join(' · ')}
                </p>
                <ul class="sous-liste">
                  {MOTIFS.filter((motif) => motifs[motif] !== undefined).map((motif) => (
                    <li key={motif}>
                      {T[`signalement_${motif}`]} : {motifs[motif]}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  class="secondaire"
                  disabled={occupe}
                  aria-label={`${T.signalement_traite} : ${nom} (${element})`}
                  onClick={() =>
                    faire(() => traiter(chemin, total), formater(T.fait_signalements, { nom }))
                  }
                >
                  {T.signalement_traite}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <MessageErreur message={erreur} />
      <MessageFait fait={fait} />
    </section>
  );
}
