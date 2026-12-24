// L'apparence choisie dans « Compte », posée avant le premier affichage : l'application, elle, ne
// se lance qu'après, et l'écran passerait d'abord par le mode du téléphone. Un fichier à part, car
// la politique de sécurité refuse un script en ligne (R37). Même clé et mêmes valeurs que
// `src/client/apparence.ts`, dont le test lance aussi ce fichier.
try {
  const choix = localStorage.getItem('ancrage.apparence');
  if (choix === 'light' || choix === 'dark') document.documentElement.dataset.theme = choix;
} catch {
  // Pas de stockage : le mode du téléphone.
}
