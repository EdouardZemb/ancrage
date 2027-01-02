import { z } from 'zod';

/*
 * Le code d'une faute prévue (LG6-D5), écrit au cours et gardé au journal (LG6-D6) : un mot court, sans
 * espace ni majuscule, qui ne peut porter ni la phrase ni la saisie.
 */
export const codeDeFaute = z.string().regex(/^[a-z][a-z-]{0,19}$/, {
  error: 'Attendu un code de 20 caractères au plus : des minuscules sans accent et des tirets.',
});
