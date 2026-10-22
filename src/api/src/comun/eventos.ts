import { EventEmitter } from 'node:events';

/** Eventos de dominio entre módulos del monolito (ADR-0004). Las dependencias van siempre en un sentido. */
export interface MapaEventos {
  'caso.requerido': { tipo: string; objetoTipo: string; objetoId: string; motivo: string; prioridad: number };
  'precios.cambiaron': { presentacionId?: string; establecimientoId?: string };
}

export class BusEventos {
  private readonly emisor = new EventEmitter();

  emitir<K extends keyof MapaEventos>(evento: K, datos: MapaEventos[K]): void {
    this.emisor.emit(evento, datos);
  }

  suscribir<K extends keyof MapaEventos>(evento: K, manejador: (datos: MapaEventos[K]) => void | Promise<void>): void {
    this.emisor.on(evento, (datos: MapaEventos[K]) => {
      void Promise.resolve(manejador(datos)).catch(() => undefined);
    });
  }
}
