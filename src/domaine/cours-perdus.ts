/*
 * Ce qu'un retrait fait perdre, pour le dire avant de retirer (AD1-D4) : qui perd un cours si un
 * droit s'en va, et quels cours perd une personne qui quitte un groupe. Un texte d'aide, calculé
 * d'après ce que l'administration a lu : le serveur reste seul à décider des droits (ADR-0001).
 */

export interface PersonneAvecDroits {
  id: string;
  /** Il a tous les cours : il n'en perd jamais. */
  proprietaire: boolean;
  /** Les identifiants de ses groupes. */
  groupes: readonly string[];
  /** Les droits qu'elle tient de ses groupes. Absents de la réponse d'un serveur d'avant. */
  droitsDeGroupe?: readonly { cours: string; suspendu: boolean }[];
}

export interface DroitAccorde {
  id: string;
  cours: string;
  /** Nul si le cours n'est plus chargé : le droit n'ouvre alors rien. */
  coursTitre: string | null;
  sujet: { type: 'personne' | 'groupe'; id: string };
}

/**
 * Les cours qui ne s'ouvrent pas aux groupes : « à vérifier », sans dérogation (invariant 9). C'est
 * une propriété du cours, que la fiche de n'importe quel membre révèle.
 */
function coursSuspendus(personnes: readonly PersonneAvecDroits[]): Set<string> {
  return new Set(
    // Stryker disable next-line ArrayDeclaration: équivalent, le texte que Stryker met dans la liste vide n'a pas de `suspendu`, et le filtre l'écarte
    personnes.flatMap(({ droitsDeGroupe = [] }) =>
      droitsDeGroupe.filter(({ suspendu }) => suspendu).map(({ cours }) => cours),
    ),
  );
}

/** Les cours que ces droits ouvrent à cette personne, ou à une personne neuve, membre de ces groupes. */
function coursOuverts(
  personne: string | undefined,
  groupes: readonly string[],
  droits: readonly DroitAccorde[],
  suspendus: ReadonlySet<string>,
): string[] {
  return droits
    .filter(({ cours, coursTitre, sujet }) => {
      if (coursTitre === null) {
        return false;
      }
      return sujet.type === 'personne'
        ? sujet.id === personne
        : groupes.includes(sujet.id) && !suspendus.has(cours);
    })
    .map(({ cours }) => cours);
}

/** Les cours qui s'ouvrent à une personne neuve, si elle entre dans ces groupes (AD3-D2). */
export function coursDesGroupes(
  groupes: readonly string[],
  personnes: readonly PersonneAvecDroits[],
  droits: readonly DroitAccorde[],
): string[] {
  return coursOuverts(undefined, groupes, droits, coursSuspendus(personnes));
}

/** Les personnes qui n'auront plus le cours de ce droit, une fois ce droit retiré. */
export function personnesQuiPerdent<P extends PersonneAvecDroits>(
  droit: DroitAccorde,
  personnes: readonly P[],
  droits: readonly DroitAccorde[],
): P[] {
  const suspendus = coursSuspendus(personnes);
  const restants = droits.filter(({ id }) => id !== droit.id);
  return personnes.filter(
    ({ id, proprietaire, groupes }) =>
      !proprietaire &&
      coursOuverts(id, groupes, droits, suspendus).includes(droit.cours) &&
      !coursOuverts(id, groupes, restants, suspendus).includes(droit.cours),
  );
}

/** Les cours que cette personne n'aura plus, une fois sortie de ce groupe ; chacun une fois. */
export function coursPerdusEnQuittant(
  personne: PersonneAvecDroits,
  groupe: string,
  personnes: readonly PersonneAvecDroits[],
  droits: readonly DroitAccorde[],
): string[] {
  if (personne.proprietaire) {
    return [];
  }
  const suspendus = coursSuspendus(personnes);
  const restants = personne.groupes.filter((id) => id !== groupe);
  const gardes = coursOuverts(personne.id, restants, droits, suspendus);
  const ouverts = coursOuverts(personne.id, personne.groupes, droits, suspendus);
  return [...new Set(ouverts)].filter((cours) => !gardes.includes(cours));
}
