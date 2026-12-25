/*
 * Un lien reçu, invitation ou lien pour un autre appareil, vu avant toute saisie (M18-D1, M18-D3) :
 * le navigateur sait-il créer une passkey, et le serveur accepte-t-il encore le lien ? Les écrans
 * `Invitation` et `Lien` s'en servent pour ne montrer leur bouton que s'il peut aboutir.
 */
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { appeler, ErreurApi } from '../api.js';
import { LienAPartager, MessageErreur } from '../composants.js';
import { naviguer } from '../routeur.js';
import type { CleTexte } from '../textes.js';

type EtatDuLien = 'verification' | 'utilisable' | 'refuse' | 'sans_passkey';

/**
 * L'état d'un lien à l'ouverture de son écran. La question au serveur est celle de la création
 * (`…/options`) : elle ne consomme pas le lien, et un serveur d'avant y répond (ADR-0008). Seul son
 * refus du lien compte ; sans réseau ou devant une autre erreur, le bouton reste, et la création dira
 * ce qui ne va pas.
 */
function useLienRecu(chemin: string, jeton: string): EtatDuLien {
  const [etat, setEtat] = useState<EtatDuLien>(() =>
    browserSupportsWebAuthn() ? 'verification' : 'sans_passkey',
  );
  useEffect(() => {
    if (!browserSupportsWebAuthn()) return;
    let actif = true;
    appeler('POST', chemin, { jeton }).then(
      () => actif && setEtat('utilisable'),
      (echec: unknown) => {
        const refuse = echec instanceof ErreurApi && echec.code === 'lien_invalide';
        if (actif) setEtat(refuse ? 'refuse' : 'utilisable');
      },
    );
    return () => {
      actif = false;
    };
  }, [chemin, jeton]);
  return etat;
}

/**
 * Montre `children` si le lien peut servir. Sinon, dit pourquoi et propose la suite : se connecter
 * (`/connexion` ramène à ses cours une personne déjà connectée), ou rouvrir le lien ailleurs.
 */
export function SiLeLienSert(props: {
  /** La route des options de la création, `/api/auth/…/options`. */
  chemin: string;
  jeton: string;
  t: Record<CleTexte, string>;
  children: ComponentChildren;
}) {
  const { t } = props;
  switch (useLienRecu(props.chemin, props.jeton)) {
    case 'verification':
      return <p>{t.chargement}</p>;
    case 'utilisable':
      return <>{props.children}</>;
    case 'refuse':
      return (
        <section>
          <MessageErreur message={t.erreur_lien_invalide} />
          <p>{t.lien_deja_un_compte}</p>
          <button type="button" class="principal" onClick={() => naviguer('/connexion')}>
            {t.connexion_bouton}
          </button>
        </section>
      );
    case 'sans_passkey':
      return (
        <section>
          <MessageErreur message={t.lien_sans_passkey} />
          <LienAPartager lien={location.href} t={t} />
        </section>
      );
  }
}
