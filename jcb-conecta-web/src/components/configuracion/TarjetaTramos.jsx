import { ArrowDown, ArrowUp, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTramosExportacion } from '../../hooks/useLogistica'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Interruptor from '../common/Interruptor'
import Pestanas from '../common/Pestanas'
import Tarjeta from '../common/Tarjeta'

/**
 * Tramos del tracking de exportación por vía (F2-4, P-56). «Entregado al comprador» es siempre el último y no se cambia.
 * Los consolidados guardan sus tramos al crearse: un cambio aquí vale para los consolidados nuevos.
 */
export default function TarjetaTramos() {
  const t = useTramosExportacion()
  const vias = t.lista.datos?.vias ?? []
  const [via, setVia] = useState('Aérea')
  const [nombre, setNombre] = useState('')
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const tramos = vias.find((v) => v.via === via)?.tramos ?? []

  const agregar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    const r = await t.agregar({ via, nombre })
    setGuardando(false)
    setErrores(r.errores)
    if (r.ok) setNombre('')
  }

  return (
    <Tarjeta titulo="Tramos de exportación por vía">
      <p className="mb-3 text-xs text-texto-suave">Son los pasos del tracking que ve el comprador en «Seguimiento de exportación». El primero es la preparación en Lima y el último, fijo, «Entregado al comprador». Los cambios valen para los consolidados nuevos.</p>
      <Pestanas activa={via} alCambiar={setVia} opciones={vias.map((v) => ({ clave: v.via, etiqueta: v.via }))} />
      {t.lista.error ? <p className="text-sm text-peligro">{t.lista.error}</p> : (
        <ol className="divide-y divide-borde">
          {tramos.map((x, i) => (
            <li key={x.id} className={`flex items-center justify-between gap-2 py-1.5 text-sm ${x.activo ? '' : 'text-texto-suave'}`}>
              <span>{i + 1}. {x.nombre}</span>
              <span className="flex shrink-0 items-center gap-1">
                <Boton tamano="sm" variante="fantasma" icono={ArrowUp} aria-label={`Subir ${x.nombre}`} disabled={i === 0} onClick={() => t.cambiar(x.id, { mover: 'arriba' })} />
                <Boton tamano="sm" variante="fantasma" icono={ArrowDown} aria-label={`Bajar ${x.nombre}`} disabled={i === tramos.length - 1} onClick={() => t.cambiar(x.id, { mover: 'abajo' })} />
                <Interruptor activo={x.activo} etiqueta={`${x.nombre} activo`} alCambiar={(v) => t.cambiar(x.id, { activo: v })} />
              </span>
            </li>
          ))}
          {t.lista.datos && <li className="py-1.5 text-sm text-texto-suave">{tramos.length + 1}. {t.lista.datos.final} (fijo)</li>}
        </ol>
      )}
      <form onSubmit={agregar} className="mt-3 flex items-start gap-2 border-t border-borde pt-3">
        <Campo className="flex-1" aria-label={`Nuevo tramo de la vía ${via}`} placeholder={`Nuevo tramo (${via})`} maxLength={120} value={nombre}
          onChange={(e) => setNombre(e.target.value)} error={errores.nombre} />
        <Boton type="submit" icono={Plus} cargando={guardando} disabled={!nombre.trim()}>Agregar</Boton>
      </form>
    </Tarjeta>
  )
}
