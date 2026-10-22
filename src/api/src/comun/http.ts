import {
  ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ErrorDominio } from '@pj/domain';
import type { FastifyReply } from 'fastify';
import { z, ZodError, type ZodType } from 'zod';

/** Valida una entrada con un esquema del contrato; los errores se responden como 400 (Problem Details). */
export function validar<T extends ZodType>(esquema: T, valor: unknown): z.infer<T> {
  return esquema.parse(valor);
}

export class ErrorHttp extends HttpException {
  constructor(status: number, titulo: string, detalle?: string, extra?: Record<string, unknown>) {
    super({ title: titulo, detail: detalle, ...extra }, status);
  }
}

/** Traduce cualquier error a RFC 9457 (application/problem+json). */
@Catch()
export class FiltroProblemas implements ExceptionFilter {
  private readonly log = new Logger('Errores');

  catch(error: unknown, host: ArgumentsHost): void {
    const respuesta = host.switchToHttp().getResponse<FastifyReply>();
    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let cuerpo: Record<string, unknown> = { title: 'Error interno' };

    if (error instanceof ZodError) {
      status = HttpStatus.BAD_REQUEST;
      cuerpo = {
        title: 'Solicitud inválida',
        errores: error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
      };
    } else if (error instanceof ErrorDominio) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      cuerpo = { title: 'Regla de negocio incumplida', detail: error.message, codigo: error.codigo };
    } else if (error instanceof HttpException) {
      status = error.getStatus();
      const r = error.getResponse();
      cuerpo = typeof r === 'string' ? { title: r } : { title: error.message, ...(r as object) };
      delete cuerpo['statusCode'];
      delete cuerpo['message'];
      if (!cuerpo['title']) cuerpo['title'] = error.message;
    } else {
      this.log.error(error instanceof Error ? error.stack : String(error));
    }
    respuesta.status(status).header('content-type', 'application/problem+json').send({ type: 'about:blank', status, ...cuerpo });
  }
}
