#!/usr/bin/env bash
# Ejecuta SonarScanner (contenedor) contra un SonarQube local. Requiere SONAR_TOKEN y la cobertura generada (pnpm test).
set -euo pipefail
raiz="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$raiz/reportes"
# Vitest escribe rutas relativas a cada paquete; SonarQube las necesita relativas a la raíz.
sed 's#^SF:src/#SF:src/domain/src/#' "$raiz/src/domain/coverage/lcov.info" > "$raiz/reportes/lcov-dominio.info"
sed 's#^SF:src/#SF:src/api/src/#' "$raiz/src/api/coverage/lcov.info" > "$raiz/reportes/lcov-api.info"
MSYS_NO_PATHCONV=1 docker run --rm -e SONAR_HOST_URL="${SONAR_HOST_URL:-http://host.docker.internal:9000}" -e SONAR_TOKEN="$SONAR_TOKEN" \
  -v "$raiz:/usr/src" sonarsource/sonar-scanner-cli:latest
