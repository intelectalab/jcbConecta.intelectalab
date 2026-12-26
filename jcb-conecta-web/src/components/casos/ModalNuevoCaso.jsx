import { useState } from 'react'
import { useAbrirCaso, useOpcionesCasos } from '../../hooks/useCasos'
import { CASO_ASUNTOS, CASO_TIPO, PRIORIDADES } from '../../utils/estados'
import { ACEPTA_ARCHIVO, AYUDA_ARCHIVO } from '../../utils/limitesArchivo'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

const AYUDA_TIPO = {
  [CASO_TIPO.RECLAMO]: 'Diferencias de calidad o cantidad, demoras u otro problema con la orden.',
  [CASO_TIPO.DEVOLUCION]: 'Devolver mercadería ya despachada o entregada.',
  [CASO_TIPO.CANCELACION]: 'Cancelar la orden antes del despacho. Si la producción ya empezó, el fabricante debe aceptar y se descuenta lo pagado al taller.',
}

/**
 * Nuevo caso (P-57). Con ordenFija ({ id, codigo, tipos }) se abre desde el expediente;
 * sin ella, se elige la orden entre las que admiten algún caso.
 * tipos: { Reclamo: null | 'motivo por el que no se puede', ... }
 */
export default function ModalNuevoCaso(props) {
  // El formulario se monta al abrir: cada apertura empieza vacía.
  return props.abierto ? <Formulario {...props} /> : null
}

function Formulario({ ordenFija, alCerrar, alCreado }) {
  const opciones = useOpcionesCasos(!ordenFija)
  const abrir = useAbrirCaso()
  const [ordenId, setOrdenId] = useState(ordenFija ? String(ordenFija.id) : '')
  const [tipo, setTipo] = useState('')
  const [asunto, setAsunto] = useState('')
  const [prioridad, setPrioridad] = useState('Media')
  const [cantidad, setCantidad] = useState('')
  const [motivo, setMotivo] = useState('')
  const [evidencia, setEvidencia] = useState(null)
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)

  const ordenes = ordenFija ? [ordenFija] : (opciones.datos ?? [])
  const orden = ordenes.find((o) => String(o.id) === ordenId)
  const tipos = orden?.tipos ?? {}

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await abrir(orden.id, { tipo, asunto: tipo === CASO_TIPO.CANCELACION ? null : asunto, prioridad, cantidad_afectada: tipo === CASO_TIPO.CANCELACION ? null : cantidad, motivo: motivo.trim(), evidencia })
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) { alCerrar(); alCreado?.(r.id) }
  }

  return (
    <Modal abierto titulo="Nuevo caso" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton type="submit" form="nuevo-caso" cargando={enviando} disabled={!orden || !tipo || (tipo !== CASO_TIPO.CANCELACION && !asunto) || motivo.trim().length < 10}>Registrar</Boton></>}>
      <form id="nuevo-caso" onSubmit={enviar} className="flex flex-col gap-4">
        {ordenFija ? <p className="text-sm">Orden <b>{ordenFija.codigo}</b></p> : (
          <Campo etiqueta="Orden" ayuda={opciones.cargando ? 'Cargando tus órdenes…' : (!ordenes.length ? 'No tienes órdenes en las que se pueda abrir un caso.' : null)}>
            <select aria-label="Orden" className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={ordenId}
              onChange={(e) => { setOrdenId(e.target.value); setTipo('') }}>
              <option value="">Elige la orden</option>
              {ordenes.map((o) => <option key={o.id} value={o.id}>{o.codigo} · {o.producto} · {o.etapa}</option>)}
            </select>
          </Campo>
        )}
        {orden && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Tipo de caso</legend>
            {Object.entries(tipos).map(([t, motivoNo]) => (
              <label key={t} className={`flex gap-3 rounded-control border p-3 text-sm ${tipo === t ? 'border-primario' : 'border-borde'} ${motivoNo ? 'opacity-60' : 'cursor-pointer'}`}>
                <input type="radio" name="tipo" value={t} checked={tipo === t} disabled={Boolean(motivoNo)} onChange={() => setTipo(t)} className="mt-0.5" />
                <span><b>{t}</b><span className="block text-xs text-texto-suave">{motivoNo ?? AYUDA_TIPO[t]}</span></span>
              </label>
            ))}
            {errores.tipo && <p className="text-xs text-peligro">{errores.tipo}</p>}
          </fieldset>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {tipo !== CASO_TIPO.CANCELACION && <Campo etiqueta="¿Sobre qué es?" opciones={[{ value: '', label: 'Elige…' }, ...CASO_ASUNTOS]} value={asunto} onChange={(e) => setAsunto(e.target.value)} error={errores.asunto} />}
          <Campo etiqueta="Prioridad" opciones={PRIORIDADES} value={prioridad} onChange={(e) => setPrioridad(e.target.value)} error={errores.prioridad} />
          {tipo !== CASO_TIPO.CANCELACION && <Campo etiqueta="Unidades afectadas (opcional)" type="number" min="1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} error={errores.cantidad_afectada} />}
        </div>
        <Campo como="textarea" rows={4} maxLength={2000} etiqueta="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} error={errores.motivo}
          ayuda="Describe qué pasó (al menos 10 caracteres). No incluyas datos de contacto: la conversación sigue dentro del caso." />
        <Campo type="file" accept={ACEPTA_ARCHIVO.evidencia} etiqueta="Evidencia (opcional)" ayuda={AYUDA_ARCHIVO.evidencia} error={errores.evidencia}
          onChange={(e) => setEvidencia(e.target.files?.[0] ?? null)} />
      </form>
    </Modal>
  )
}
