/*
 * Les cours factices des tests de routes (1f-D4 : une seule copie), tous tirés du cours d'exemple :
 * l'un a des éléments « à vérifier », l'autre non, le troisième les garde avec une dérogation de
 * diffusion. Données factices écrites à la main (invariant 7). Exclu de la construction, comme tout
 * `*.fixture.ts`.
 */
import { analyserContenus } from '../domaine/contenu/analyse.js';
import {
  avecExplications,
  avecFicheAVenir,
  exempleAvecManuels,
  exempleDeCours,
} from '../domaine/contenu/exemple.fixture.js';
import type { Cours } from '../domaine/contenu/modele.js';

export const ID_A_VERIFIER = 'j5by5stz';
export const ID_SOURCE = 'q3m8vx2k';
export const ID_DEROGE = 'b7k2mx9p';
// Un identifiant bien formé qu'aucun cours ne porte.
export const ID_INEXISTANT = 'zzzzzzzz';

/** Le cours analysé ; ses fichiers doivent être valides. */
export function analyser(fichiers: Map<string, string>): Cours {
  const { cours, erreurs } = analyserContenus(fichiers);
  const [premier] = cours;
  if (erreurs.length > 0 || premier === undefined) {
    throw new Error(`cours factice invalide : ${JSON.stringify(erreurs)}`);
  }
  return premier;
}

/** Le cours d'exemple sous un autre identifiant et un autre titre, après `transformer`. */
function variante(
  id: string,
  titre: string,
  transformer: (chemin: string, texte: string) => string = (_chemin, texte) => texte,
  base: Map<string, string> = exempleDeCours(),
): Cours {
  return analyser(
    new Map(
      [...base].map(([chemin, texte]) => [
        chemin,
        transformer(
          chemin,
          texte.replaceAll(ID_A_VERIFIER, id).replace('titre: "Übungskurs"', `titre: "${titre}"`),
        ),
      ]),
    ),
  );
}

/** Le cours d'exemple, qui a des éléments « à vérifier » et pas de dérogation de diffusion. */
export const COURS_A_VERIFIER = analyser(exempleDeCours());
/**
 * Un élément du cours d'exemple que `COURS_SOURCE` fait passer à `vérifié`, avec son `verifie_le` :
 * `avant` est le texte à remplacer, une seule fois, dans le fichier `chemin` (un fichier peut avoir
 * plusieurs entrées) ; s'il manque, la fixture lève.
 */
const RELUS: readonly { chemin: string; avant: string; apres: string }[] = [
  {
    chemin: 'essai/schemas/muster.yaml',
    avant: 'statut: "source"\n',
    apres: 'statut: "vérifié"\nverifie_le: "2026-10-02"\n',
  },
  {
    chemin: 'essai/morphologie.yaml',
    avant: '    sens: "erfunden"\n',
    apres: '    sens: "erfunden"\n    statut: "vérifié"\n    verifie_le: "2026-10-03"\n',
  },
  {
    chemin: 'essai/morphologie.yaml',
    avant: '    sens: "Entzündung der Vorlage"\n    statut: "source"\n',
    apres:
      '    sens: "Entzündung der Vorlage"\n    statut: "vérifié"\n    verifie_le: "2026-10-06"\n',
  },
  {
    chemin: 'essai/textes.yaml',
    avant: '    titre: "Bericht 1"\n',
    apres: '    titre: "Bericht 1"\n    statut: "vérifié"\n    verifie_le: "2026-10-04"\n',
  },
  {
    chemin: 'essai/exercices.yaml',
    avant: '        reponse: "der"\n',
    apres: '        reponse: "der"\n        statut: "vérifié"\n        verifie_le: "2026-10-05"\n',
  },
  // Pas une relecture : la clé facultative de l'examen est servie elle aussi (F2).
  {
    chemin: 'essai/examen.yaml',
    avant: 'seuil_chapitre: 0.6\n',
    apres: 'seuil_chapitre: 0.6\nseuil_note_4: 0.55\n',
  },
];
/**
 * Des questions de niveau, une aide, un terme confondu et des distracteurs sur la première carte du second module de cartes :
 * les clés `aide`, `confonduAvec`, `distracteurs`, `emploie`, `questions`, `explication` et
 * `definition` d'une carte sont servies (M6, F2, N2, N3, N5, N6). Ce
 * n'est pas une relecture : `RELUS` ne fait passer un élément qu'à `vérifié`.
 */
const AIDE_DE_CARTE = {
  chemin: 'essai/cartes/02-vorsilben.yaml',
  avant: '    reponses: ["proto"]\n',
  apres:
    '    reponses: ["proto"]\n    aide: "Kleiner Merksatz"\n    confondu_avec: "rzbyrqna"\n    distracteurs: { recto: ["meta-"], verso: ["zuletzt"] }\n    emploie: ["rzbyrqna"]\n' +
    '    questions:\n' +
    '      - { id: "aa1111aa", niveau: "discerner", question: "Ein Fall?", reponse: "Ja" }\n' +
    '      - { id: "bb2222bb", niveau: "expliquer", question: "Warum?", points: ["eins", "zwei"], aide: "Tipp", emploie: ["rzbyrqna"] }\n' +
    '    explication:\n' +
    '      idee: [{ texte: "Kurz gesagt." }]\n' +
    '      formule: [{ titre: "Das Bild", texte: "Rechne.", formule: "a = 2", symboles: [{ signe: "a", nom: "Anzahl" }], calcul: ["a = 2"], tableau: { colonnes: ["x", "y"], lignes: [["1", "2"]] }, dessin: "vorsilbe.svg" }]\n' +
    '      theorie: [{ texte: "Darum." }]\n' +
    '      retenir: ["rzbyrqna"]\n' +
    '    definition:\n' +
    '      indispensables: ["Punkt eins", "Punkt zwei"]\n' +
    '      en_plus: ["Punkt drei"]\n' +
    '      a_ne_pas_dire: [{ texte: "Punkt vier", pourquoi: "Darum nicht." }]\n',
};
/** Un planning inventé : une étape de cours, puis une de révision (le premier module de cartes). */
const PLANNING = `planning:
  etapes:
    - titre: "Woche 1 – Anfang"
      semaine: 1
      modules: ["epas79zz"]
    - titre: "Woche 2 – Wiederholung"
      semaine: 2
      genre: "revision"
      modules: []
`;
/** Un seuil d'éléments rebelles inventé, autre que le défaut : la clé `rebelles` est servie (M6). */
const REBELLES = 'rebelles:\n  fautes: 3\n';
/**
 * Une variante où chaque élément « à vérifier » devient `source`, sauf `RELUS` qui passent à
 * `vérifié` : chaque clé facultative d'état est ainsi servie au moins une fois
 * (`cles_servies_de_chaque_type_de_module`). Il nomme aussi deux manuels, et range ses modules de
 * cartes et son schéma dans l'un d'eux : les clés des manuels sont servies elles aussi. Il porte
 * enfin un planning de deux étapes : la clé `planning` est servie, elle aussi (M4), et un seuil
 * de rebelles (M6). Il porte une fiche à venir (F4-S1), dont chaque clé est servie aussi.
 */
export const COURS_SOURCE = variante(
  ID_SOURCE,
  'Quellenkurs',
  (chemin, texte) => {
    const propre = texte
      .replace(/^( *)statut: "à vérifier"$/gm, '$1statut: "source"')
      .replace(/^modules:$/m, (debut) =>
        chemin === 'essai/cours.yaml' ? PLANNING + REBELLES + debut : debut,
      );
    if (chemin === AIDE_DE_CARTE.chemin && !propre.includes(AIDE_DE_CARTE.avant)) {
      throw new Error(`AIDE_DE_CARTE : « ${AIDE_DE_CARTE.avant} » introuvable dans ${chemin}`);
    }
    if (chemin === 'ids.lock') return `${propre.trimEnd()}\naa1111aa\nbb2222bb\n`;
    const avecAide =
      chemin === AIDE_DE_CARTE.chemin
        ? propre.replace(AIDE_DE_CARTE.avant, () => AIDE_DE_CARTE.apres)
        : propre;
    return RELUS.filter((relu) => relu.chemin === chemin).reduce((texteRelu, relu) => {
      if (!texteRelu.includes(relu.avant)) {
        throw new Error(`RELUS : « ${relu.avant} » introuvable dans ${relu.chemin}`);
      }
      return texteRelu.replace(relu.avant, () => relu.apres);
    }, avecAide);
  },
  avecFicheAVenir(avecExplications(exempleAvecManuels())).set(
    'essai/cartes/vorsilbe.svg',
    exempleDeCours().get('essai/schemas/muster.svg') as string,
  ),
);
/** Une variante « à vérifier » dont le manifeste autorise la diffusion à un groupe. */
export const COURS_DEROGE = variante(ID_DEROGE, 'Ausnahmekurs', (chemin, texte) =>
  chemin === 'essai/cours.yaml'
    ? texte.replace(
        'modules:\n',
        'derogation_diffusion:\n  motif: "Relecture en cours, diffusion acceptée par écrit"\n  date: "2026-10-16"\nmodules:\n',
      )
    : texte,
);
/** Ni dans l'ordre des identifiants, ni dans celui des titres : l'ordre des cours chargés. */
export const CATALOGUE = [COURS_A_VERIFIER, COURS_SOURCE, COURS_DEROGE];
