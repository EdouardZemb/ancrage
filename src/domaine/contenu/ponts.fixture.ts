import { analyserContenus } from './analyse.js';
import { exempleDeCours } from './exemple.fixture.js';
import type { Cours, Pont } from './modele.js';
import { FICHIER_PONTS } from './ponts.js';
import { FICHIER_VERROU } from './verrou.js';

/*
 * L'exemple des tests, un second cours inventé, `potager`, et deux ponts entre les deux (ADR-0028).
 * Exclu de la construction, comme tout `*.fixture.ts`.
 */
export const ID_ESSAI = 'j5by5stz';
export const ID_POTAGER = 'p0tager1';
export const ORGAN = 'ed3d8me1';
export const LAPPEN = 'zaq3f32b';
export const SEMIS = 'sem1s001';
export const PAILLIS = 'pa1qq001';
export const PONT = 'pnt00001';
export const PONT_RETOUR = 'pnt00002';

const COURS_POTAGER = `format: 1
id: "${ID_POTAGER}"
titre: "Potager"
langue: "fr"
types_de_carte:
  q: "Notion"
leitner:
  intervalles: [0, 1, 2, 4, 8, 16]
  nouvelles_par_seance: 15
modules:
  - "cartes/01-terre.yaml"
`;

const CARTES_POTAGER = `id: "m0terre1"
type: "cartes"
numero: 1
titre: "La terre"
statut: "source"
cartes:
  - id: "${SEMIS}"
    type: "q"
    recto: "Semis en ligne"
    verso: "Des graines posées dans un sillon droit."
  - id: "${PAILLIS}"
    type: "q"
    recto: "Paillis épais"
    verso: "Une couche qui garde l'eau du sol."
`;

export const PONTS_D_ESSAI = `format: 1
ponts:
  - id: "${PONT}"
    cours: ["${ID_ESSAI}", "${ID_POTAGER}"]
    notions: ["${ORGAN}", "${SEMIS}"]
    question: "Qu'ont en commun l'organe inventé et le semis en ligne ?"
    points: ["Les deux sont inventés", "Les deux servent aux essais"]
    aide: "Pense aux essais."
    statut: "source"
  - id: "${PONT_RETOUR}"
    cours: ["${ID_POTAGER}", "${ID_ESSAI}"]
    notions: ["${PAILLIS}", "${LAPPEN}"]
    question: "Que couvrent le paillis épais et le lobe inventé ?"
    points: ["Le paillis couvre le sol", "Le lobe couvre l'organe"]
    statut: "source"
`;

/** Les fichiers des deux cours, et de leurs ponts ; `ponts` remplace `ponts.yaml`. */
export function exempleAvecPonts(ponts = PONTS_D_ESSAI): Map<string, string> {
  const fichiers = exempleDeCours();
  const verrou = fichiers.get(FICHIER_VERROU) ?? '';
  const ids = [ID_POTAGER, 'm0terre1', SEMIS, PAILLIS, PONT, PONT_RETOUR];
  return fichiers
    .set(FICHIER_VERROU, `${verrou}${ids.join('\n')}\n`)
    .set('potager/cours.yaml', COURS_POTAGER)
    .set('potager/cartes/01-terre.yaml', CARTES_POTAGER)
    .set(FICHIER_PONTS, ponts);
}

/** Les cours et les ponts de l'exemple, résolus ; `transformer` retouche un fichier avant. */
export function contenuAvecPonts(
  transformer: (chemin: string, texte: string) => string = (_chemin, texte) => texte,
): { cours: Cours[]; ponts: Pont[] } {
  const fichiers = [...exempleAvecPonts()].map(([chemin, texte]): [string, string] => [
    chemin,
    transformer(chemin, texte),
  ]);
  const { cours, ponts, erreurs } = analyserContenus(new Map(fichiers));
  if (erreurs.length > 0 || ponts === undefined) {
    throw new Error(`exemple à ponts invalide : ${JSON.stringify(erreurs)}`);
  }
  return { cours, ponts };
}
