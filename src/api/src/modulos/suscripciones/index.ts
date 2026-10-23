import { randomUUID } from 'node:crypto';
import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Module, Post, Query, Res, UseGuards } from '@nestjs/common';
import { EventoPagoSchema, NuevaSuscripcionSchema } from '@pj/contracts';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { GuardaAutenticacion, Requiere, Usuario, type UsuarioActual } from '../../comun/auth';
import { CONFIG, type Config } from '../../comun/config';
import { ErrorHttp, validar } from '../../comun/http';
import { eventoFirmado, PasarelaPagos } from './pasarela';
import { PasarelaSimulada } from './pasarela-simulada';
import { PasarelaWompi } from './pasarela-wompi';
import { SuscripcionesServicio } from './suscripciones.servicio';

const Referencia = z.string().regex(/^PJ-[0-9a-f-]{36}-\d{1,4}$/);
const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

/** RF-C08 a RF-C10 (ADR-0028 a ADR-0030). */
@Controller()
export class SuscripcionesControlador {
  constructor(
    private readonly servicio: SuscripcionesServicio,
    private readonly pasarela: PasarelaPagos,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private exigirHabilitado(): void {
    if (!this.servicio.habilitado) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Los planes de pago están desactivados');
  }

  @Get('planes')
  planes() {
    this.exigirHabilitado();
    return { items: this.servicio.catalogo() };
  }

  @Get('suscripciones/mia')
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async mia(@Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    return this.servicio.mia(u.id);
  }

  @Post('suscripciones')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async suscribir(@Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    return this.servicio.iniciarPago(u.id, validar(NuevaSuscripcionSchema, cuerpo));
  }

  @Post('suscripciones/cancelacion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async cancelar(@Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    await this.servicio.cancelar(u.id);
  }

  /** Eventos de la pasarela: sin sesión, autenticados por su firma (ADR-0030). */
  @Post('pagos/eventos')
  @HttpCode(HttpStatus.OK)
  async evento(@Body() cuerpo: unknown) {
    this.exigirHabilitado();
    return { resultado: await this.servicio.procesarEvento(validar(EventoPagoSchema, cuerpo)) };
  }

  /** La pasarela devuelve aquí al comercio; solo informa: la activación la hacen el evento o la conciliación. */
  @Get('pagos/retorno')
  retorno(@Query('referencia') referencia: string | undefined, @Res() res: FastifyReply) {
    const ref = Referencia.safeParse(referencia);
    const destino = new URL(`/#/cuenta${ref.success ? `?pago=${ref.data}` : ''}`, this.config.URL_PUBLICA).toString();
    void res.code(HttpStatus.SEE_OTHER).header('location', destino).send();
  }

  @Get('pasarela-simulada/checkout')
  async checkoutSimulado(@Query('referencia') referencia: string, @Query('firma') firma: string, @Res() res: FastifyReply) {
    const p = await this.pagoSimulado(referencia, firma);
    const enlace = (resultado: string) => `/api/v1/pasarela-simulada/confirmar?referencia=${p.referencia}&amp;firma=${firma}&amp;resultado=${resultado}`;
    void res
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(
        `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pasarela simulada</title>` +
          `<style>body{font-family:system-ui,sans-serif;background:#f4f7f5;color:#15211b;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px}main{background:#fff;border-radius:20px;padding:28px;max-width:420px;width:100%;box-shadow:0 12px 32px -18px rgb(18 55 42/.35)}h1{font-size:1.4rem;margin:0 0 8px}p{color:#3f4d45}.monto{font-size:2rem;font-weight:800;color:#12372a;margin:16px 0}a{display:block;text-align:center;padding:14px;border-radius:999px;font-weight:700;text-decoration:none;margin-top:10px}.si{background:#12372a;color:#fff}.no{border:1.5px solid #8fa398;color:#12372a}small{display:block;margin-top:18px;color:#5b6a62}</style></head>` +
          `<body><main><h1>Pasarela de pagos simulada</h1><p>Entorno de demostración: no se cobra dinero real.</p>` +
          `<div class="monto">${pesos.format(p.montoCentavos / 100)}</div><p>Referencia ${p.referencia}</p>` +
          `<a class="si" href="${enlace('aprobar')}">Aprobar el pago</a><a class="no" href="${enlace('rechazar')}">Rechazar el pago</a>` +
          `<small>La plataforma recibirá un evento firmado igual al de la pasarela real.</small></main></body></html>`,
      );
  }

  @Get('pasarela-simulada/confirmar')
  async confirmarSimulado(@Query('referencia') referencia: string, @Query('firma') firma: string, @Query('resultado') resultado: string, @Res() res: FastifyReply) {
    const p = await this.pagoSimulado(referencia, firma);
    const estado = resultado === 'aprobar' ? 'APPROVED' : 'DECLINED';
    const evento = eventoFirmado({ id: `sim-${randomUUID()}`, referencia: p.referencia, estado, montoCentavos: p.montoCentavos, moneda: p.moneda }, this.config.PAGOS_SECRETO_EVENTOS);
    await this.servicio.procesarEvento(evento);
    void res.code(HttpStatus.SEE_OTHER).header('location', `/api/v1/pagos/retorno?referencia=${p.referencia}`).send();
  }

  private async pagoSimulado(referencia: string, firma: string) {
    this.exigirHabilitado();
    const ref = Referencia.safeParse(referencia);
    if (!(this.pasarela instanceof PasarelaSimulada) || !ref.success || this.pasarela.firmar(ref.data) !== firma) {
      throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Pago no encontrado');
    }
    const p = await this.servicio.pagoPendiente(ref.data);
    if (!p || p.estado !== 'pendiente') throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Pago no encontrado o ya procesado');
    return p;
  }
}

@Module({
  controllers: [SuscripcionesControlador],
  providers: [
    SuscripcionesServicio,
    { provide: PasarelaPagos, inject: [CONFIG], useFactory: (c: Config) => (c.PASARELA === 'wompi' ? new PasarelaWompi(c) : new PasarelaSimulada(c)) },
  ],
  exports: [SuscripcionesServicio],
})
export class SuscripcionesModulo {}

export { SuscripcionesServicio } from './suscripciones.servicio';
