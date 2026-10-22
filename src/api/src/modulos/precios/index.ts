import { Module } from '@nestjs/common';
import { CatalogoModulo } from '../catalogo';
import { ConfianzaModulo } from '../confianza';
import { EstablecimientosModulo } from '../establecimientos';
import { LecturaPrecios } from './lectura-precios';
import { PreciosControlador } from './precios.controlador';
import { ProyectorPrecioVigente } from './proyector';
import { RegistrarReporte } from './registrar-reporte';
import { VotarPrecio } from './votar-precio';

@Module({
  imports: [CatalogoModulo, EstablecimientosModulo, ConfianzaModulo],
  controllers: [PreciosControlador],
  providers: [ProyectorPrecioVigente, RegistrarReporte, VotarPrecio, LecturaPrecios],
  exports: [ProyectorPrecioVigente, LecturaPrecios],
})
export class PreciosModulo {}

export { LecturaPrecios, type FilaPrecioVigente } from './lectura-precios';
export { ProyectorPrecioVigente } from './proyector';
export { LIMITES_APORTE } from './registrar-reporte';
