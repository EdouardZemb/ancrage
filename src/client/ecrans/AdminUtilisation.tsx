/*
 * La section « Utilisation » de l'administration (lot AD4) : les personnes à relancer, puis, par
 * cours, l'activité, les questions les plus ratées, l'avancement et ce qui sert, et enfin les versions
 * des appareils. Les nombres arrivent déjà masqués du serveur : `null` veut dire de une à quatre
 * personnes. Rien ne se modifie ici.
 */
import type { NombreMasque, Utilisation, UtilisationDUnCours } from '../../domaine/utilisation.js';
import { formaterDate } from '../composants.js';
import { formater } from '../cours/textes-cours.js';
import { type Donnees, T } from './admin-commun.js';

const nombre = (personnes: NombreMasque): string =>
  personnes === null ? T.moins_de_cinq : String(personnes);

/** Des libellés et leur nombre de personnes, un par ligne. */
function Nombres(props: { titre: string; lignes: readonly (readonly [string, NombreMasque])[] }) {
  return (
    <ul class="sous-liste chiffres" aria-label={props.titre}>
      {props.lignes.map(([libelle, personnes]) => (
        <li key={libelle}>
          <span>{libelle}</span>
          <strong>{nombre(personnes)}</strong>
        </li>
      ))}
    </ul>
  );
}

function ARelancer({ donnees, utilisation }: { donnees: Donnees; utilisation: Utilisation }) {
  const personnes = new Map(donnees.personnes.map((personne) => [personne.id, personne]));
  const lignes = utilisation.aRelancer.flatMap(({ id, raison }) => {
    const personne = personnes.get(id);
    // Un compte supprimé entre les deux lectures.
    if (personne === undefined) return [];
    const { nomAffiche, creeLe, derniereActivite } = personne;
    if (raison === 'sans_reponse') {
      const date = creeLe === undefined ? '' : formaterDate(creeLe, 'fr');
      return [{ id, nomAffiche, texte: formater(T.relance_sans_reponse, { date }) }];
    }
    const texte =
      typeof derniereActivite === 'string'
        ? formater(T.relance_sans_activite, { date: formaterDate(derniereActivite, 'fr') })
        : T.relance_sans_appareil;
    return [{ id, nomAffiche, texte }];
  });
  const invitations = donnees.invitations?.length ?? 0;
  return (
    <>
      <h4>{T.relance_titre}</h4>
      {lignes.length === 0 && <p>{T.relance_personne}</p>}
      {lignes.length > 0 && (
        <ul class="sous-liste" aria-label={T.relance_titre}>
          {lignes.map(({ id, nomAffiche, texte }) => (
            <li key={id}>
              <span>
                <strong>{nomAffiche}</strong>
                <br />
                <span class="detail">{texte}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {invitations > 0 && (
        <p class="detail">{formater(T.relance_invitations, { n: invitations })}</p>
      )}
    </>
  );
}

function Ratees({ ratees }: Pick<UtilisationDUnCours, 'ratees'>) {
  if (ratees.length === 0) return <p class="detail">{T.ratees_aucune}</p>;
  return (
    <details>
      <summary>{formater(T.ratees_titre, { n: ratees.length })}</summary>
      <p class="detail">{T.ratees_aide}</p>
      <ul class="sous-liste">
        {ratees.map(({ unite, texte, reponse, fichier, erreur, personnes }) => (
          <li key={unite}>
            <span>
              <strong>{texte}</strong>
              <br />
              {reponse !== null && (
                <>
                  {formater(T.signalement_reponse, { reponse })}
                  <br />
                </>
              )}
              {formater(T.ratee_detail, { erreur, n: personnes })}
              <br />
              <span class="detail">
                {fichier} · {unite}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Etapes({ etapes }: Pick<UtilisationDUnCours, 'etapes'>) {
  const [premiere, ...autres] = etapes;
  if (premiere === undefined) return null;
  const liste = (lignes: typeof etapes) => (
    <ul class="sous-liste">
      {lignes.map(({ titre, enCours, personnes, reussite }) => (
        <li key={titre}>
          <span>
            {titre} {enCours && <span class="badge">{T.etape_en_cours}</span>}
            <br />
            <span class="detail">
              {formater(T.etape_commencee, { n: nombre(personnes) })}
              {reussite !== null && ` · ${formater(T.etape_reussite, { n: reussite })}`}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <h5>{T.etapes_titre}</h5>
      {liste([premiere])}
      {autres.length > 0 && (
        <details>
          <summary>{formater(T.etapes_avant, { n: autres.length })}</summary>
          {liste(autres)}
        </details>
      )}
    </>
  );
}

/** Les libellés des quatre périodes, la plus récente en tête. */
const PERIODES = [T.activite_0, T.activite_1, T.activite_2, T.activite_3];

function UnCours({ cours }: { cours: UtilisationDUnCours }) {
  const { titre, personnes, activite, ratees, etapes, fonctions } = cours;
  return (
    <>
      <h4>{titre}</h4>
      {personnes === null || personnes === 0 ? (
        <p class="detail">{T.utilisation_trop_peu}</p>
      ) : (
        <>
          <h5>{T.activite_titre}</h5>
          <p class="detail">{formater(T.activite_total, { n: personnes })}</p>
          <Nombres
            titre={T.activite_titre}
            lignes={activite.map((n, rang) => [PERIODES[rang], n] as const)}
          />
          <Etapes etapes={etapes} />
          <Ratees ratees={ratees} />
          <details>
            <summary>{T.fonctions_titre}</summary>
            <p class="detail">{T.fonctions_aide}</p>
            <Nombres
              titre={T.fonctions_titre}
              lignes={fonctions.map(
                ({ fonction, personnes: n }) => [T[`fonction_${fonction}`], n] as const,
              )}
            />
          </details>
        </>
      )}
    </>
  );
}

export function SectionUtilisation(props: { donnees: Donnees; utilisation: Utilisation }) {
  const { cours, versions } = props.utilisation;
  return (
    <section class="utilisation" aria-labelledby="titre-utilisation">
      <h3 id="titre-utilisation">{T.utilisation_titre}</h3>
      <p class="detail">{T.utilisation_aide}</p>
      <ARelancer {...props} />
      {cours.map((unCours) => (
        <UnCours key={unCours.cours} cours={unCours} />
      ))}
      <h4>{T.versions_titre}</h4>
      <p class="detail">{T.versions_aide}</p>
      <Nombres
        titre={T.versions_titre}
        lignes={[
          [T.versions_aJour, versions.aJour],
          [T.versions_ancienne, versions.ancienne],
          [T.versions_inconnue, versions.inconnue],
        ]}
      />
    </section>
  );
}
