/*
 * Écrire les corrections dans le texte des fichiers d'un cours (ADR-0024). Le serveur le fait pour
 * contrôler le cours corrigé, et `contenus:reporter` pour les porter dans git : la même fonction, donc
 * le même contrôle et le même texte.
 */
import { type Document, isMap, isSeq, parseDocument, type YAMLMap } from 'yaml';
import { CHAMPS, type Champ, type Valeur, type ValeursDeCarte } from './champs.js';

/** Ce qui change dans une carte : ses champs corrigés, et la date de sa relecture, s'il y en a une. */
export interface CarteCorrigee {
  /** Le chemin du module, relatif au dossier de contenu. */
  fichier: string;
  carte: string;
  valeurs: Partial<ValeursDeCarte>;
  verifieLe: string | null;
}

/** La valeur d'un champ telle que le fichier l'écrit : les clés d'une définition y sont en snake_case. */
function valeurEcrite(champ: Champ, valeur: Exclude<Valeur, null>): unknown {
  if (champ !== 'definition') return valeur;
  const { indispensables, enPlus, aNePasDire } = valeur as NonNullable<
    ValeursDeCarte['definition']
  >;
  // Une clé sans valeur ne s'écrit pas.
  return { indispensables, en_plus: enPlus, a_ne_pas_dire: aNePasDire };
}

const ECRITURE = {
  lineWidth: 0,
  defaultStringType: 'QUOTE_DOUBLE',
  defaultKeyType: 'PLAIN',
} as const;

/**
 * Le texte d'un document. La bibliothèque ne retient pas si les accolades d'un fichier sont espacées :
 * le réglage qui rend le fichier d'origine à l'identique est celui qui sert, pour que les autres cartes
 * ne bougent pas.
 */
function rendre(document: Document, origine: string): string {
  const serre = { ...ECRITURE, flowCollectionPadding: false };
  const reglage = parseDocument(origine).toString(serre) === origine ? serre : ECRITURE;
  return document.toString(reglage);
}

function carteDuDocument(document: Document, id: string): YAMLMap | undefined {
  const cartes = document.get('cartes');
  if (!isSeq(cartes)) return undefined;
  return cartes.items.find((item): item is YAMLMap => isMap(item) && item.get('id') === id);
}

function corriger(document: Document, carte: YAMLMap, { valeurs, verifieLe }: CarteCorrigee): void {
  const poser = (cle: string, valeur: unknown) => carte.set(cle, document.createNode(valeur));
  for (const champ of CHAMPS) {
    const valeur = valeurs[champ];
    if (valeur === null) carte.delete(champ);
    else if (valeur !== undefined) poser(champ, valeurEcrite(champ, valeur));
  }
  poser('statut', verifieLe === null ? 'à vérifier' : 'vérifié');
  if (verifieLe === null) carte.delete('verifie_le');
  else poser('verifie_le', verifieLe);
}

/** Les fichiers, ceux des cartes corrigées réécrits. Une carte introuvable lève une erreur. */
export function ecrireCorrections(
  fichiers: ReadonlyMap<string, string>,
  corrigees: readonly CarteCorrigee[],
): Map<string, string> {
  const ecrits = new Map(fichiers);
  for (const fichier of new Set(corrigees.map((corrigee) => corrigee.fichier))) {
    // Stryker disable next-line StringLiteral: équivalent, un fichier absent n'a pas la carte, ce que l'erreur dit plus bas
    const origine = fichiers.get(fichier) ?? '';
    const document = parseDocument(origine);
    for (const corrigee of corrigees.filter((c) => c.fichier === fichier)) {
      const carte = carteDuDocument(document, corrigee.carte);
      if (carte === undefined) throw new Error(`${fichier} : carte corrigée introuvable`);
      corriger(document, carte, corrigee);
    }
    ecrits.set(fichier, rendre(document, origine));
  }
  return ecrits;
}
