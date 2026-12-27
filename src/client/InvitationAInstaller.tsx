/*
 * La ligne qui invite à poser l'application sur l'écran d'accueil, à la fin d'une séance faite dans
 * la page (lot U2, U2-D29). Là où le navigateur offre de lancer l'installation, un bouton la lance ;
 * ailleurs, la ligne dit le geste. Elle est absente dans l'application installée, et une fois
 * refermée sur cet appareil (`installation.ts`).
 *
 * L'installation est une affaire de l'application : ses textes sont dans la langue de la personne,
 * et non dans celle du cours qui porte l'écran.
 */
import { useEffect, useState } from 'preact/hooks';
import {
  invitationAMontrer,
  lancerLInstallation,
  refermerLInvitation,
  suivreLInvitation,
} from './installation.js';
import { type Langue, textes } from './textes.js';

export function InvitationAInstaller(props: { langue: Langue }) {
  // L'offre du navigateur peut arriver après l'écran, et la fermeture le retire : il suit le module.
  const [, redessiner] = useState(0);
  useEffect(() => suivreLInvitation(() => redessiner((n) => n + 1)), []);

  const geste = invitationAMontrer();
  if (geste === null) return null;
  const t = textes[props.langue];
  return (
    <aside class="installer">
      <p>{t.installer_phrase}</p>
      {geste !== 'bouton' && (
        <p class="muted">{geste === 'partage' ? t.installer_partage : t.installer_menu}</p>
      )}
      <div class="controls">
        {geste === 'bouton' && (
          <button type="button" class="small-btn" onClick={() => void lancerLInstallation()}>
            {t.installer_bouton}
          </button>
        )}
        <button type="button" class="ghost" onClick={refermerLInvitation}>
          {t.installer_fermer}
        </button>
      </div>
    </aside>
  );
}
