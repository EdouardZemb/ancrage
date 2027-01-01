// Les globs d'un groupe de mutation, lus dans `stryker.config.json` (la seule liste, ancrage-donnees#156) :
// `node scripts/mutation-groupe.mjs <domaine|journee|choix|examen|seances|ecoute|voix|cartes|manuels|textes|progression|corrections|notation|musique|serveur> [--config <fichier>]`.
// Le workflow `mutation.yml` lance un job par groupe ; au poste, le script sert à voir ce qu'un
// groupe mute (`jq` n'y est pas).
//
// - Un groupe prend les globs qui commencent par un de ses dossiers ou fichiers (ou par `!` et ce début, pour
//   une négation), joints par des virgules, dans l'ordre de la configuration.
// - `journee` prend ce que « Heute » compose, et `choix` les propositions d'une question, fichier par
//   fichier ; `examen` prend l'examen blanc et l'estimation de l'examen ; `seances` prend le reste de leur dossier, un fichier nouveau compris, et les fiches. `cartes` prend les
//   cartes et les notions, `manuels` l'accord des manuels, `textes` le reste du contenu et les cours. `ecoute`, `voix`, `progression`, `corrections` et `musique` ont leurs
//   dossiers à eux ; `domaine` prend le reste, un dossier nouveau compris. Un glob n'est jamais dans
//   deux groupes : le premier qui le reconnaît le prend.
// - Un glob d'aucun groupe ferait un fichier que personne ne mute : le script échoue (code 1).
import fs from 'node:fs';
import path from 'node:path';

// L'ordre compte : `journee`, `choix` et `examen` passent avant `seances`, `cartes` et `manuels` avant `textes`, et tous avant `domaine`, dont ils font partie.
const DOSSIERS = {
  journee: [
    'src/domaine/seances/descente.ts',
    'src/domaine/seances/heute.ts',
    'src/domaine/seances/horizon.ts',
    'src/domaine/seances/neuves.ts',
    'src/domaine/seances/planning.ts',
    'src/domaine/seances/portion.ts',
    'src/domaine/seances/revisions.ts',
    'src/domaine/seances/rythme.ts',
    'src/domaine/seances/semestre.ts',
  ],
  choix: [
    'src/domaine/seances/choix-pauvres.ts',
    'src/domaine/seances/proximite.ts',
    'src/domaine/seances/quiz.ts',
  ],
  examen: [
    'src/domaine/seances/examen',
    'src/domaine/seances/invitation-examen.ts',
    'src/domaine/seances/projection.ts',
  ],
  seances: ['src/domaine/seances/', 'src/domaine/feuilles/'],
  ecoute: ['src/domaine/ecoute/'],
  voix: ['src/domaine/voix/'],
  cartes: ['src/domaine/cartes/', 'src/domaine/contenu/notions.ts'],
  manuels: ['src/domaine/contenu/analyse-manuels.ts', 'src/domaine/cours/manuels.ts'],
  textes: ['src/domaine/contenu/', 'src/domaine/cours/'],
  progression: ['src/domaine/progression/'],
  corrections: ['src/domaine/corrections/'],
  notation: ['src/domaine/musique/notation.ts'],
  musique: ['src/domaine/musique/'],
  domaine: ['src/domaine/'],
  serveur: ['src/serveur/'],
};
const GROUPES = [
  'domaine',
  'journee',
  'choix',
  'examen',
  'seances',
  'ecoute',
  'voix',
  'cartes',
  'manuels',
  'textes',
  'progression',
  'corrections',
  'notation',
  'musique',
  'serveur',
];

function echouer(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

const args = process.argv.slice(2);
let config = 'stryker.config.json';
const positionnels = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--config') {
    config = args[++i];
    if (!config) echouer('--config demande un fichier.');
  } else if (args[i].startsWith('-')) {
    echouer(`Option inconnue : « ${args[i]} » (attendue : --config <fichier>).`);
  } else {
    positionnels.push(args[i]);
  }
}

const groupe = positionnels[0];
if (positionnels.length !== 1 || !GROUPES.includes(groupe)) {
  echouer(
    `Groupe de mutation inconnu : « ${positionnels.join(' ')} » (attendu : ${GROUPES.join(', ')}).`,
  );
}

let mutate;
try {
  mutate = JSON.parse(fs.readFileSync(path.resolve(config), 'utf8')).mutate;
} catch (e) {
  echouer(`Configuration illisible (${config}) : ${e.message}`);
}
if (!Array.isArray(mutate)) echouer(`${config} n'a pas de liste « mutate ».`);

const nu = (glob) => glob.replace(/^!/, '');
const groupeDe = (glob) =>
  Object.keys(DOSSIERS).find((nom) =>
    DOSSIERS[nom].some((dossier) => nu(glob).startsWith(dossier)),
  );
const orphelins = mutate.filter((g) => groupeDe(g) === undefined);
if (orphelins.length > 0) {
  echouer(
    `Aucun groupe de mutation pour : ${orphelins.join(', ')}. Un groupe se déclare dans DOSSIERS (mutation-groupe.mjs).`,
  );
}

const globs = mutate.filter((g) => groupeDe(g) === groupe);
if (globs.length === 0) echouer(`Le groupe « ${groupe} » n'a aucun glob dans ${config}.`);
console.log(globs.join(','));
