/*
 * Les ponts entre les cours, sur l'appareil (P2-D10) : ceux que le serveur a rendus, et le nombre de fois
 * que la personne a remis chacun à plus tard. Tout est dans le magasin `etat`, sous `cleDesPonts`, sans
 * changer la version de la base. Les reports ne quittent jamais le téléphone.
 */
import { lirePonts, type PontServi } from '../../domaine/cours/ponts-servis.js';
import { type BaseLocale, cleDesPonts } from './base-locale.js';

/** Les ponts gardés ; aucun si rien de lisible n'est rangé. */
export async function pontsLocaux(base: BaseLocale, personne: string): Promise<PontServi[]> {
  return lirePonts((await base.get('etat', cleDesPonts(personne, 'liste')))?.valeur);
}

/** Remplace les ponts gardés par ceux que le serveur vient de rendre. */
export async function garderLesPonts(
  base: BaseLocale,
  personne: string,
  ponts: readonly PontServi[],
): Promise<void> {
  await base.put('etat', { cle: cleDesPonts(personne, 'liste'), valeur: ponts });
}

/** Le nombre de reports, par pont, d'une valeur rangée ; ce qui n'est pas un nombre s'ignore. */
function lireReports(valeur: unknown): Map<string, number> {
  if (typeof valeur !== 'object' || valeur === null) return new Map();
  return new Map(Object.entries(valeur).filter(([, nombre]) => typeof nombre === 'number'));
}

/** Combien de fois chaque pont a été remis à plus tard (P2-D6). */
export async function reportsDesPonts(
  base: BaseLocale,
  personne: string,
): Promise<ReadonlyMap<string, number>> {
  return lireReports((await base.get('etat', cleDesPonts(personne, 'reports')))?.valeur);
}

/** Compte un report de plus pour `pont`. */
export async function reporterLePont(
  base: BaseLocale,
  personne: string,
  pont: string,
): Promise<void> {
  const cle = cleDesPonts(personne, 'reports');
  const tx = base.transaction('etat', 'readwrite');
  const reports = lireReports((await tx.store.get(cle))?.valeur);
  reports.set(pont, (reports.get(pont) ?? 0) + 1);
  await tx.store.put({ cle, valeur: Object.fromEntries(reports) });
  await tx.done;
}
