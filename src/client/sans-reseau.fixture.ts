/*
 * Les tests du client n'atteignent aucun serveur (`setupFiles` du projet `isole`,
 * `vitest.config.ts`). Un test pose son faux `fetch` ; un appel encore en vol quand il finit part
 * après le retrait de ce faux, et retrouve celui-ci, sans réseau. Le vrai chercherait un serveur sur
 * le port 3000, et écrirait `ECONNREFUSED` dans la sortie des tests.
 * Les tests sans DOM (le serveur, les scripts) gardent le leur : certains appellent un vrai serveur.
 */
if (typeof window !== 'undefined') {
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };
}

export {};
