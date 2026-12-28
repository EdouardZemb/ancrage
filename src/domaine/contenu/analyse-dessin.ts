import { type Analyse, signaler } from './analyse-commun.js';
import { defautsDuDessin, lireDessin } from './dessin.js';
import type { Dessin } from './modele.js';

/*
 * Un dessin que nomme un module, celui d'un schéma ou d'une étape d'explication : son fichier, à côté
 * du module, son cadre, sa viewBox et ce que son SVG a le droit de contenir.
 */

const VIEWBOX = /^-?\d+(?:\.\d+)? -?\d+(?:\.\d+)? (-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)$/;

/**
 * Lit le dessin nommé en `lieu`, et note son fichier comme cité. `undefined` si le fichier manque ou n'a
 * pas le cadre du format 1 ; `taille` manque si la viewBox est refusée.
 */
export function lireDessinCite(
  analyse: Analyse,
  fichier: string,
  lieu: string,
  nom: string,
  references: Set<string>,
): (Dessin & { taille?: [largeur: number, hauteur: number] }) | undefined {
  const fichierDessin = `${fichier.slice(0, fichier.lastIndexOf('/'))}/${nom}`;
  references.add(fichierDessin);
  const texte = analyse.fichiers.get(fichierDessin);
  if (texte === undefined) {
    signaler(analyse, fichier, lieu, `Dessin introuvable : ${fichierDessin}.`);
    return undefined;
  }
  const lu = lireDessin(texte);
  if (!lu) {
    signaler(
      analyse,
      fichierDessin,
      '',
      'Le fichier n\'a pas le cadre du format 1 : <svg xmlns="http://www.w3.org/2000/svg" viewBox="…">, un saut de ligne, l\'intérieur, un saut de ligne, </svg> et un saut de ligne final.',
    );
    return undefined;
  }
  controlerBalises(analyse, fichierDessin, lu.interieur);
  const dessin = { viewbox: lu.viewbox, dessin: lu.interieur };
  const cadre = VIEWBOX.exec(lu.viewbox);
  if (cadre) return { ...dessin, taille: [Number(cadre[1]), Number(cadre[2])] };
  signaler(
    analyse,
    fichierDessin,
    'viewBox',
    'La viewBox doit être faite de 4 nombres séparés par une espace.',
  );
  return dessin;
}

/**
 * Comme le prototype : autant de balises ouvertes que de fermetures `/>` ou `</…>`. Puis, le client insérant le
 * dessin tel quel dans la page, rien qui puisse exécuter du code ou charger une ressource hors du
 * dessin (`defautsDuDessin`, R37) : chaque défaut est situé à sa ligne du fichier, sans citer le
 * texte.
 */
function controlerBalises(analyse: Analyse, fichierDessin: string, interieur: string) {
  const ouvertes = interieur.match(/<(?!\/)/g)?.length ?? 0;
  const fermetures = interieur.match(/\/>|<\/\w+>/g)?.length ?? 0;
  if (ouvertes !== fermetures) {
    signaler(
      analyse,
      fichierDessin,
      '',
      `Balise non fermée : ${ouvertes} balises ouvertes pour ${fermetures} fermetures « /> » ou « </…> ».`,
    );
  }
  for (const { position, message } of defautsDuDessin(interieur)) {
    // L'intérieur commence à la deuxième ligne du fichier, après celle du cadre.
    const ligne = 2 + interieur.slice(0, position).split('\n').length - 1;
    signaler(analyse, fichierDessin, `ligne ${ligne}`, message);
  }
}
