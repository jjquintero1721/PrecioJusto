import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Inject, Module, Param, ParseUUIDPipe, Post, Query, Res, UseGuards } from '@nestjs/common';
import { EventoPagoSchema, NuevaSuscripcionSchema, NuevoMetodoPagoSchema, RenovacionSchema } from '@pj/contracts';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { GuardaAutenticacion, Requiere, Usuario, type UsuarioActual } from '../../comun/auth';
import { CONFIG, pasarelaEfectiva, type Config } from '../../comun/config';
import { ErrorHttp, validar } from '../../comun/http';
import { eventoFirmado, PasarelaPagos } from './pasarela';
import { ErrorTarjeta, PasarelaSimulada } from './pasarela-simulada';
import { PasarelaWompi } from './pasarela-wompi';
import { SuscripcionesServicio } from './suscripciones.servicio';

const Referencia = z.string().regex(/^PJ-[0-9a-f-]{36}-\d{1,4}$/);
const Historial = z.object({ pagina: z.coerce.number().int().min(1).default(1), tamano: z.coerce.number().int().min(1).max(50).default(5) });
const TarjetaSimulada = z.object({ number: z.string(), cvc: z.string(), exp_month: z.string(), exp_year: z.string(), card_holder: z.string() });
const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

const pagina = (titulo: string, cuerpo: string) =>
  `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${titulo}</title>` +
  `<style>body{font-family:system-ui,sans-serif;background:#f4f7f5;color:#15211b;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px}main{background:#fff;border-radius:20px;padding:28px;max-width:440px;width:100%;box-shadow:0 12px 32px -18px rgb(18 55 42/.35)}h1{font-size:1.4rem;margin:0 0 8px}p{color:#3f4d45}.monto{font-size:2rem;font-weight:800;color:#12372a;margin:16px 0}a{display:block;text-align:center;padding:14px;border-radius:999px;font-weight:700;text-decoration:none;margin-top:10px;background:#12372a;color:#fff}small{display:block;margin-top:18px;color:#5b6a62}</style></head><body><main>${cuerpo}</main></body></html>`;

/** RF-C08 a RF-C10, RF-C12 y RF-C13 (ADR-0028, ADR-0030, ADR-0031). */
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

  @Get('pagos/configuracion')
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async configuracion() {
    this.exigirHabilitado();
    return this.servicio.configuracion();
  }

  @Get('pagos/bancos-pse')
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async bancos() {
    this.exigirHabilitado();
    return { items: await this.servicio.bancosPse() };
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

  @Post('suscripciones/renovacion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async renovacion(@Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    await this.servicio.configurarRenovacion(u.id, validar(RenovacionSchema, cuerpo));
  }

  @Get('metodos-pago')
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async metodos(@Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    return { items: await this.servicio.metodos(u.id) };
  }

  @Post('metodos-pago')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async agregarMetodo(@Body() cuerpo: unknown, @Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    return this.servicio.agregarMetodo(u.id, validar(NuevoMetodoPagoSchema, cuerpo));
  }

  @Post('metodos-pago/:id/predeterminado')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async predeterminar(@Param('id', ParseUUIDPipe) id: string, @Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    await this.servicio.predeterminar(u.id, id);
  }

  @Delete('metodos-pago/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async eliminarMetodo(@Param('id', ParseUUIDPipe) id: string, @Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    await this.servicio.eliminarMetodo(u.id, id);
  }

  @Get('pagos')
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async historial(@Query() consulta: unknown, @Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    const q = validar(Historial, consulta);
    return this.servicio.historial(u.id, q.pagina, q.tamano);
  }

  /** La pasarela (o el banco, en PSE) devuelve aquí al comercio; solo informa: la activación es del servidor. */
  @Get('pagos/retorno')
  retorno(@Query('referencia') referencia: string | undefined, @Res() res: FastifyReply) {
    const ref = Referencia.safeParse(referencia);
    const destino = new URL(`/#/pago${ref.success ? `?referencia=${ref.data}` : ''}`, this.config.URL_PUBLICA).toString();
    void res.code(HttpStatus.SEE_OTHER).header('location', destino).send();
  }

  @Get('pagos/:referencia')
  @UseGuards(GuardaAutenticacion)
  @Requiere('comercio')
  async estadoPago(@Param('referencia') referencia: string, @Usuario() u: UsuarioActual) {
    this.exigirHabilitado();
    return this.servicio.estadoPago(u.id, validar(Referencia, referencia));
  }

  /** Eventos de la pasarela: sin sesión, autenticados por su firma (ADR-0030). */
  @Post('pagos/eventos')
  @HttpCode(HttpStatus.OK)
  async evento(@Body() cuerpo: unknown) {
    this.exigirHabilitado();
    return { resultado: await this.servicio.procesarEvento(validar(EventoPagoSchema, cuerpo)) };
  }

  /* ----- Simulador compatible con la API de Wompi: solo existe si no hay llaves de Wompi ----- */

  private simulador(): PasarelaSimulada {
    this.exigirHabilitado();
    if (!(this.pasarela instanceof PasarelaSimulada)) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'No encontrado');
    return this.pasarela;
  }

  /** Equivalente de `POST /v1/tokens/cards`: el navegador envía la tarjeta aquí, nunca a la API de la plataforma. */
  @Post('pasarela-simulada/v1/tokens/cards')
  @HttpCode(HttpStatus.CREATED)
  tokenTarjeta(@Body() cuerpo: unknown, @Headers('authorization') autorizacion: string | undefined) {
    const sim = this.simulador();
    if (autorizacion !== `Bearer ${sim.configuracionNavegador().llavePublica}`) throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'Llave pública inválida');
    try {
      return { status: 'CREATED', data: sim.tokenizarTarjeta(validar(TarjetaSimulada, cuerpo)) };
    } catch (e) {
      if (e instanceof ErrorTarjeta) throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, e.message);
      throw e;
    }
  }

  @Get('pasarela-simulada/terminos')
  terminos(@Res() res: FastifyReply) {
    this.simulador();
    void res
      .header('content-type', 'text/html; charset=utf-8')
      .send(pagina('Términos de la pasarela simulada', '<h1>Términos de la pasarela simulada</h1><p>En el entorno de demostración no se procesan pagos reales. Con Wompi configurado, aquí aparecen sus términos de uso y su autorización de datos personales.</p>'));
  }

  /** Banco de pruebas de PSE: el código 1 aprueba y el 2 rechaza, como en el entorno de pruebas de Wompi. */
  @Get('pasarela-simulada/pse')
  pse(@Query('transaccion') transaccion: string, @Res() res: FastifyReply) {
    const t = this.simulador().resultadoPse(String(transaccion));
    if (!t) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Transacción no encontrada');
    const enlace = `/api/v1/pasarela-simulada/pse/confirmar?transaccion=${encodeURIComponent(t.id)}`;
    void res
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(
        pagina(
          'Banco de pruebas PSE',
          `<h1>Banco de pruebas (PSE)</h1><p>Entorno de demostración: no se debita dinero real.</p><div class="monto">${pesos.format(t.montoCentavos / 100)}</div><p>Resultado esperado: <strong>${t.estado === 'APPROVED' ? 'aprobado' : 'rechazado'}</strong>.</p><a href="${enlace}">Continuar</a><small>Referencia ${t.referencia}</small>`,
        ),
      );
  }

  @Get('pasarela-simulada/pse/confirmar')
  async pseConfirmar(@Query('transaccion') transaccion: string, @Res() res: FastifyReply) {
    const t = this.simulador().resultadoPse(String(transaccion));
    if (!t) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Transacción no encontrada');
    await this.servicio.procesarEvento(eventoFirmado(t, this.config.PAGOS_SECRETO_EVENTOS));
    void res.code(HttpStatus.SEE_OTHER).header('location', `/api/v1/pagos/retorno?referencia=${encodeURIComponent(t.referencia)}`).send();
  }
}

@Module({
  controllers: [SuscripcionesControlador],
  providers: [
    SuscripcionesServicio,
    { provide: PasarelaPagos, inject: [CONFIG], useFactory: (c: Config) => (pasarelaEfectiva(c) === 'wompi' ? new PasarelaWompi(c) : new PasarelaSimulada(c)) },
  ],
  exports: [SuscripcionesServicio],
})
export class SuscripcionesModulo {}

export { SuscripcionesServicio } from './suscripciones.servicio';
