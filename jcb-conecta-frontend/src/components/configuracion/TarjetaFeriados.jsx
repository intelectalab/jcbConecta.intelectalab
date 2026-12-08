import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useFeriados } from '../../hooks/useCasos'
import { fecha } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Tarjeta from '../common/Tarjeta'

/** Feriados (P-60): no cuentan como días hábiles en los plazos de reclamos, devoluciones y cancelaciones. */
export default function TarjetaFeriados() {
  const f = useFeriados()
  const [nuevo, setNuevo] = useState({ fecha: '', descripcion: '' })
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)

  const agregar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    const r = await f.agregar(nuevo)
    setGuardando(false)
    setErrores(r.errores)
    if (r.ok) setNuevo({ fecha: '', descripcion: '' })
  }

  return (
    <Tarjeta titulo="Feriados"
      acciones={<div className="flex items-center gap-1">
        <Boton tamano="sm" variante="fantasma" icono={ChevronLeft} aria-label="Año anterior" onClick={() => f.cambiarAnio(f.anio - 1)} />
        <b className="text-sm">{f.anio}</b>
        <Boton tamano="sm" variante="fantasma" icono={ChevronRight} aria-label="Año siguiente" onClick={() => f.cambiarAnio(f.anio + 1)} />
      </div>}>
      <p className="mb-3 text-xs text-texto-suave">Los plazos se cuentan de lunes a viernes, sin estos feriados. Revisa cada año los feriados que fije el Gobierno.</p>
      {f.lista.error ? <p className="text-sm text-peligro">{f.lista.error}</p> : (
        <ul className="max-h-64 divide-y divide-borde overflow-y-auto">
          {(f.lista.datos?.feriados ?? []).map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
              <span><b>{fecha(x.fecha)}</b> · {x.descripcion}</span>
              <Boton tamano="sm" variante="fantasma" icono={Trash2} aria-label={`Quitar ${x.descripcion}`} onClick={() => f.quitar(x.id)} />
            </li>
          ))}
          {f.lista.datos && !f.lista.datos.feriados.length && <li className="py-2 text-sm text-texto-suave">Sin feriados registrados en {f.anio}.</li>}
        </ul>
      )}
      <form onSubmit={agregar} className="mt-3 grid gap-2 border-t border-borde pt-3 sm:grid-cols-[9rem_1fr_auto] sm:items-start">
        <Campo type="date" aria-label="Fecha del feriado" value={nuevo.fecha} onChange={(e) => setNuevo({ ...nuevo, fecha: e.target.value })} error={errores.fecha} />
        <Campo aria-label="Descripción del feriado" placeholder="Descripción" maxLength={120} value={nuevo.descripcion}
          onChange={(e) => setNuevo({ ...nuevo, descripcion: e.target.value })} error={errores.descripcion} />
        <Boton type="submit" icono={Plus} cargando={guardando} disabled={!nuevo.fecha || !nuevo.descripcion.trim()}>Agregar</Boton>
      </form>
    </Tarjeta>
  )
}
