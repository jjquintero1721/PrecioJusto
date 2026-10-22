import { Module } from '@nestjs/common';
import { EstablecimientosControlador } from './establecimientos.controlador';
import { EstablecimientosServicio } from './establecimientos.servicio';

@Module({ controllers: [EstablecimientosControlador], providers: [EstablecimientosServicio], exports: [EstablecimientosServicio] })
export class EstablecimientosModulo {}

export { EstablecimientosServicio, aContrato as establecimientoAContrato } from './establecimientos.servicio';
