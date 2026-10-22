import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { documentoOpenApi } from './documento';

const destino = path.resolve(__dirname, '../../../../docs/api/openapi.json');
// eslint-disable-next-line security/detect-non-literal-fs-filename -- ruta fija derivada de __dirname
writeFileSync(destino, `${JSON.stringify(documentoOpenApi(), null, 2)}\n`);
console.log(`OpenAPI exportado en ${destino}`);
