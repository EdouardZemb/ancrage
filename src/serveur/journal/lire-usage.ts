/*
 * Ce que l'administration lit du journal pour ses chiffres de classe (AD4-D2) : les réponses et les
 * examens d'un cours, groupés par personne, unité, manière, niveau et jour. La base additionne : une année de
 * réponses ne se relit pas ligne à ligne. Les points et la note d'un examen ne sont pas lus.
 */
import type { LigneDUsage } from '../../domaine/utilisation.js';
import type { Base } from '../base/base.js';

/** Les lignes d'un cours, toutes personnes confondues : l'appelant garde celles qui comptent. */
export function lireUsage({ sqlite }: Base, cours: string): LigneDUsage[] {
  return sqlite
    .prepare<[string], LigneDUsage>(
      `select personne, unite, type, json_extract(resultat, '$.mode') as mode,
              json_extract(resultat, '$.niveau') as niveau,
              substr(repondu_a, 1, 10) as jour, count(*) as nombre,
              coalesce(sum(json_extract(resultat, '$.juste')), 0) as justes
         from evenement
        where cours = ? and type in ('reponse', 'examen')
        group by personne, unite, type, mode, niveau, jour`,
    )
    .all(cours);
}

/** Les personnes qui ont répondu au moins une fois, dans n'importe quel cours. */
export function personnesQuiOntRepondu({ sqlite }: Base): ReadonlySet<string> {
  return new Set(
    sqlite
      .prepare<[], string>(
        "select distinct personne from evenement where type in ('reponse', 'examen')",
      )
      .pluck()
      .all(),
  );
}
