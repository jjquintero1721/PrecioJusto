/** Fuente de la hora actual; las pruebas la sustituyen para controlar el paso del tiempo. */
export abstract class Reloj {
  abstract ahora(): Date;
}

export class RelojSistema extends Reloj {
  ahora(): Date {
    return new Date();
  }
}
