import { Body, Controller, Get, Headers, HttpStatus, Param, ParseUUIDPipe, Post, Query, Res, UseGuards } from '@nestjs/common';
import { NuevoReporteSchema, VotoSchema } from '@pj/contracts';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { GuardaAutenticacion, Requiere, Usuario, type UsuarioActual } from '../../comun/auth';
import { ErrorHttp, validar } from '../../comun/http';
import { LecturaPrecios } from './lectura-precios';
import { RegistrarReporte } from './registrar-reporte';
import { VotarPrecio } from './votar-precio';

@Controller()
export class PreciosControlador {
  constructor(
    private readonly registrar: RegistrarReporte,
    private readonly votar: VotarPrecio,
    private readonly lectura: LecturaPrecios,
  ) {}

  /** RF-04 / RF-05: registro con clave de idempotencia para los reintentos de la cola sin conexión. */
  @Post('reportes')
  @UseGuards(GuardaAutenticacion)
  @Requiere('reportante')
  async reportar(
    @Body() cuerpo: unknown,
    @Headers('idempotency-key') clave: string | undefined,
    @Usuario() u: UsuarioActual,
    @Res({ passthrough: true }) res: FastifyReply,
  ) {
    const claveValida = z.uuid().safeParse(clave);
    if (!claveValida.success) throw new ErrorHttp(HttpStatus.BAD_REQUEST, 'Falta el encabezado Idempotency-Key (UUID)');
    const { resultado, repetido } = await this.registrar.ejecutar(validar(NuevoReporteSchema, cuerpo), u, claveValida.data);
    res.status(repetido ? HttpStatus.OK : HttpStatus.CREATED);
    return resultado;
  }

  @Post('reportes/:id/votos')
  @UseGuards(GuardaAutenticacion)
  @Requiere('reportante')
  async votarPrecio(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    const v = validar(VotoSchema, cuerpo);
    return this.votar.ejecutar(id, v.tipo, v.cercaniaVerificada, u);
  }

  @Get('presentaciones/:id/historial')
  async historial(@Param('id', ParseUUIDPipe) id: string, @Query('establecimiento', ParseUUIDPipe) establecimientoId: string) {
    return { items: await this.lectura.historial(id, establecimientoId) };
  }
}
