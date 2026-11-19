#!/usr/bin/env bash
# Quality gate de SonarQube en la integración continua (ADR-0036), contra un SonarQube Community efímero.
#   preparar: espera a que SonarQube esté arriba, crea un token y el quality gate del plan de calidad (MC-E1).
#   analizar: ejecuta SonarScanner con la cobertura de Vitest y falla si el quality gate no se aprueba.
set -euo pipefail

URL="${SONAR_HOST_URL:-http://localhost:9000}"
ESCANER="sonarsource/sonar-scanner-cli@sha256:a3f4215076706c95a17a68c19322ee916e40a3acd081a8c1a1e839e0194afa57"
TOKEN_ARCHIVO="${RUNNER_TEMP:-/tmp}/sonar-token"
raiz="$(cd "$(dirname "$0")/.." && pwd)"
GATE="PrecioJusto (MC-E1)"

api() { curl -fsS -u "${CREDENCIAL:-admin:admin}" -X POST "$URL/api/$1" "${@:2}"; }

preparar() {
  for _ in $(seq 1 90); do
    if curl -fsS "$URL/api/system/status" 2> /dev/null | grep -q '"status":"UP"'; then break; fi
    sleep 5
  done
  curl -fsS "$URL/api/system/status" | grep -q '"status":"UP"' || { echo "SonarQube no arrancó" >&2; exit 1; }

  api user_tokens/generate --data-urlencode "name=ci-$(date +%s)" | sed -E 's/.*"token":"([^"]+)".*/\1/' > "$TOKEN_ARCHIVO"
  chmod 600 "$TOKEN_ARCHIVO"

  # Umbrales del plan de calidad (ADR-0036): MP-15, MP-16 y MP-18, y 0 bugs (MC-E3).
  api qualitygates/create --data-urlencode "name=$GATE" > /dev/null
  while read -r metrica operador umbral; do
    api qualitygates/create_condition --data-urlencode "gateName=$GATE" --data-urlencode "metric=$metrica" \
      --data-urlencode "op=$operador" --data-urlencode "error=$umbral" > /dev/null
  done << 'CONDICIONES'
vulnerabilities GT 0
bugs GT 0
security_hotspots_reviewed LT 100
duplicated_lines_density GT 3
reliability_rating GT 1
security_rating GT 1
sqale_rating GT 1
coverage LT 70
CONDICIONES
  api qualitygates/set_as_default --data-urlencode "name=$GATE" > /dev/null
  echo "Quality gate «$GATE» configurado"
}

analizar() {
  mkdir -p "$raiz/reportes"
  # Vitest escribe rutas relativas a cada paquete; SonarQube las necesita relativas a la raíz.
  sed 's#^SF:src/#SF:src/domain/src/#' "$raiz/src/domain/coverage/lcov.info" > "$raiz/reportes/lcov-dominio.info"
  sed 's#^SF:src/#SF:src/api/src/#' "$raiz/src/api/coverage/lcov.info" > "$raiz/reportes/lcov-api.info"
  docker run --rm --network host -e SONAR_HOST_URL="$URL" -e SONAR_TOKEN="$(cat "$TOKEN_ARCHIVO")" -v "$raiz:/usr/src" "$ESCANER" \
    -Dsonar.qualitygate.wait=true -Dsonar.qualitygate.timeout=300 || resultado=$?
  CREDENCIAL="$(cat "$TOKEN_ARCHIVO"):" curl -fsS -u "$(cat "$TOKEN_ARCHIVO"):" "$URL/api/qualitygates/project_status?projectKey=preciojusto" |
    tee "$raiz/reportes/quality-gate.json"
  echo
  exit "${resultado:-0}"
}

"${1:?Use preparar o analizar}"
