#!/bin/sh
# Le contrôle d'ancrage avant chaque envoi, que lance le hook git `pre-push` du modèle : il ne dépend
# pas de l'endroit où la session Claude est ouverte (ancrage#134). Il reçoit ce que git donne au
# hook : le distant en premier argument, et sur l'entrée standard une ligne « <réf locale> <sha local>
# <réf distante> <sha distant> » par référence.
#
# Il fait chercher le cours (`cours-absent.ts --envoi`) dans les commits que le distant n'a pas. Dans
# le doute, il refuse, sans dépôt de données non plus, là où le hook Claude laisse passer. Dans une
# session cloud (`CLAUDE_CODE_REMOTE=true`), où le garde de Claude n'est pas chargé, il refuse aussi
# une étiquette, et un envoi sans la liste privée des noms.
ici=$(dirname "$0")
cloud=${CLAUDE_CODE_REMOTE:-false}

refuser() {
  echo "avant-envoi : envoi refusé, $1." >&2
  exit 1
}

# Une adresse, ou un nom hors de ces caractères, n'a pas de branches de suivi que l'on sache nommer.
case "$1" in
  '' | *[!A-Za-z0-9._-]*) distant=origin ;;
  *) distant=$1 ;;
esac

shas=
while read -r locale sha cible ancien reste || [ -n "$locale" ]; do
  [ -n "$locale" ] || continue
  # Une réf locale qui porte une espace (`HEAD@{1 day ago}`) décale les champs : on ne devine pas.
  if [ -z "$ancien" ] || [ -n "$reste" ]; then
    refuser "ligne illisible : nommer la branche ou le commit sans espace"
  fi
  case "$sha" in
    *[!0-9a-f]*) refuser "ligne illisible : « $sha » n'est pas un SHA" ;;
  esac
  case "$cloud $cible" in
    'true refs/tags/'*) refuser "une étiquette est à Edouard" ;;
  esac
  case "$sha" in
    *[!0]*) ;;
    *) continue ;; # que des zéros : une suppression, rien n'est publié
  esac
  git rev-parse --verify --quiet "$sha^{commit}" >/dev/null || refuser "$cible n'est pas un commit"
  neuf=$(git rev-list -n 1 "$sha" --not --remotes="$distant") || refuser "commits de $cible illisibles"
  # Le distant a déjà tout, comme pour l'étiquette d'un commit de `main` : rien à chercher.
  [ -z "$neuf" ] || shas="$shas $sha"
done
[ -n "$shas" ] || exit 0

if [ "$cloud" = true ] && [ -z "$MOTIFS_INTERDITS" ] &&
  [ ! -s "$HOME/.config/modele-projet/motifs-interdits.txt" ]; then
  refuser "liste privée absente, aucun nom n'a été cherché"
fi

# La preuve sur la sortie standard, et pas le seul code 0 : un `node` qui ne lance pas le script
# rendrait 0 lui aussi. `$shas` se découpe en mots, un par SHA.
# shellcheck disable=SC2086
preuve=$(node "$ici/cours-absent.ts" --envoi "$distant" $shas </dev/null) ||
  refuser "voir ci-dessus ; sans autre message, Node 24 ou les dépendances manquent"
[ "$preuve" = 'cours-absent: recherche faite' ] || refuser "la recherche du cours n'a pas tourné"
