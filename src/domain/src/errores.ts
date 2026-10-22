/** Error de una regla de negocio; la capa de aplicación lo traduce a HTTP 422. */
export class ErrorDominio extends Error {
  constructor(
    public readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorDominio';
  }
}
