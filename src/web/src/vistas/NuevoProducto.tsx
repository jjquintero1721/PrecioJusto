import type { Producto } from '@pj/contracts';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { api, ErrorApi, SinConexion } from '../api';
import { Aviso, Dialogo } from '../componentes';

type Categoria = { id: string; nombre: string };
type Candidato = { id: string; nombre: string };
const UNIDADES: Array<[string, string]> = [
  ['g', 'gramos (g)'],
  ['kg', 'kilogramos (kg)'],
  ['lb_co', 'libras de mercado (500 g)'],
  ['ml', 'mililitros (ml)'],
  ['L', 'litros (L)'],
  ['und', 'unidades'],
  ['docena', 'docenas'],
];

/**
 * RF-11: proponer un producto que no está en el catálogo. Queda pendiente de moderación, pero quien lo
 * propone puede registrar su precio de inmediato. Si hay productos parecidos, se ofrecen antes de crear uno.
 */
export function NuevoProducto({ abierto, cerrar, alCrear, nombreInicial = '' }: { abierto: boolean; cerrar: () => void; alCrear: (p: Producto) => void; nombreInicial?: string }) {
  const id = useId();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [nombre, setNombre] = useState(nombreInicial);
  const [marca, setMarca] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [cantidad, setCantidad] = useState('');
  const [unidad, setUnidad] = useState('g');
  const [empaque, setEmpaque] = useState('1');
  const [candidatos, setCandidatos] = useState<Candidato[]>([]);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setNombre(nombreInicial);
    api<{ items: Categoria[] }>('/categorias')
      .then((r) => setCategorias(r.items))
      .catch(() => setError('Para proponer un producto necesitas señal.'));
  }, [abierto, nombreInicial]);

  const enviar = async (confirmarNuevo: boolean) => {
    setEnviando(true);
    setError('');
    try {
      const creado = await api<Producto>(`/productos/propuestas${confirmarNuevo ? '?confirmarNuevo=true' : ''}`, {
        metodo: 'POST',
        cuerpo: { nombre: nombre.trim(), marca: marca.trim() || undefined, categoriaId, cantidad: Number(cantidad.replace(',', '.')), unidad, unidadesPorEmpaque: Number(empaque) || 1 },
      });
      alCrear(creado);
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 409) setCandidatos((e.problema.candidatos ?? []) as Candidato[]);
      else if (e instanceof SinConexion) setError('Para proponer un producto necesitas señal.');
      else setError(e instanceof ErrorApi ? e.message : 'No se pudo proponer el producto. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const elegirCandidato = async (c: Candidato) => {
    try {
      const r = await api<{ items: Producto[] }>(`/productos?q=${encodeURIComponent(c.nombre)}&limite=20`);
      const p = r.items.find((x) => x.id === c.id);
      if (p) alCrear(p);
    } catch {
      setError('No se pudo abrir ese producto. Búscalo por su nombre.');
    }
  };

  const alEnviar = (e: FormEvent) => {
    e.preventDefault();
    void enviar(false);
  };
  const valido = nombre.trim().length >= 2 && categoriaId !== '' && Number(cantidad.replace(',', '.')) > 0;

  return (
    <Dialogo abierto={abierto} titulo="Proponer un producto" cerrar={cerrar}>
      {candidatos.length > 0 ? (
        <div className="formulario">
          <Aviso tipo="advertencia">Hay productos parecidos en el catálogo. ¿Es alguno de estos?</Aviso>
          <div className="lista-establecimientos">
            {candidatos.map((c) => (
              <button key={c.id} type="button" className="elegible" onClick={() => void elegirCandidato(c)}>
                <span>{c.nombre}</span>
              </button>
            ))}
          </div>
          <button type="button" className="boton boton-secundario" onClick={() => void enviar(true)} disabled={enviando}>
            No, es otro producto: proponerlo
          </button>
        </div>
      ) : (
        <form className="formulario" onSubmit={alEnviar}>
          <p className="ayuda">Queda pendiente de revisión, pero puedes registrar su precio de inmediato.</p>
          <div className="campo">
            <label htmlFor={`${id}-nombre`}>Nombre del producto</label>
            <input id={`${id}-nombre`} value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={2} maxLength={120} autoComplete="off" />
          </div>
          <div className="campo">
            <label htmlFor={`${id}-marca`}>Marca (opcional)</label>
            <input id={`${id}-marca`} value={marca} onChange={(e) => setMarca(e.target.value)} maxLength={60} autoComplete="off" />
          </div>
          <div className="campo">
            <label htmlFor={`${id}-categoria`}>Categoría</label>
            <select id={`${id}-categoria`} value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} required>
              <option value="">Elige una categoría</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="campo-doble">
            <div className="campo">
              <label htmlFor={`${id}-cantidad`}>Contenido</label>
              <input id={`${id}-cantidad`} inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} required placeholder="500" />
            </div>
            <div className="campo">
              <label htmlFor={`${id}-unidad`}>Unidad</label>
              <select id={`${id}-unidad`} value={unidad} onChange={(e) => setUnidad(e.target.value)}>
                {UNIDADES.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="campo">
            <label htmlFor={`${id}-empaque`}>Unidades por paquete</label>
            <input id={`${id}-empaque`} inputMode="numeric" value={empaque} onChange={(e) => setEmpaque(e.target.value.replace(/\D/g, ''))} />
          </div>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <button type="submit" className="boton boton-principal" disabled={enviando || !valido}>
            {enviando ? 'Enviando…' : 'Proponer producto'}
          </button>
        </form>
      )}
    </Dialogo>
  );
}
