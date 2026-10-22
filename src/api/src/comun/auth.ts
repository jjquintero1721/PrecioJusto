import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { jwtVerify, SignJWT } from 'jose';
import { CONFIG, type Config } from './config';
import { ErrorHttp } from './http';

export type Rol = 'reportante' | 'comercio' | 'moderador';
export interface UsuarioActual {
  id: string;
  rol: Rol;
}

@Injectable()
export class Tokens {
  private readonly clave: Uint8Array;

  constructor(@Inject(CONFIG) config: Config) {
    this.clave = new TextEncoder().encode(config.JWT_SECRETO);
  }

  async emitirAcceso(u: UsuarioActual): Promise<string> {
    return new SignJWT({ rol: u.rol }).setProtectedHeader({ alg: 'HS256' }).setSubject(u.id).setIssuedAt().setExpirationTime('15m').sign(this.clave);
  }

  async emitirRenovacion(u: UsuarioActual): Promise<string> {
    return new SignJWT({ rol: u.rol, tipo: 'renovacion' }).setProtectedHeader({ alg: 'HS256' }).setSubject(u.id).setIssuedAt().setExpirationTime('7d').sign(this.clave);
  }

  async verificar(token: string, tipo: 'acceso' | 'renovacion' = 'acceso'): Promise<UsuarioActual> {
    try {
      const { payload } = await jwtVerify(token, this.clave, { algorithms: ['HS256'] });
      if ((payload['tipo'] === 'renovacion') !== (tipo === 'renovacion')) throw new Error('tipo de token');
      return { id: String(payload.sub), rol: payload['rol'] as Rol };
    } catch {
      throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'Sesión inválida o vencida');
    }
  }
}

const ROLES = 'roles';
/** Restringe una ruta a los roles indicados; sin roles, basta con estar autenticado. */
export const Requiere = (...roles: Rol[]) => SetMetadata(ROLES, roles);

export type SolicitudAutenticada = FastifyRequest & { usuario?: UsuarioActual };

@Injectable()
export class GuardaAutenticacion implements CanActivate {
  constructor(
    private readonly tokens: Tokens,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const req = contexto.switchToHttp().getRequest<SolicitudAutenticada>();
    const encabezado = req.headers.authorization ?? '';
    if (!encabezado.startsWith('Bearer ')) throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'Se requiere iniciar sesión');
    req.usuario = await this.tokens.verificar(encabezado.slice(7));
    const roles = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES, [contexto.getHandler(), contexto.getClass()]);
    if (roles && roles.length > 0 && !roles.includes(req.usuario.rol)) {
      throw new ErrorHttp(HttpStatus.FORBIDDEN, 'Su rol no permite esta acción');
    }
    return true;
  }
}

export const Usuario = createParamDecorator((_: unknown, ctx: ExecutionContext): UsuarioActual => {
  const u = ctx.switchToHttp().getRequest<SolicitudAutenticada>().usuario;
  if (!u) throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'Se requiere iniciar sesión');
  return u;
});
