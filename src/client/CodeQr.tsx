import { encode } from 'uqr';

/** La marge blanche que la norme demande autour du code, en modules. */
const MARGE = 4;

/**
 * Le code QR d'un `texte`, dessiné sur l'appareil : rien ne part sur le réseau, le lien qu'il porte est
 * un secret. Toujours en noir sur blanc, même en mode sombre : bien des appareils photo ne lisent pas un
 * code aux couleurs inversées.
 */
export function CodeQr(props: { texte: string; nom: string }) {
  const { data, size } = encode(props.texte, { ecc: 'M', border: MARGE });
  // Un trait par suite de modules noirs d'une ligne : bien moins d'éléments qu'un carré par module.
  const trace = data
    .flatMap((ligne, y) =>
      [
        ...ligne
          .map((noir) => (noir ? '1' : '0'))
          .join('')
          .matchAll(/1+/g),
      ].map(({ index, 0: suite }) => `M${index} ${y}h${suite.length}v1h-${suite.length}z`),
    )
    .join('');
  return (
    <svg
      class="code-qr"
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={props.nom}
      shape-rendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={trace} fill="#000" />
    </svg>
  );
}
