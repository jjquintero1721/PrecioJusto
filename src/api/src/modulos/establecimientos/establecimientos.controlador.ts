import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ConsultaEstablecimientosSchema, PropuestaEstablecimientoSchema } from '@pj/contracts';
import { GuardaAutenticacion, Requiere, Usuario, type UsuarioActual } from '../../comun/auth';
import { validar } from '../../comun/http';
import { EstablecimientosServicio } from './establecimientos.servicio';

@Controller('establecimientos')
export class EstablecimientosControlador {
  constructor(private readonly servicio: EstablecimientosServicio) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=30')
  async listar(@Query() consulta: unknown) {
    return { items: await this.servicio.listar(validar(ConsultaEstablecimientosSchema, consulta)) };
  }

  @Get(':id')
  async obtener(@Param('id', ParseUUIDPipe) id: string) {
    const { fusionadoEn: _omitido, ...e } = await this.servicio.obtener(id);
    return e;
  }

  @Post()
  @UseGuards(GuardaAutenticacion)
  @Requiere('reportante', 'moderador')
  async proponer(@Body() cuerpo: unknown, @Query('confirmarNuevo') confirmar: string | undefined, @Usuario() u: UsuarioActual) {
    return this.servicio.proponer(validar(PropuestaEstablecimientoSchema, cuerpo), u.id, confirmar === 'true');
  }
}
