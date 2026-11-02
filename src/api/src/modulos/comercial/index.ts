import { Body, Controller, Get, HttpCode, HttpStatus, Module, type OnModuleInit, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { CargaCsvSchema, NuevaPromocionSchema, PrecioOficialEntradaSchema, ReclamoSchema, SigueIgualSchema } from '@pj/contracts';
import { GuardaAutenticacion, Requiere, Usuario, type UsuarioActual } from '../../comun/auth';
import { validar } from '../../comun/http';
import { ComparacionModulo, RegistroPromociones } from '../comparacion';
import { ModeracionModulo, RegistroDecisiones } from '../moderacion';
import { PreciosModulo, RegistroEvidencias } from '../precios';
import { SuscripcionesModulo } from '../suscripciones';
import { EvidenciasOficiales, PromocionesVigentes } from './adaptadores';
import { ComercialServicio, TIPO_CASO_RECLAMO } from './comercial.servicio';

/** RF-C01 a RF-C03, RF-C07 y RF-C11 (ADR-0024). */
@Controller('comercio')
@UseGuards(GuardaAutenticacion)
@Requiere('comercio')
export class ComercialControlador {
  constructor(private readonly servicio: ComercialServicio) {}

  @Get('perfiles')
  async perfiles(@Usuario() u: UsuarioActual) {
    return { items: await this.servicio.perfiles(u.id) };
  }

  @Post('reclamos')
  @HttpCode(HttpStatus.CREATED)
  async reclamar(@Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    return this.servicio.reclamar(u.id, validar(ReclamoSchema, cuerpo));
  }

  @Get('perfiles/:id/precios')
  async precios(@Param('id', ParseUUIDPipe) id: string, @Usuario() u: UsuarioActual) {
    return { items: await this.servicio.precios(u.id, id) };
  }

  @Post('perfiles/:id/precios')
  @HttpCode(HttpStatus.NO_CONTENT)
  async publicar(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    await this.servicio.publicarPrecio(u.id, id, validar(PrecioOficialEntradaSchema, cuerpo));
  }

  @Post('perfiles/:id/precios/sigue-igual')
  async sigueIgual(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    return this.servicio.sigueIgual(u.id, id, validar(SigueIgualSchema, cuerpo ?? {}).presentacionIds);
  }

  @Post('perfiles/:id/precios/csv')
  async csv(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    return this.servicio.cargarCsv(u.id, id, validar(CargaCsvSchema, cuerpo).contenido);
  }

  @Get('perfiles/:id/promociones')
  async promociones(@Param('id', ParseUUIDPipe) id: string, @Usuario() u: UsuarioActual) {
    return { items: await this.servicio.promociones(u.id, id) };
  }

  @Post('perfiles/:id/promociones')
  @HttpCode(HttpStatus.CREATED)
  async crearPromocion(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    return this.servicio.crearPromocion(u.id, id, validar(NuevaPromocionSchema, cuerpo));
  }

  @Post('promociones/:id/retiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  async retirar(@Param('id', ParseUUIDPipe) id: string, @Usuario() u: UsuarioActual) {
    await this.servicio.retirarPromocion(u.id, id);
  }
}

/** Módulo opcional: se conecta al núcleo registrando sus adaptadores en los puertos de extensión (ADR-0024). */
@Module({
  imports: [PreciosModulo, ComparacionModulo, ModeracionModulo, SuscripcionesModulo],
  controllers: [ComercialControlador],
  providers: [ComercialServicio, EvidenciasOficiales, PromocionesVigentes],
  exports: [ComercialServicio],
})
export class ComercialModulo implements OnModuleInit {
  constructor(
    private readonly servicio: ComercialServicio,
    private readonly evidencias: EvidenciasOficiales,
    private readonly promociones: PromocionesVigentes,
    private readonly registroEvidencias: RegistroEvidencias,
    private readonly registroPromociones: RegistroPromociones,
    private readonly registroDecisiones: RegistroDecisiones,
  ) {}

  onModuleInit(): void {
    this.registroEvidencias.registrar(this.evidencias);
    this.registroPromociones.registrar(this.promociones);
    this.registroDecisiones.registrar(TIPO_CASO_RECLAMO, (tx, objetoId, decision) => this.servicio.decidirReclamo(tx, objetoId, decision));
  }
}

export { ComercialServicio } from './comercial.servicio';
