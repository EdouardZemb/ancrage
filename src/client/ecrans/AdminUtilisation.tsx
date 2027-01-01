/*
 * La section « Utilisation » de l'administration (lot AD4) : les personnes à relancer, puis, par
 * cours, l'activité, les questions les plus ratées, l'avancement et ce qui sert, et enfin les versions
 * des appareils. Les nombres arrivent déjà masqués du serveur : `null` veut dire de une à quatre
 * personnes. Rien ne se modifie ici.
 */
import type { NombreMasque, Utilisation, UtilisationDUnCours } from '../../domaine/utilisation.js';
import type { Mesure, Periode, UsageCompare } from '../../domaine/utilisation-comparee.js';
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

/** Un jour `AAAA-MM-JJ`, comme « 30 nov. 2026 » : en UTC, le fuseau de l'appareil ne le décale pas. */
const DATE = new Intl.DateTimeFormat('fr', { dateStyle: 'medium', timeZone: 'UTC' });
const periode = ({ debut, fin }: Periode): string =>
  formater(T.compare_periode, {
    debut: DATE.format(new Date(debut)),
    fin: DATE.format(new Date(fin)),
  });

/** Les mesures qui sont des parts ; les autres sont des nombres. */
const PARTS: ReadonlySet<Mesure> = new Set(['reussite', 'difficiles', 'programme']);

function valeur(mesure: Mesure, n: number | null): string {
  if (n === null) return T.compare_sans;
  return PARTS.has(mesure) ? formater(T.compare_pourcent, { n }) : n.toLocaleString('fr');
}

function AvantApres(props: {
  titre: string;
  colonne: string;
  lignes: readonly { libelle: string; avant: string; maintenant: string }[];
}) {
  return (
    <table class="tableau avant-apres" aria-label={props.titre}>
      <thead>
        <tr>
          <th scope="col">{props.colonne}</th>
          <th scope="col">{T.compare_avant}</th>
          <th scope="col">{T.compare_maintenant}</th>
        </tr>
      </thead>
      <tbody>
        {props.lignes.map(({ libelle, avant, maintenant }) => (
          <tr key={libelle}>
            <th scope="row">{libelle}</th>
            <td>{avant}</td>
            <td>{maintenant}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Les mêmes chiffres sur deux périodes de quatre semaines (lot AD5). */
function Comparaison({ avant, maintenant, personnes, mesures, fonctions }: UsageCompare) {
  return (
    <>
      <h5>{T.compare_titre}</h5>
      <p class="detail">
        {formater(T.compare_periodes, { avant: periode(avant), maintenant: periode(maintenant) })}
      </p>
      {personnes === null || personnes === 0 ? (
        <p class="detail">{T.compare_trop_peu}</p>
      ) : (
        <>
          <p class="detail">{formater(T.compare_moyenne, { n: personnes })}</p>
          <AvantApres
            titre={T.compare_titre}
            colonne={T.compare_mesure}
            lignes={mesures.map(({ mesure, avant: a, maintenant: m }) => ({
              libelle: T[`compare_${mesure}`],
              avant: valeur(mesure, a),
              maintenant: valeur(mesure, m),
            }))}
          />
        </>
      )}
      <details>
        <summary>{T.compare_fonctions}</summary>
        <AvantApres
          titre={T.compare_fonctions}
          colonne={T.compare_fonction}
          lignes={fonctions.map(({ fonction, avant: a, maintenant: m }) => ({
            libelle: T[`fonction_${fonction}`],
            avant: nombre(a),
            maintenant: nombre(m),
          }))}
        />
      </details>
    </>
  );
}

/** Les libellés des quatre périodes, la plus récente en tête. */
const PERIODES = [T.activite_0, T.activite_1, T.activite_2, T.activite_3];

function UnCours({ cours }: { cours: UtilisationDUnCours }) {
  const { titre, personnes, activite, ratees, etapes, fonctions, comparaison } = cours;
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
          {comparaison !== undefined && <Comparaison {...comparaison} />}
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
