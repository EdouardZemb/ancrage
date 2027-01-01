/*
 * Ce que l'administration lit du journal pour ses chiffres de classe (AD4-D2) : les réponses et les
 * examens d'un cours, groupés par personne, unité, manière, niveau et jour. La base additionne : une année de
 * réponses ne se relit pas ligne à ligne. Avec un seul `min`, SQLite prend les autres colonnes de la ligne qui
 * le porte : `premiereJuste` est celle de la première réponse. Les points et la note d'un examen ne sont pas lus. Une
 * réponse annulée (ADR-0021) ne compte nulle part, pas plus que son annulation.
 */
import type { LigneDUsage } from '../../domaine/utilisation.js';
import type { Base } from '../base/base.js';

/**
 * Le rang des réponses annulées : celles que nomme une annulation de la même personne, dans le même
 * cours. On part des annulations, rares, et chaque réponse se trouve par l'index
 * `evenement_personne_id` ; chercher l'`id` de chaque réponse parmi les annulations relirait le JSON
 * de chacune.
 */
const RANGS_ANNULES = `select reponse.rang
           from evenement annulation
           join evenement reponse
             on reponse.personne = annulation.personne
            and reponse.id = json_extract(annulation.resultat, '$.reponse')
            and reponse.cours = annulation.cours
          where annulation.type = 'annulation' and reponse.type = 'reponse'`;

/** Les lignes d'un cours, toutes personnes confondues : l'appelant garde celles qui comptent. */
export function lireUsage({ sqlite }: Base, cours: string): LigneDUsage[] {
  return sqlite
    .prepare<[string], LigneDUsage>(
      `select personne, unite, type, json_extract(resultat, '$.mode') as mode,
              json_extract(resultat, '$.niveau') as niveau,
              substr(repondu_a, 1, 10) as jour, count(*) as nombre,
              coalesce(sum(json_extract(resultat, '$.juste')), 0) as justes,
              min(repondu_a) as premiere,
              coalesce(json_extract(resultat, '$.juste'), 0) as premiereJuste
         from evenement
        where cours = ? and type in ('reponse', 'examen') and rang not in (${RANGS_ANNULES})
        group by personne, unite, type, mode, niveau, jour`,
    )
    .all(cours);
}

/** Les personnes dont une réponse ou un examen au moins compte, dans n'importe quel cours. */
export function personnesQuiOntRepondu({ sqlite }: Base): ReadonlySet<string> {
  return new Set(
    sqlite
      .prepare<[], string>(
        `select distinct personne from evenement
          where type in ('reponse', 'examen') and rang not in (${RANGS_ANNULES})`,
      )
      .pluck()
      .all(),
  );
}
