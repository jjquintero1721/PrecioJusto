import { useId, useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, Dialogo } from '../componentes';

type Opcion = { valor: string; texto: string; tipoObjeto: 'reporte' | 'establecimiento' | 'producto'; motivo: string };

/**
 * RF-13: cualquier persona, con o sin cuenta, puede reportar un precio, una tienda o un producto dudoso,
 * con su motivo. El reporte llega a la cola de moderación.
 */
export function Denunciar({
  abierto,
  cerrar,
  alEnviar,
  objetos,
}: {
  abierto: boolean;
  cerrar: () => void;
  alEnviar: (texto: string) => void;
  objetos: { reporteId?: string; establecimiento?: { id: string; nombre: string }; producto?: { id: string; nombre: string } };
}) {
  const id = useId();
  const opciones: Opcion[] = [
    ...(objetos.reporteId ? [{ valor: 'precio', texto: 'El precio está mal', tipoObjeto: 'reporte' as const, motivo: 'valor_erroneo' }] : []),
    ...(objetos.establecimiento
      ? [
          { valor: 'tienda', texto: `La tienda «${objetos.establecimiento.nombre}» no existe, cerró o está mal ubicada`, tipoObjeto: 'establecimiento' as const, motivo: 'establecimiento_erroneo' },
          { valor: 'repetida', texto: `La tienda «${objetos.establecimiento.nombre}» está repetida`, tipoObjeto: 'establecimiento' as const, motivo: 'duplicado' },
        ]
      : []),
    ...(objetos.producto ? [{ valor: 'producto', texto: `El producto «${objetos.producto.nombre}» tiene un error`, tipoObjeto: 'producto' as const, motivo: 'producto_erroneo' }] : []),
  ];
  const [elegida, setElegida] = useState(opciones[0]?.valor ?? '');
  const [detalle, setDetalle] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const o = opciones.find((x) => x.valor === elegida);
    if (!o) return;
    const objetoId = o.tipoObjeto === 'reporte' ? objetos.reporteId : o.tipoObjeto === 'establecimiento' ? objetos.establecimiento?.id : objetos.producto?.id;
    setEnviando(true);
    setError('');
    try {
      await api('/denuncias', { metodo: 'POST', cuerpo: { tipoObjeto: o.tipoObjeto, objetoId, motivo: o.motivo, detalle: detalle.trim() || undefined } });
      alEnviar('Gracias: un moderador lo revisará.');
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No se pudo enviar el reporte. Revisa tu conexión.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialogo abierto={abierto} titulo="Reportar un error" cerrar={cerrar}>
      <form className="formulario" onSubmit={(e) => void enviar(e)}>
        <fieldset className="opciones-denuncia">
          <legend>¿Qué está mal?</legend>
          {opciones.map((o) => (
            <label key={o.valor}>
              <input type="radio" name={`${id}-motivo`} value={o.valor} checked={elegida === o.valor} onChange={() => setElegida(o.valor)} />
              {o.texto}
            </label>
          ))}
        </fieldset>
        <div className="campo">
          <label htmlFor={`${id}-detalle`}>Detalle (opcional)</label>
          <textarea id={`${id}-detalle`} value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={500} rows={3} />
        </div>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <button type="submit" className="boton boton-principal" disabled={enviando || !elegida}>
          {enviando ? 'Enviando…' : 'Enviar reporte'}
        </button>
      </form>
    </Dialogo>
  );
}
