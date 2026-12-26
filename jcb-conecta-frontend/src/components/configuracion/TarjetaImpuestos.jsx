import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import useImpuestos from '../../hooks/useImpuestos'
import { erroresCampos, mensajeError } from '../../utils/errores'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Insignia from '../common/Insignia'
import Interruptor from '../common/Interruptor'
import Modal from '../common/Modal'
import Tarjeta from '../common/Tarjeta'

function ModalImpuesto({ inicial, paises, bases, alGuardar, alCerrar }) {
  const [d, setD] = useState({ ...inicial, tasa: inicial.tasa ?? '', nota: inicial.nota ?? '' })
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }))
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true); setErrores({}); setMensaje(null)
    try { await alGuardar(d.id, { ...d, tasa: d.tasa === '' ? null : Number(d.tasa), nota: d.nota || null }); alCerrar() } catch (x) { setErrores(erroresCampos(x)); setMensaje(mensajeError(x)) } finally { setEnviando(false) }
  }
  return (
    <Modal abierto titulo={d.id ? `Impuesto: ${inicial.nombre}` : 'Agregar impuesto'} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-impuesto" cargando={enviando}>Guardar</Boton></>}>
      <form id="form-impuesto" onSubmit={enviar} className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="País" opciones={paises} value={d.pais} onChange={cambiar('pais')} error={errores.pais} />
          <Campo etiqueta="Tasa (%)" type="number" step="0.001" min="0" max="200" value={d.tasa} onChange={cambiar('tasa')} error={errores.tasa} ayuda="Déjala vacía mientras no esté definida." />
        </div>
        <Campo etiqueta="Nombre" required maxLength={80} value={d.nombre} onChange={cambiar('nombre')} error={errores.nombre} />
        <Campo etiqueta="Se calcula sobre" opciones={Object.entries(bases).map(([value, label]) => ({ value, label }))} value={d.base} onChange={cambiar('base')} error={errores.base} />
        <Campo etiqueta="Nota interna" como="textarea" rows={2} maxLength={300} value={d.nota} onChange={cambiar('nota')} error={errores.nota} ayuda="Solo la ve JCB. Por ejemplo, quién confirmó la tasa y cuándo." />
        <div className="flex items-center justify-between text-sm"><span>Mostrar en el estimado al comprador</span><Interruptor activo={d.activo} etiqueta="Activo" alCambiar={(v) => setD((x) => ({ ...x, activo: v }))} /></div>
        {mensaje && !Object.keys(errores).length && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
      </form>
    </Modal>
  )
}

/** Impuestos de Perú y Venezuela (V9): JCB define las tasas; solo los activos aparecen en el estimado del comprador. */
export default function TarjetaImpuestos() {
  const t = useImpuestos()
  const [editando, setEditando] = useState(null)
  const d = t.lista.datos
  return (
    <Tarjeta titulo="Impuestos de Perú y Venezuela" acciones={d && <Boton tamano="sm" variante="secundario" icono={Plus} onClick={() => setEditando({ pais: 'Venezuela', nombre: '', base: 'cif', activo: false })}>Agregar</Boton>}>
      <p className="mb-3 text-xs text-texto-suave">El comprador ve un estimado al aceptar la cotización y en su orden. No cambia lo que paga a JCB. Confirma cada tasa con el contador y el agente de aduana antes de activarla.</p>
      {t.lista.error && <p className="text-sm text-peligro">{t.lista.error}</p>}
      <ul className="divide-y divide-borde">
        {d?.tributos.map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span><b>{x.nombre}</b> <span className="text-texto-suave">· {x.pais}</span><span className="block text-xs text-texto-suave">{d.bases[x.base]}</span></span>
            <span className="flex shrink-0 items-center gap-2">
              <b>{x.tasa == null ? 'Sin tasa' : `${x.tasa} %`}</b><Insignia tono={x.activo ? 'exito' : 'neutro'}>{x.activo ? 'Activo' : 'Inactivo'}</Insignia>
              <Boton tamano="sm" variante="fantasma" icono={Pencil} aria-label={`Editar ${x.nombre} de ${x.pais}`} onClick={() => setEditando(x)} />
            </span>
          </li>
        ))}
      </ul>
      {editando && <ModalImpuesto inicial={editando} paises={d.paises} bases={d.bases} alGuardar={t.guardar} alCerrar={() => setEditando(null)} />}
    </Tarjeta>
  )
}
