import { Module } from '@nestjs/common';
import { CatalogoModulo } from '../catalogo';
import { ConfianzaModulo } from '../confianza';
import { EstablecimientosModulo } from '../establecimientos';
import { RegistroEvidencias } from './fuente-evidencias';
import { LecturaPrecios } from './lectura-precios';
import { PreciosControlador } from './precios.controlador';
import { ProyectorPrecioVigente } from './proyector';
import { RegistrarReporte } from './registrar-reporte';
import { VotarPrecio } from './votar-precio';

@Module({
  imports: [CatalogoModulo, EstablecimientosModulo, ConfianzaModulo],
  controllers: [PreciosControlador],
  providers: [ProyectorPrecioVigente, RegistrarReporte, VotarPrecio, LecturaPrecios, RegistroEvidencias],
  exports: [ProyectorPrecioVigente, LecturaPrecios, RegistroEvidencias],
})
export class PreciosModulo {}

export { LecturaPrecios, type FilaPrecioVigente } from './lectura-precios';
export { ProyectorPrecioVigente } from './proyector';
export { RegistroEvidencias, type FuenteEvidencias } from './fuente-evidencias';
export { LIMITES_APORTE } from './registrar-reporte';
