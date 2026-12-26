import { ArrowDown, ArrowUp, Plus } from 'lucide-react'
import { useState } from 'react'
import { usePuntosControl } from '../../hooks/useLogistica'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Interruptor from '../common/Interruptor'
import Tarjeta from '../common/Tarjeta'

/**
 * Puntos de control de la inspección (F2-3, P-53): lo que se revisa en cada recepción.
 * No se borran: se desactivan. Las inspecciones ya registradas guardan el nombre que tenía cada punto.
 */
export default function TarjetaPuntosControl() {
  const p = usePuntosControl()
  const [nuevo, setNuevo] = useState({ nombre: '', descripcion: '' })
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const puntos = p.lista.datos ?? []

  const agregar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    const r = await p.agregar(nuevo)
    setGuardando(false)
    setErrores(r.errores)
    if (r.ok) setNuevo({ nombre: '', descripcion: '' })
  }

  return (
    <Tarjeta titulo="Puntos de control de la inspección">
      <p className="mb-3 text-xs text-texto-suave">Se revisan al registrar cada recepción. Si uno no es conforme, la recepción queda «Con observaciones» y se abre un reclamo.</p>
      {p.lista.error ? <p className="text-sm text-peligro">{p.lista.error}</p> : (
        <ul className="divide-y divide-borde">
          {puntos.map((x, i) => (
            <li key={x.id} className={`flex items-center justify-between gap-2 py-1.5 text-sm ${x.activo ? '' : 'text-texto-suave'}`}>
              <span><b>{x.nombre}</b>{x.descripcion && <span className="block text-xs text-texto-suave">{x.descripcion}</span>}</span>
              <span className="flex shrink-0 items-center gap-1">
                <Boton tamano="sm" variante="fantasma" icono={ArrowUp} aria-label={`Subir ${x.nombre}`} disabled={i === 0} onClick={() => p.cambiar(x.id, { mover: 'arriba' })} />
                <Boton tamano="sm" variante="fantasma" icono={ArrowDown} aria-label={`Bajar ${x.nombre}`} disabled={i === puntos.length - 1} onClick={() => p.cambiar(x.id, { mover: 'abajo' })} />
                <Interruptor activo={x.activo} etiqueta={`${x.nombre} activo`} alCambiar={(v) => p.cambiar(x.id, { activo: v })} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={agregar} className="mt-3 grid gap-2 border-t border-borde pt-3 sm:grid-cols-[10rem_1fr_auto] sm:items-start">
        <Campo aria-label="Nombre del punto de control" placeholder="Nombre" maxLength={80} value={nuevo.nombre}
          onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} error={errores.nombre} />
        <Campo aria-label="Qué se revisa" placeholder="Qué se revisa (opcional)" maxLength={200} value={nuevo.descripcion}
          onChange={(e) => setNuevo({ ...nuevo, descripcion: e.target.value })} error={errores.descripcion} />
        <Boton type="submit" icono={Plus} cargando={guardando} disabled={!nuevo.nombre.trim()}>Agregar</Boton>
      </form>
    </Tarjeta>
  )
}
