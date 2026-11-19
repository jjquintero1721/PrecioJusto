#!/usr/bin/env bash
# Despliega una versión ya cargada en la máquina (ADR-0035). Se ejecuta en la máquina virtual por SSH.
# Uso: desplegar.sh <staging|produccion> <version>
#   staging: proyecto Compose «pj-staging», solo en 127.0.0.1, una réplica de la API, secretos propios.
#   produccion: proyecto Compose «preciojusto» (el mismo de siempre, con sus volúmenes), con HTTPS.
# Deja registro de la versión actual y la anterior en ~/despliegue/<entorno>/ para poder revertir.
set -euo pipefail

entorno="${1:?Indique staging o produccion}"
version="${2:?Indique la versión (commit)}"
base="$HOME/despliegue"
dir="$base/$entorno"
mkdir -p "$dir"
cp "$base/compose.yaml" "$dir/compose.yaml"

case "$entorno" in
  staging) proyecto="pj-staging" ;;
  produccion) proyecto="preciojusto" ;;
  *) echo "Entorno desconocido: $entorno" >&2; exit 2 ;;
esac

# Staging se reconstruye desde cero sin pasos manuales: si no tiene secretos, los genera.
if [ ! -f "$dir/.env" ]; then
  if [ "$entorno" != "staging" ]; then
    echo "Falta $dir/.env de producción" >&2
    exit 3
  fi
  umask 077
  cat > "$dir/.env" <<EOF
POSTGRES_USER=pj
POSTGRES_PASSWORD=$(openssl rand -hex 24)
POSTGRES_DB=preciojusto
JWT_SECRETO=$(openssl rand -base64 48 | tr -d '\n')
CLAVE_CIFRADO=$(openssl rand -hex 32)
MOSTRAR_SINTETICOS=true
VERIFICACION_AUTOMATICA=true
LIMITE_LECTURAS_POR_MINUTO=600
PUERTO_WEB=127.0.0.1:8081
PUERTO_HTTPS=127.0.0.1:8444
SITIO=:80
REPLICAS_API=1
SEMILLA_CONTRASENA_DEMO=Demo-$(openssl rand -hex 6)
PAGOS_HABILITADOS=true
PASARELA=simulada
PAGOS_SECRETO_EVENTOS=$(openssl rand -hex 32)
URL_PUBLICA=http://127.0.0.1:8081
EOF
fi

for imagen in "preciojusto-api:$version" "preciojusto-web:$version"; do
  docker image inspect "$imagen" > /dev/null 2>&1 || { echo "La imagen $imagen no está cargada" >&2; exit 4; }
done

levantar() {
  VERSION="$version" docker compose -p "$proyecto" -f "$dir/compose.yaml" --env-file "$dir/.env" up -d --no-build --remove-orphans
}
# En el primer arranque, PostGIS se reinicia tras inicializarse y las semillas pueden fallar: un reintento basta.
levantar || { sleep 10; levantar; }

anterior="$(cat "$dir/version.actual" 2> /dev/null || true)"
if [ -n "$anterior" ] && [ "$anterior" != "$version" ]; then echo "$anterior" > "$dir/version.anterior"; fi
echo "$version" > "$dir/version.actual"
echo "$(date -u +%FT%TZ) $entorno $version" >> "$base/historial.log"

# Conserva las cinco versiones más recientes de cada imagen para poder revertir sin transferir nada.
for repo in preciojusto-api preciojusto-web; do
  en_uso="$( (cat "$base"/*/version.actual "$base"/*/version.anterior 2> /dev/null || true) | sort -u)"
  docker image ls "$repo" --format '{{.Tag}} {{.CreatedAt}}' | sort -k2 -r | awk 'NR>5 {print $1}' | while read -r tag; do
    if ! grep -qx "$tag" <<< "$en_uso"; then docker image rm "$repo:$tag" > /dev/null 2>&1 || true; fi
  done
done
echo "Desplegada la versión $version en $entorno"
