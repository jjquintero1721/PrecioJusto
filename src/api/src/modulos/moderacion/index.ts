import { Body, Controller, Get, HttpCode, HttpStatus, Module, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { CorreccionSchema, DecisionModeracionSchema, DenunciaSchema } from '@pj/contracts';
import { GuardaAutenticacion, Requiere, Usuario, type UsuarioActual } from '../../comun/auth';
import { validar } from '../../comun/http';
import { PreciosModulo } from '../precios';
import { ModeracionServicio } from './moderacion.servicio';
import { RegistroDecisiones } from './registro-decisiones';

@Controller()
export class ModeracionControlador {
  constructor(private readonly servicio: ModeracionServicio) {}

  @Post('denuncias')
  @HttpCode(HttpStatus.ACCEPTED)
  async denunciar(@Body() cuerpo: unknown) {
    return this.servicio.denunciar(validar(DenunciaSchema, cuerpo));
  }

  /** RF-16: abierto a comercios con o sin cuenta (equidad, ADR-0016). */
  @Post('correcciones')
  @HttpCode(HttpStatus.ACCEPTED)
  async corregir(@Body() cuerpo: unknown) {
    return this.servicio.solicitarCorreccion(validar(CorreccionSchema, cuerpo));
  }

  @Get('moderacion/casos')
  @UseGuards(GuardaAutenticacion)
  @Requiere('moderador')
  async casos(@Query('estado') estado: string | undefined) {
    return { items: await this.servicio.listarCasos(estado === 'resuelto' ? 'resuelto' : 'abierto') };
  }

  @Post('moderacion/casos/:id/decision')
  @UseGuards(GuardaAutenticacion)
  @Requiere('moderador')
  async decidir(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    return this.servicio.decidir(id, validar(DecisionModeracionSchema, cuerpo), u);
  }
}

@Module({ imports: [PreciosModulo], controllers: [ModeracionControlador], providers: [ModeracionServicio, RegistroDecisiones], exports: [ModeracionServicio, RegistroDecisiones] })
export class ModeracionModulo {}

export { ModeracionServicio } from './moderacion.servicio';
export { RegistroDecisiones, type DecisionExtension } from './registro-decisiones';
