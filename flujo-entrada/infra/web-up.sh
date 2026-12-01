#!/usr/bin/env bash
#
# Despliega el front web (version web de la app Expo de app/) en el mismo cluster:
#
#   bash flujo-entrada/infra/web-up.sh          # construye, despliega y comprueba
#   bash flujo-entrada/infra/web-up.sh --down   # lo quita (namespace web)
#
# El codigo sale de app/ si existe en esta copia del repo; si no, de la rama APP_REF
# (origin/app por defecto, con git archive: no cambia de rama ni toca el arbol de trabajo).
# Construye la imagen pti/web:dev (infra/web/Dockerfile), la carga en minikube y aplica
# infra/web/web.yaml. Se publica por el mismo Cloudflare Tunnel que la API: en el panel, el
# hostname WEB_HOST apunta a http://web.web.svc.cluster.local:80.
#
# Variables: MINIKUBE_PROFILE (ingesta)  APP_DIR (<repo>/app)  APP_REF (origin/app)
#            WEB_HOST (superahorro.app)  KEEP_CACHE=1 para no borrar la cache de docker build
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
PROFILE="${MINIKUBE_PROFILE:-ingesta}"
APP_REF="${APP_REF:-origin/app}"
WEB_HOST="${WEB_HOST:-superahorro.app}"
MANIFEST="$HERE/web/web.yaml"
IMAGE="pti/web:dev"   # el nombre que usa web/web.yaml

export PATH="$HOME/.local/bin:$PATH"
say() { printf '\n== %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
k()   { kubectl --context "$PROFILE" "$@"; }

case "${1:-}" in
  --down) k delete -f "$MANIFEST" --ignore-not-found; exit 0 ;;
  "") ;;
  *) die "uso: $0 [--down]" ;;
esac

minikube -p "$PROFILE" status >/dev/null 2>&1 || die "el cluster '$PROFILE' no esta en marcha: lanza antes up.sh"

# Codigo de la app: app/ del arbol de trabajo o, si no esta, la rama APP_REF.
tmp=""
trap '[ -n "$tmp" ] && rm -rf "$tmp"' EXIT
if [ -n "${APP_DIR:-}" ] || [ -f "$REPO/app/package.json" ]; then
  APP_DIR="${APP_DIR:-$REPO/app}"
  [ -f "$APP_DIR/package.json" ] || die "no encuentro $APP_DIR/package.json (APP_DIR)"
  src="$APP_DIR"
else
  git -C "$REPO" fetch -q origin 2>/dev/null || echo "aviso: no se pudo hacer git fetch; uso $APP_REF tal como esta"
  git -C "$REPO" rev-parse -q --verify "$APP_REF" >/dev/null || die "no existe $APP_REF (APP_REF) ni app/ en el repo"
  tmp="$(mktemp -d)"
  git -C "$REPO" archive "$APP_REF" app | tar -x -C "$tmp"
  src="$tmp/app"
  echo "codigo de $APP_REF ($(git -C "$REPO" rev-parse --short "$APP_REF"))"
fi

say "imagen $IMAGE (docker build + minikube image load)"
docker build -q -f "$HERE/web/Dockerfile" -t "$IMAGE" "$src" >/dev/null
minikube -p "$PROFILE" image load --overwrite=true "$IMAGE"
minikube -p "$PROFILE" image ls | grep -q "$IMAGE" || die "la imagen no ha llegado al nodo"
# La fase de Node (node_modules) deja ~1-2 GB de cache y el disco de la VM va justo.
[ -n "${KEEP_CACHE:-}" ] || docker builder prune -af >/dev/null

say "manifiesto web/web.yaml (namespace web)"
k apply -f "$MANIFEST"
# Misma etiqueta `dev`: se reinicia para que coja la imagen recien cargada.
k -n web rollout restart deploy/web >/dev/null
k -n web rollout status deploy/web --timeout=180s

say "comprobaciones"
# Desde dentro del cluster, como lo ve cloudflared.
# `kubectl run -i` a veces repite la salida ("200200"): se miran solo los 3 primeros caracteres.
code=000
for i in 1 2 3; do
  code="$(k -n api run "web-check-$i" --rm -i --restart=Never --quiet --image=curlimages/curl:8.11.1 -- \
    curl -s -o /dev/null -w '%{http_code}' http://web.web.svc.cluster.local/ 2>/dev/null || true)"
  code="${code:0:3}"; code="${code:-000}"
  [ "$code" = 200 ] && break; sleep 3
done
echo "   http://web.web.svc.cluster.local/ -> $code"
[ "$code" = 200 ] || die "el Service web no responde 200"

pub=000
for _ in $(seq 5); do
  pub="$(curl -s -m 10 -o /dev/null -w '%{http_code}' "https://$WEB_HOST/" || true)"
  [ "$pub" = 200 ] && break; sleep 3
done
echo "   https://$WEB_HOST/ -> $pub"
[ "$pub" = 200 ] || echo "   aviso: falta el hostname en el panel de Cloudflare (Zero Trust > Networks > Tunnels >
   el tunel > Public hostname): $WEB_HOST -> http://web.web.svc.cluster.local:80"
