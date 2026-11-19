import { Body, Controller, HttpCode, Module, Post } from '@nestjs/common';
import { ConsultaCanastaSchema } from '@pj/contracts';
import { validar } from '../../comun/http';
import { CatalogoModulo } from '../catalogo';
import { ComparacionModulo } from '../comparacion';
import { PreciosModulo } from '../precios';
import { CanastaServicio } from './canasta.servicio';

/** Anexo 1, opción A1: canasta comparada. Módulo opcional; el núcleo no depende de él (ADR-0033). */
@Controller('canastas')
export class CanastaControlador {
  constructor(private readonly servicio: CanastaServicio) {}

  /** POST porque la canasta viaja en el cuerpo; no se guarda nada (ADR-0033). */
  @Post('comparacion')
  @HttpCode(200)
  async comparar(@Body() cuerpo: unknown) {
    return this.servicio.comparar(validar(ConsultaCanastaSchema, cuerpo));
  }
}

@Module({ imports: [PreciosModulo, CatalogoModulo, ComparacionModulo], controllers: [CanastaControlador], providers: [CanastaServicio] })
export class CanastaModulo {}
