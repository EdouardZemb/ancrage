/* Des caches du navigateur, en mémoire, pour les tests du modèle de la voix. */
export function cachesFactices(): CacheStorage {
  const caches = new Map<string, Map<string, Response>>();
  return {
    open: async (nom: string) => {
      const cache = caches.get(nom) ?? new Map<string, Response>();
      caches.set(nom, cache);
      return {
        match: async (cle: string) => cache.get(cle)?.clone(),
        put: async (cle: string, reponse: Response) => void cache.set(cle, reponse),
      };
    },
    delete: async (nom: string) => caches.delete(nom),
  } as unknown as CacheStorage;
}
