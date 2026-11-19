import { Body, Controller, Get, Header, Post, Query, UseGuards } from '@nestjs/common';
import { ConsultaProductosSchema, PropuestaProductoSchema } from '@pj/contracts';
import { GuardaAutenticacion, Requiere, Usuario, type UsuarioActual } from '../../comun/auth';
import { validar } from '../../comun/http';
import { CatalogoServicio } from './catalogo.servicio';

@Controller()
export class CatalogoControlador {
  constructor(private readonly catalogo: CatalogoServicio) {}

  @Get('productos')
  @Header('Cache-Control', 'public, max-age=60')
  async buscar(@Query() consulta: unknown) {
    const { q, limite } = validar(ConsultaProductosSchema, consulta);
    return { items: await this.catalogo.buscar(q, limite) };
  }

  /** Catálogo completo para la búsqueda sin conexión de la PWA (EC-10). */
  @Get('catalogo')
  @Header('Cache-Control', 'public, max-age=300')
  async catalogoCompleto() {
    return { generadoEn: new Date().toISOString(), items: await this.catalogo.catalogoCompleto() };
  }

  @Get('categorias')
  @Header('Cache-Control', 'public, max-age=300')
  async categorias() {
    return { items: await this.catalogo.categorias() };
  }

  @Post('productos/propuestas')
  @UseGuards(GuardaAutenticacion)
  @Requiere('reportante', 'moderador')
  async proponer(@Body() cuerpo: unknown, @Query('confirmarNuevo') confirmar: string | undefined, @Usuario() u: UsuarioActual) {
    return this.catalogo.proponer(validar(PropuestaProductoSchema, cuerpo), u.id, confirmar === 'true');
  }
}
