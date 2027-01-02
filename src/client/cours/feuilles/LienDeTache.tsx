/*
 * Le lien d'une tâche de fiche (ancrage#495), sous sa consigne : on sait vers quel site on va avant
 * de toucher, et la page s'ouvre hors de l'application, qui garde la tâche en cours. Rien ne part
 * vers ce site avant le geste. Le cours peut venir d'une autre version : un lien que le contrôle du
 * contenu refuserait ne s'affiche pas.
 */
import { useId } from 'preact/hooks';
import { siteDuLien } from '../../../domaine/contenu/lien.js';
import type { TacheCommune } from '../../../domaine/contenu/modele.js';
import { useApp } from '../../contexte.js';
import { useCours } from '../contexte-cours.js';

export function LienDeTache({ lien }: Pick<TacheCommune, 'lien'>) {
  const site = siteDuLien(lien?.adresse);
  if (lien === undefined || site === undefined || typeof lien.texte !== 'string') return null;
  return <Lien texte={lien.texte} adresse={lien.adresse} site={site} />;
}

function Lien({ texte, adresse, site }: { texte: string; adresse: string; site: string }) {
  const { t } = useCours();
  const { horsLigne } = useApp();
  const note = useId();
  return (
    <div class="lien-de-tache">
      <a
        href={adresse}
        target="_blank"
        rel="noopener noreferrer"
        aria-describedby={horsLigne ? note : undefined}
      >
        {texte} <span class="site">{site}</span>
      </a>
      {horsLigne && (
        <p class="meta" id={note}>
          {t.feuilles_lien_hors_ligne}
        </p>
      )}
    </div>
  );
}
