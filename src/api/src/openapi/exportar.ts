import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { documentoOpenApi } from './documento';

const destino = path.resolve(__dirname, '../../../../docs/api/openapi.json');
writeFileSync(destino, `${JSON.stringify(documentoOpenApi(), null, 2)}\n`);
console.log(`OpenAPI exportado en ${destino}`);
