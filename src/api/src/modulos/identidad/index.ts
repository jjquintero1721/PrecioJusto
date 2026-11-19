import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Ip, Module, Post, Req, Res, UseGuards } from '@nestjs/common';
import { AutorizacionComunicacionesSchema, RectificacionSchema, RegistroSchema, SesionSchema } from '@pj/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { GuardaAutenticacion, Usuario, type UsuarioActual } from '../../comun/auth';
import { ErrorHttp, validar } from '../../comun/http';
import { IdentidadServicio } from './identidad.servicio';

const COOKIE = 'pj_renovacion';
const opcionesCookie = { httpOnly: true, secure: true, sameSite: 'strict' as const, path: '/api/v1/auth', maxAge: 7 * 86_400 };

@Controller()
export class IdentidadControlador {
  constructor(private readonly servicio: IdentidadServicio) {}

  @Post('auth/registro')
  @HttpCode(HttpStatus.CREATED)
  async registrar(@Body() cuerpo: unknown, @Ip() ip: string, @Headers('x-huella-dispositivo') huella: string | undefined) {
    return this.servicio.registrar(validar(RegistroSchema, cuerpo), ip, huella);
  }

  @Post('auth/verificar')
  @HttpCode(HttpStatus.NO_CONTENT)
  async verificar(@Body() cuerpo: unknown) {
    await this.servicio.verificar(validar(z.object({ token: z.string().min(10) }), cuerpo).token);
  }

  @Post('auth/sesion')
  @HttpCode(HttpStatus.OK)
  async sesion(@Body() cuerpo: unknown, @Res({ passthrough: true }) res: FastifyReply) {
    const { correo, contrasena } = validar(SesionSchema, cuerpo);
    const r = await this.servicio.iniciarSesion(correo, contrasena);
    res.setCookie(COOKIE, r.renovacion, opcionesCookie);
    return { acceso: r.acceso, usuario: r.usuario };
  }

  @Post('auth/renovar')
  @HttpCode(HttpStatus.OK)
  async renovar(@Req() req: FastifyRequest, @Res({ passthrough: true }) res: FastifyReply) {
    const token = req.cookies[COOKIE];
    if (!token) throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'No hay sesión para renovar');
    const r = await this.servicio.renovar(token);
    res.setCookie(COOKIE, r.renovacion, opcionesCookie);
    return { acceso: r.acceso };
  }

  @Post('auth/cerrar')
  @HttpCode(HttpStatus.NO_CONTENT)
  cerrar(@Res({ passthrough: true }) res: FastifyReply) {
    res.clearCookie(COOKIE, { path: opcionesCookie.path });
  }

  @Get('me/aportes')
  @UseGuards(GuardaAutenticacion)
  async aportes(@Usuario() u: UsuarioActual) {
    return this.servicio.aportes(u.id);
  }

  @Get('me/datos')
  @UseGuards(GuardaAutenticacion)
  async datos(@Usuario() u: UsuarioActual) {
    return this.servicio.datos(u.id);
  }

  /** RF-19: rectificación del seudónimo o del correo. */
  @Post('me/datos/rectificacion')
  @UseGuards(GuardaAutenticacion)
  @HttpCode(HttpStatus.OK)
  async rectificar(@Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    return this.servicio.rectificar(u.id, validar(RectificacionSchema, cuerpo));
  }

  /** RF-19: otorgar o revocar la autorización de comunicaciones. */
  @Post('me/autorizaciones/comunicaciones')
  @UseGuards(GuardaAutenticacion)
  @HttpCode(HttpStatus.NO_CONTENT)
  async comunicaciones(@Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    await this.servicio.autorizarComunicaciones(u.id, validar(AutorizacionComunicacionesSchema, cuerpo).otorgar);
  }

  @Delete('me/datos')
  @UseGuards(GuardaAutenticacion)
  @HttpCode(HttpStatus.NO_CONTENT)
  async suprimir(@Usuario() u: UsuarioActual) {
    await this.servicio.suprimir(u.id);
  }
}

@Module({ controllers: [IdentidadControlador], providers: [IdentidadServicio], exports: [IdentidadServicio] })
export class IdentidadModulo {}

export { IdentidadServicio, prefijoRed } from './identidad.servicio';
