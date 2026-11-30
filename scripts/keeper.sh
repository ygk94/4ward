#!/usr/bin/env bash
# Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
# Keeper : règle tout seul les couvertures arrivées à échéance (settle est ouvert à tous, sans signature de la PME).
#   ./scripts/keeper.sh                boucle : un passage toutes les 10 s (Ctrl+C pour arrêter)
#   ./scripts/keeper.sh --once         un seul passage, puis s'arrête
#   ./scripts/keeper.sh --interval 5   un passage toutes les 5 s
#   ./scripts/keeper.sh --dry-run      affiche les couvertures à régler, sans envoyer settle
# Alias surchargeables : POOL=fx-pool SOURCE=fx-admin NET=testnet HORIZON=https://horizon-testnet.stellar.org
# SOURCE ne fait que payer les frais : n'importe quel compte financé convient.
set -euo pipefail
cd "$(dirname "$0")/.."

usage() { sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'; }

say() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
die() { printf '\033[31mErreur : %s\033[0m\n' "$*" >&2; exit 1; }

POOL=${POOL:-fx-pool}
SOURCE=${SOURCE:-fx-admin}
NET=${NET:-testnet}
HORIZON=${HORIZON:-https://horizon-testnet.stellar.org}
ONCE=0
DRY=0
INTERVAL=10

while [ $# -gt 0 ]; do
  case "$1" in
    --once) ONCE=1 ;;
    --dry-run) DRY=1 ;;
    --interval) shift; [[ ${1:-} =~ ^[0-9]+$ ]] && [ "$1" -gt 0 ] || die "--interval attend un nombre de secondes"; INTERVAL=$1 ;;
    -h|--help) usage; exit 0 ;;
    *) usage; die "option inconnue : $1" ;;
  esac
  shift
done

# Python : python3, sinon python (sous Windows, « python3 » peut être un raccourci vers le Microsoft Store qui ne fait rien).
# Ses sorties passent par « tr -d '\r' » : sous Windows, il termine les lignes par CRLF.
PY=""
for cand in python3 python; do
  if "$cand" -c 'import sys; sys.exit(0 if sys.version_info[0] == 3 else 1)' >/dev/null 2>&1; then PY=$cand; break; fi
done
[ -n "$PY" ] || die "Python 3 introuvable (essayé : python3, python). Installe-le puis relance."
command -v stellar >/dev/null || die "stellar CLI introuvable"

# Heure du dernier ledger fermé, en secondes Unix : c'est elle que settle compare à l'échéance.
ledger_time() {
  curl -fsS "$HORIZON/ledgers?order=desc&limit=1" | "$PY" -c '
import sys, json, datetime
r = json.load(sys.stdin)["_embedded"]["records"][0]
print(int(datetime.datetime.fromisoformat(r["closed_at"].replace("Z", "+00:00")).timestamp()))' | tr -d '\r'
}

# La couverture `id` en JSON, ou « null » (code 0) si elle n'existe pas ; code ≠ 0 si la lecture échoue (pool, RPC).
get_hedge() {
  stellar contract invoke --id "$POOL" --source-account "$SOURCE" --network "$NET" -- get_hedge --hedge_id "$1" 2>/dev/null
}

# Raison lisible d'un refus de settle, d'après le code d'erreur du contrat.
reason() {
  case "$1" in
    200) echo "couverture inconnue" ;;
    201) echo "déjà réglée (par quelqu'un d'autre entre-temps)" ;;
    202) echo "échéance pas encore atteinte côté réseau, nouvel essai au prochain passage" ;;
    209) echo "un cours d'échéance existe ou peut encore arriver : régler normalement" ;;
    302) echo "aucun cours publié dans les 15 min avant l'échéance" ;;
    312) echo "pas encore de cours d'échéance (nouvel essai au prochain passage), ou plus aucun : voie de secours" ;;
    *) echo "voir les codes d'erreur dans docs/payment-cli.md" ;;
  esac
}

# Une heure après l'échéance sans cours, le robot signale la voie de secours (`settle_fallback`, admin seul) ; le contrat
# ne lit plus l'oracle 12 h après l'échéance.
FIXING_GRACE_SECS=3600

invoke() {
  stellar contract invoke --id "$POOL" --source-account "$SOURCE" --network "$NET" -- "$@" 2>&1
}

error_code() {
  echo "$1" | grep -o 'Error(Contract, #[0-9]*)' | head -1 | grep -o '[0-9]*$' || true
}

# Verse à la PME son solde réclamable (le règlement le crédite, il ne l'envoie pas). Sans signature.
# Échec possible si la PME ne peut pas recevoir d'USDC (ligne supprimée) : son solde l'attend, elle le réclamera.
claim_for() {
  local owner=$1 out
  if out=$(invoke claim_for --owner "$owner"); then
    echo "   versé à la PME : $(echo "$out" | tail -1 | tr -d '"\r') stroops"
  else
    echo "   versement à la PME en attente (elle ne peut pas recevoir d'USDC pour l'instant) : $(error_code "$out")"
  fi
}

# Fige d'abord le cours d'échéance (record_fixing : la couverture reste réglable au bon cours même si le règlement
# échoue ou passe plus tard, l'oracle n'étant plus lu 12 h après l'échéance), règle la couverture, puis pousse le
# versement à la PME. Si aucun cours n'existe plus (312 passé l'heure de grâce), passe par la voie de secours :
# clôture sans gain ni perte, réservée à l'admin (SOURCE doit être l'admin) et refusée en 209 si un cours existe.
settle() {
  local id=$1 owner=$2 maturity=$3 now=$4 out code
  invoke record_fixing --hedge_id "$id" >/dev/null || true
  if out=$(invoke settle --hedge_id "$id"); then
    echo "   couverture $id réglée : $(echo "$out" | tail -1 | tr -d '"\r') stroops crédités à la PME"
    echo "$out" | grep -o 'https://stellar.expert[^ ]*' | sed 's/^/   /' || true
    claim_for "$owner"
    return
  fi
  code=$(error_code "$out")
  if [ "$code" = 312 ] && [ "$now" -ge $((maturity + FIXING_GRACE_SECS)) ]; then
    if out=$(invoke settle_fallback --hedge_id "$id"); then
      echo "   couverture $id close par la voie de secours (aucun cours, signée par $SOURCE) : $(echo "$out" | tail -1 | tr -d '"\r') stroops crédités"
      claim_for "$owner"
      return
    fi
    code=$(error_code "$out")
  fi
  echo "   couverture $id non réglée : ${code:+#$code }$(reason "${code:-?}")"
}

# Premier id dont on ne sait pas encore s'il est réglé : les couvertures réglées avant lui ne sont plus relues.
FIRST=0
FAILED=0   # 1 si le dernier passage n'a pas pu lire les couvertures

pass() {
  local now id json settled maturity owner prefix=1 due=0
  FAILED=0
  now=$(ledger_time) || { echo "   heure du ledger illisible, passage sauté"; return; }
  id=$FIRST
  while :; do
    if ! json=$(get_hedge "$id"); then
      echo "   get_hedge($id) en échec : pool introuvable ou RPC en panne ? (passage interrompu)" >&2
      FAILED=1; return
    fi
    if [ -z "$json" ] || [ "$json" = null ]; then break; fi
    read -r settled maturity owner < <(echo "$json" | "$PY" -c 'import sys, json; h = json.load(sys.stdin); print(int(h["settled"]), h["maturity"], h["owner"])' | tr -d '\r')
    if [ "$settled" = 1 ]; then
      [ "$prefix" = 1 ] && FIRST=$((id + 1))
    else
      prefix=0
      if [ "$now" -ge "$maturity" ]; then
        due=$((due + 1))
        if [ "$DRY" = 1 ]; then echo "   couverture $id à régler (échue depuis $((now - maturity)) s)"; else settle "$id" "$owner" "$maturity" "$now"; fi
      fi
    fi
    id=$((id + 1))
  done
  [ "$due" -gt 0 ] || echo "   rien à régler ($(date -u +%H:%M:%S) UTC, $id couverture(s) au total)"
}

say "Keeper sur $POOL ($NET), frais payés par $SOURCE$([ "$DRY" = 1 ] && echo ', à blanc')"
while :; do
  pass
  if [ "$ONCE" = 1 ]; then [ "$FAILED" = 0 ] || exit 1; break; fi
  sleep "$INTERVAL"
done
