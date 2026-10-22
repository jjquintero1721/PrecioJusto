/** Caché en memoria con caducidad (ADR-0002, ADR-0022): acota la latencia de actualidad a su TTL. */
export class CacheTtl<V> {
  private readonly datos = new Map<string, { valor: V; vence: number }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maximo = 2000,
  ) {}

  obtener(clave: string, ahoraMs = Date.now()): V | undefined {
    const e = this.datos.get(clave);
    if (!e) return undefined;
    if (e.vence <= ahoraMs) {
      this.datos.delete(clave);
      return undefined;
    }
    return e.valor;
  }

  guardar(clave: string, valor: V, ahoraMs = Date.now()): void {
    if (this.datos.size >= this.maximo) {
      const masAntigua = this.datos.keys().next().value;
      if (masAntigua !== undefined) this.datos.delete(masAntigua);
    }
    this.datos.set(clave, { valor, vence: ahoraMs + this.ttlMs });
  }

  vaciar(): void {
    this.datos.clear();
  }
}
