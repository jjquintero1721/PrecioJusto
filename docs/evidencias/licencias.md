# Inventario de dependencias y licencias

Generado con `pnpm licenses list --prod` el 2026-11-03. Incluye las dependencias de producción de todos los paquetes del monorepo (directas y transitivas).

## Resumen por licencia

| Licencia | Paquetes | Observación |
|---|---:|---|
| MIT | 102 |  |
| ISC | 10 |  |
| Apache-2.0 | 5 |  |
| BSD-3-Clause | 4 |  |
| OFL-1.1 | 2 | Fuentes tipográficas; permite incrustarlas y distribuirlas con el software, sin venderlas por separado. |
| Hippocratic-2.1 | 2 | No es una licencia de código abierto aprobada por la OSI: prohíbe usos que violen derechos humanos. Compatible con el uso académico y con la finalidad del proyecto; revisar antes de un uso comercial. |
| (MIT OR GPL-3.0-or-later) | 1 | Licencia dual; el proyecto la usa bajo MIT. |
| BSD-2-Clause | 1 |  |
| (MIT AND Zlib) | 1 |  |
| 0BSD | 1 |  |
| (MIT OR CC0-1.0) | 1 |  |

## Componentes que no son paquetes npm

| Componente | Uso | Licencia | Observación |
|---|---|---|---|
| PostgreSQL 16 | Base de datos | PostgreSQL License (permisiva) | Imagen oficial `postgis/postgis` |
| PostGIS 3.4 | Funciones geoespaciales | GPL-2.0-or-later | Se ejecuta como servidor aparte; el código del proyecto no se enlaza con él |
| Caddy 2 | Proxy inverso | Apache-2.0 | Imagen oficial |
| Node.js | Entorno de ejecución | MIT | Imagen oficial |
| k6 | Pruebas de carga | AGPL-3.0 | Solo herramienta de pruebas; no se distribuye con el sistema |
| Teselas de OpenStreetMap | Mapa | Datos ODbL; teselas bajo su política de uso | Se muestra la atribución «© colaboradores de OpenStreetMap» |
| SIPSA (DANE) | Precios mayoristas de referencia | Datos abiertos del DANE | Se cita la fuente en la interfaz |

## Paquetes

| Paquete | Versión | Licencia |
|---|---|---|
| @borewit/text-codec | 0.2.2 | MIT |
| @fastify/ajv-compiler | 4.0.7 | MIT |
| @fastify/cookie | 11.1.3 | MIT |
| @fastify/cors | 11.3.0 | MIT |
| @fastify/error | 4.2.1 | MIT |
| @fastify/fast-json-stringify-compiler | 5.1.1 | MIT |
| @fastify/formbody | 8.0.2 | MIT |
| @fastify/forwarded | 3.1.1 | MIT |
| @fastify/merge-json-schemas | 0.2.2 | MIT |
| @fastify/middie | 9.3.4 | MIT |
| @fastify/proxy-addr | 5.1.2 | MIT |
| @fontsource-variable/atkinson-hyperlegible-next | 5.3.0 | OFL-1.1 |
| @fontsource-variable/bricolage-grotesque | 5.3.0 | OFL-1.1 |
| @lukeed/csprng | 1.1.0 | MIT |
| @nestjs/common | 11.2.7 | MIT |
| @nestjs/core | 11.2.7 | MIT |
| @nestjs/platform-fastify | 11.2.7 | MIT |
| @nestjs/throttler | 6.7.1 | MIT |
| @opentelemetry/api | 1.10.0 | Apache-2.0 |
| @pinojs/redact | 0.4.0 | MIT |
| @react-leaflet/core | 3.0.0 | Hippocratic-2.1 |
| @tokenizer/inflate | 0.4.1 | MIT |
| @tokenizer/token | 0.3.0 | MIT |
| @types/node | 26.6.5 | MIT |
| abstract-logging | 2.0.1 | MIT |
| ajv | 8.20.0 | MIT |
| ajv-formats | 3.0.1 | MIT |
| atomic-sleep | 1.0.0 | MIT |
| avvio | 9.3.1 | MIT |
| cookie | 1.1.1, 2.0.1 | MIT |
| core-util-is | 1.0.3 | MIT |
| cron-parser | 5.10.2 | MIT |
| debug | 4.4.3 | MIT |
| dequal | 2.0.3 | MIT |
| docx | 9.13.0 | MIT |
| drizzle-orm | 0.45.4 | Apache-2.0 |
| fast-decode-uri-component | 1.0.1 | MIT |
| fast-deep-equal | 3.1.3 | MIT |
| fast-json-stringify | 7.1.2 | MIT |
| fast-querystring | 1.1.2 | MIT |
| fast-safe-stringify | 2.1.1 | MIT |
| fast-uri | 3.1.9, 4.2.3 | BSD-3-Clause |
| fastify | 5.12.7 | MIT |
| fastify-plugin | 5.1.0, 6.0.1 | MIT |
| fastq | 1.20.3 | ISC |
| file-type | 21.3.4 | MIT |
| find-my-way | 9.7.0 | MIT |
| hash.js | 1.1.7 | MIT |
| idb | 8.0.4 | ISC |
| ieee754 | 1.2.1 | BSD-3-Clause |
| immediate | 3.0.6 | MIT |
| inherits | 2.0.4 | ISC |
| ipaddr.js | 2.5.0 | MIT |
| isarray | 1.0.0 | MIT |
| iterare | 1.2.1 | ISC |
| jose | 6.2.13 | MIT |
| json-schema-ref-resolver | 3.0.1 | MIT |
| json-schema-traverse | 1.0.0 | MIT |
| jszip | 3.10.2 | (MIT OR GPL-3.0-or-later) |
| leaflet | 1.9.4 | BSD-2-Clause |
| lie | 3.3.0 | MIT |
| light-my-request | 6.6.0 | BSD-3-Clause |
| load-esm | 1.0.3 | MIT |
| lucide-react | 1.61.0 | ISC |
| luxon | 3.7.2 | MIT |
| marked | 18.1.1 | MIT |
| minimalistic-assert | 1.0.1 | ISC |
| ms | 2.1.3 | MIT |
| nanoid | 6.0.2 | MIT |
| non-error | 0.1.0 | MIT |
| on-exit-leak-free | 2.1.2 | MIT |
| pako | 1.0.11 | (MIT AND Zlib) |
| path-to-regexp | 8.4.2 | MIT |
| pg | 8.23.1 | MIT |
| pg-boss | 12.38.0 | MIT |
| pg-connection-string | 2.14.1 | MIT |
| pg-int8 | 1.0.1 | ISC |
| pg-pool | 3.14.0 | MIT |
| pg-protocol | 1.16.1 | MIT |
| pg-types | 2.2.0 | MIT |
| pgpass | 1.0.5 | MIT |
| pino | 10.4.0 | MIT |
| pino-abstract-transport | 3.0.0 | MIT |
| pino-std-serializers | 7.1.0 | MIT |
| postgres-array | 2.0.0 | MIT |
| postgres-bytea | 1.0.1 | MIT |
| postgres-date | 1.0.7 | MIT |
| postgres-interval | 1.2.0 | MIT |
| process-nextick-args | 2.0.1 | MIT |
| process-warning | 4.0.1, 5.1.1 | MIT |
| quick-format-unescaped | 4.0.4 | MIT |
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| react-leaflet | 5.0.0 | Hippocratic-2.1 |
| readable-stream | 2.3.8 | MIT |
| real-require | 1.0.0 | MIT |
| reflect-metadata | 0.2.2 | Apache-2.0 |
| require-from-string | 2.0.2 | MIT |
| ret | 0.5.1 | MIT |
| reusify | 1.1.0 | MIT |
| rfdc | 1.4.1 | MIT |
| rrule-temporal | 2.2.8 | MIT |
| rxjs | 7.8.2 | Apache-2.0 |
| safe-buffer | 5.1.2 | MIT |
| safe-regex2 | 5.1.2 | MIT |
| safe-stable-stringify | 2.5.0 | MIT |
| scheduler | 0.28.0 | MIT |
| secure-json-parse | 4.1.1 | BSD-3-Clause |
| semver | 7.8.5 | ISC |
| serialize-error | 13.0.2 | MIT |
| set-cookie-parser | 2.7.2 | MIT |
| setimmediate | 1.0.5 | MIT |
| sonic-boom | 4.2.1 | MIT |
| split2 | 4.2.0 | ISC |
| string_decoder | 1.1.1 | MIT |
| strtok3 | 10.6.2 | MIT |
| tagged-tag | 1.0.0 | MIT |
| temporal-spec | 1.0.1 | Apache-2.0 |
| thread-stream | 4.2.0 | MIT |
| toad-cache | 3.7.4 | MIT |
| token-types | 6.1.2 | MIT |
| tslib | 2.8.1 | 0BSD |
| type-fest | 5.10.0 | (MIT OR CC0-1.0) |
| uid | 2.0.2 | MIT |
| uint8array-extras | 1.6.0 | MIT |
| undici-types | 8.9.0 | MIT |
| util-deprecate | 1.0.2 | MIT |
| xtend | 4.0.2 | MIT |
| yaml | 2.9.1 | ISC |
| zod | 4.6.7 | MIT |
