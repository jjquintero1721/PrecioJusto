import type { ConfiguracionPago } from '@pj/contracts';
import { marcaTarjeta } from '@pj/domain';
import { CreditCard, Lock } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { api } from '../api';
import { formatearNumero, formatearVence, soloDigitos, type DatosTarjeta } from '../pagos';
import './pago.css';

export const TARJETA_VACIA: DatosTarjeta = { numero: '', titular: '', vence: '', cvc: '' };
const NOMBRE_MARCA = { VISA: 'Visa', MASTERCARD: 'Mastercard', AMEX: 'American Express', OTRA: '' } as const;

export function useConfiguracionPago() {
  const [config, setConfig] = useState<ConfiguracionPago | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<ConfiguracionPago>('/pagos/configuracion')
      .then(setConfig)
      .catch(() => setError('La pasarela de pagos no está disponible en este momento. Inténtalo de nuevo en unos minutos.'));
  }, []);
  return { config, error };
}

/** Datos de la tarjeta; se envían directamente a la pasarela para tokenizarlos (ADR-0031). */
export function FormularioTarjeta({ datos, cambiar, errores }: { datos: DatosTarjeta; cambiar: (d: DatosTarjeta) => void; errores: Partial<Record<keyof DatosTarjeta, string>> }) {
  const id = useId();
  const marca = soloDigitos(datos.numero).length >= 2 ? NOMBRE_MARCA[marcaTarjeta(datos.numero)] : '';
  const error = (campo: keyof DatosTarjeta) =>
    errores[campo] ? (
      <p id={`${id}-${campo}-error`} className="error-campo">
        {errores[campo]}
      </p>
    ) : null;
  const describir = (campo: keyof DatosTarjeta) => (errores[campo] ? `${id}-${campo}-error` : undefined);

  return (
    <div className="formulario-tarjeta">
      <div className="campo">
        <label htmlFor={`${id}-numero`}>Número de la tarjeta</label>
        <div className="entrada-con-marca">
          <CreditCard aria-hidden="true" />
          <input
            id={`${id}-numero`}
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="0000 0000 0000 0000"
            value={datos.numero}
            onChange={(e) => cambiar({ ...datos, numero: formatearNumero(e.target.value) })}
            aria-invalid={Boolean(errores.numero)}
            aria-describedby={describir('numero')}
          />
          {marca && <span className="marca-detectada">{marca}</span>}
        </div>
        {error('numero')}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-titular`}>Nombre del titular</label>
        <input
          id={`${id}-titular`}
          autoComplete="cc-name"
          placeholder="Como aparece en la tarjeta"
          value={datos.titular}
          onChange={(e) => cambiar({ ...datos, titular: e.target.value })}
          aria-invalid={Boolean(errores.titular)}
          aria-describedby={describir('titular')}
        />
        {error('titular')}
      </div>
      <div className="fila-campos">
        <div className="campo">
          <label htmlFor={`${id}-vence`}>Vence (MM/AA)</label>
          <input
            id={`${id}-vence`}
            inputMode="numeric"
            autoComplete="cc-exp"
            placeholder="MM/AA"
            value={datos.vence}
            onChange={(e) => cambiar({ ...datos, vence: formatearVence(e.target.value) })}
            aria-invalid={Boolean(errores.vence)}
            aria-describedby={describir('vence')}
          />
          {error('vence')}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-cvc`}>Código de seguridad</label>
          <input
            id={`${id}-cvc`}
            inputMode="numeric"
            autoComplete="cc-csc"
            placeholder="CVC"
            value={datos.cvc}
            onChange={(e) => cambiar({ ...datos, cvc: soloDigitos(e.target.value).slice(0, 4) })}
            aria-invalid={Boolean(errores.cvc)}
            aria-describedby={describir('cvc')}
          />
          {error('cvc')}
        </div>
      </div>
      <p className="ayuda nota-segura">
        <Lock aria-hidden="true" />
        Los datos de la tarjeta van cifrados directamente a la pasarela de pagos; PrecioJusto nunca los recibe ni los guarda.
      </p>
    </div>
  );
}

/** Aceptación de los términos y de la autorización de datos de la pasarela (tokens de aceptación de Wompi). */
export function AceptacionTerminos({ config, aceptado, cambiar }: { config: ConfiguracionPago; aceptado: boolean; cambiar: (v: boolean) => void }) {
  return (
    <label className="casilla">
      <input type="checkbox" checked={aceptado} onChange={(e) => cambiar(e.target.checked)} />
      <span>
        Acepto los{' '}
        <a href={config.terminos.enlaceAceptacion} target="_blank" rel="noreferrer">
          términos de uso de la pasarela de pagos
        </a>{' '}
        y la{' '}
        <a href={config.terminos.enlaceDatosPersonales} target="_blank" rel="noreferrer">
          autorización de tratamiento de datos personales
        </a>
        .
      </span>
    </label>
  );
}

/** Datos de prueba publicados por Wompi para su entorno de pruebas. */
export function DatosPrueba() {
  return (
    <details className="datos-prueba">
      <summary>Datos de prueba (entorno de pruebas)</summary>
      <ul>
        <li>Tarjeta aprobada: 4242 4242 4242 4242, cualquier fecha futura y CVC de 3 dígitos.</li>
        <li>Tarjeta rechazada: 4111 1111 1111 1111.</li>
        <li>Nequi aprobado: 3991111111; rechazado: 3992222222.</li>
        <li>PSE: el banco con código 1 aprueba y el 2 rechaza.</li>
      </ul>
    </details>
  );
}
