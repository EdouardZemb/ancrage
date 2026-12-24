/*
 * Ce que « Mes appareils » et l'administration disent d'un appareil, écrit une fois (1f-D4) : son
 * nom, et la ligne de ses dates, d'une session ou d'une passkey. L'écran de la personne passe les textes de
 * sa langue ; l'administration, qui est en français seulement, passe `textes.fr`.
 */
import { formaterDate } from '../composants.js';
import type { Langue } from '../textes.js';

/** Le type d'appareil vient du serveur ; seul « autre » est un mot à traduire (`autre`). */
export function nomAppareil(appareil: string, autre: string): string {
  return appareil === 'autre' ? autre : appareil;
}

/** « Depuis le … · Dernière activité … », pour une session. Du texte seul, sans élément. */
export function DetailAppareil(props: {
  creeLe: string;
  utiliseLe: string;
  langue: Langue;
  textes: { depuis: string; derniere_activite: string };
}) {
  const { creeLe, utiliseLe, langue, textes } = props;
  return (
    <>
      {textes.depuis} {formaterDate(creeLe, langue)} · {textes.derniere_activite}{' '}
      {formaterDate(utiliseLe, langue)}
    </>
  );
}

/**
 * « Depuis le … · Dernière reconnexion … », pour une passkey. Elle ne sert qu'à se connecter, et
 * une session dure 180 jours : `utiliseLe` reste `null` chez qui se sert de l'application chaque
 * jour. Ce n'est donc jamais une « activité ». Du texte seul, sans élément : c'est l'appelant qui
 * pose la balise (un `<p>` ou un `<span>`) et sa classe.
 */
export function DetailPasskey(props: {
  creeLe: string;
  utiliseLe: string | null;
  langue: Langue;
  textes: { depuis: string; derniere_reconnexion: string; aucune_reconnexion: string };
}) {
  const { creeLe, utiliseLe, langue, textes } = props;
  return (
    <>
      {textes.depuis} {formaterDate(creeLe, langue)} ·{' '}
      {utiliseLe === null
        ? textes.aucune_reconnexion
        : `${textes.derniere_reconnexion} ${formaterDate(utiliseLe, langue)}`}
    </>
  );
}
