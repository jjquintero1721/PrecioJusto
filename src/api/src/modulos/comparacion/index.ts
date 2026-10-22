import { Controller, Get, Header, HttpStatus, Module, Query } from '@nestjs/common';
import { ConsultaComparacionSchema } from '@pj/contracts';
import { ErrorHttp, validar } from '../../comun/http';
import { PreciosModulo } from '../precios';
import { ComparacionServicio } from './comparacion.servicio';

@Controller('comparaciones')
export class ComparacionControlador {
  constructor(private readonly servicio: ComparacionServicio) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=30')
  async comparar(@Query() consulta: unknown) {
    return this.servicio.consultar(validar(ConsultaComparacionSchema, consulta));
  }

  /** RF-10: exige ubicación; se usa solo durante la petición (ADR-0018). */
  @Get('cercanos')
  @Header('Cache-Control', 'public, max-age=30')
  async cercanos(@Query() consulta: unknown) {
    const q = validar(ConsultaComparacionSchema, consulta);
    if (q.lat === undefined) throw new ErrorHttp(HttpStatus.BAD_REQUEST, 'Indique lat y lon para buscar cercanos');
    return this.servicio.consultar(q);
  }
}

@Module({ imports: [PreciosModulo], controllers: [ComparacionControlador], providers: [ComparacionServicio] })
export class ComparacionModulo {}
