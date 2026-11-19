#!/usr/bin/env bash
# Revierte producción a la versión anterior registrada (ADR-0035). Las imágenes ya están en la máquina:
# no se construye ni se transfiere nada. La base de datos no se revierte (migraciones solo aditivas).
# Uso: revertir.sh [produccion|staging]
set -euo pipefail

entorno="${1:-produccion}"
dir="$HOME/despliegue/$entorno"
anterior="$(cat "$dir/version.anterior" 2> /dev/null || true)"
actual="$(cat "$dir/version.actual" 2> /dev/null || true)"
if [ -z "$anterior" ]; then
  echo "No hay una versión anterior registrada en $entorno" >&2
  exit 1
fi
echo "Revirtiendo $entorno de $actual a $anterior"
"$(dirname "$0")/desplegar.sh" "$entorno" "$anterior"
