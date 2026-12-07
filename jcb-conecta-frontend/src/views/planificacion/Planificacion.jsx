import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import Selector from '../../components/common/Selector'
import Tarjeta from '../../components/common/Tarjeta'
import { InsigniaRiesgo } from '../../components/ordenes/Avance'
import { useMenu } from '../../context/MenuContext'
import { usePlanificacion } from '../../hooks/useOrdenes'
import { COLOR_NIVEL, fecha } from '../../utils/formato'

const DIA = 86400000
const dia = (s) => Date.parse(`${s}T00:00:00Z`)
const hoyUtc = () => dia(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' }))

/** Planificación (JCB: todas las órdenes activas; fabricante: las suyas y su capacidad). */
export default function Planificacion() {
  const r = usePlanificacion()
  const [fabricante, setFabricante] = useState(null)
  const d = r.datos
  const esFabricante = d?.parte === 'fabricante'
  const filtrar = (l) => (fabricante ? l.filter((x) => x.fabricante === fabricante) : l)
  const cronograma = d ? filtrar(d.cronograma) : []
  const ids = new Set(cronograma.map((o) => o.id))

  return (
    <div>
      <EncabezadoPagina titulo={esFabricante ? 'Planificación y capacidad' : 'Planificación'} descripcion="Cronograma de las órdenes activas por hito, capacidad del mes y próximas entregas."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : !d ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          {!esFabricante && d.capacidad.length > 1 && (
            <Campo etiqueta="Fabricante" className="max-w-xs">
              <Selector opciones={d.capacidad.map((c) => ({ value: c.fabricante, label: c.fabricante }))} valor={fabricante} alCambiar={setFabricante} isClearable placeholder="Todos" />
            </Campo>
          )}
          <Tarjeta titulo="Cronograma de órdenes activas">
            <Gantt ordenes={cronograma} etapas={d.etapas} esFabricante={esFabricante} />
          </Tarjeta>
          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Capacidad mensual">
              <Capacidad filas={filtrar(d.capacidad)} />
            </Tarjeta>
            <Tarjeta titulo="Calendario de entregas">
              <Entregas entregas={d.entregas.filter((e) => ids.has(e.id))} />
            </Tarjeta>
          </div>
        </div>
      )}
    </div>
  )
}

function Gantt({ ordenes, etapas, esFabricante }) {
  const navegar = useNavigate()
  const menu = useMenu()
  const rutaOrdenes = menu.secciones.flatMap((s) => s.items).find((i) => i.clave === 'ordenes' || i.clave === 'mis_ordenes')?.ruta
  const rango = useMemo(() => {
    const fechas = ordenes.flatMap((o) => o.hitos.flatMap((h) => [h.plan, h.real].filter(Boolean))).map(dia)
    if (!fechas.length) return null
    const inicio = Math.min(...fechas, hoyUtc()) - 2 * DIA
    const fin = Math.max(...fechas, hoyUtc()) + 2 * DIA
    return { inicio, total: fin - inicio }
  }, [ordenes])
  if (!ordenes.length || !rango) return <EstadoVacio mensaje="No hay órdenes activas." />
  const pos = (s) => `${((dia(s) - rango.inicio) / rango.total) * 100}%`
  const hoy = `${((hoyUtc() - rango.inicio) / rango.total) * 100}%`

  return (
    <div className="flex flex-col gap-1">
      <div className="mb-1 flex items-center gap-4 text-xs text-texto-suave">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-exito" />Hito cumplido</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full border-2 border-primario bg-superficie" />Hito planificado</span>
        <span className="flex items-center gap-1"><span className="h-3 w-px bg-peligro" />Hoy</span>
      </div>
      <div className="grid grid-cols-[minmax(9rem,14rem)_1fr] gap-3 text-xs text-texto-suave" aria-hidden>
        <span />
        <div className="relative h-4">
          <span className="absolute left-0">{fecha(new Date(rango.inicio).toISOString().slice(0, 10))}</span>          <span className="absolute right-0">{fecha(new Date(rango.inicio + rango.total).toISOString().slice(0, 10))}</span>
        </div>
      </div>
      {ordenes.map((o) => {
        const primero = o.hitos[0].plan
        const ultimo = o.hitos[o.hitos.length - 1].plan
        return (
          <div key={o.id} className="grid grid-cols-[minmax(9rem,14rem)_1fr] items-center gap-3 border-t border-borde py-2 text-sm">
            <button type="button" className="text-left disabled:cursor-default" disabled={!rutaOrdenes} onClick={() => navegar(`${rutaOrdenes}/${o.id}`)}>
              <b className="text-primario">{o.codigo}</b> <InsigniaRiesgo riesgo={o.riesgo} />
              <div className="truncate text-xs text-texto-suave">{o.producto} · {o.cantidad.toLocaleString('es-PE')} u.{esFabricante ? '' : ` · ${o.fabricante}`}</div>
            </button>
            <div className="relative h-7" aria-label={`Cronograma de ${o.codigo}`}>
              <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-superficie-alt" style={{ left: pos(primero), width: `calc(${pos(ultimo)} - ${pos(primero)})` }} />
              {o.hitos.map((h) => (
                <span key={h.numero} title={`${etapas[h.numero]}: plan ${fecha(h.plan)}${h.real ? ` · real ${fecha(h.real)}` : ''}`}
                  className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ${h.real ? 'bg-exito' : 'border-2 border-primario bg-superficie'}`}
                  style={{ left: pos(h.real ?? h.plan) }} />
              ))}
              <span className="absolute inset-y-0 w-px bg-peligro" style={{ left: hoy }} aria-hidden />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Uso = unidades en producción / capacidad del plan. El nivel (alto, medio) lo calcula la API con los umbrales de Configuración. */
function Capacidad({ filas }) {
  if (!filas.length) return <EstadoVacio mensaje="No hay fabricantes con órdenes activas." />
  return (
    <ul className="flex flex-col gap-3">
      {filas.map((c) => {
        const color = COLOR_NIVEL[c.nivel] ?? 'bg-exito'
        return (
          <li key={c.fabricante} className="text-sm">
            <div className="flex justify-between gap-2"><b>{c.fabricante}</b><span>{c.uso != null ? `${c.uso} %` : 'Sin capacidad definida'}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-superficie-alt"><div className={`h-full ${color}`} style={{ width: `${Math.min(100, c.uso ?? 0)}%` }} /></div>
            <div className="mt-1 text-xs text-texto-suave">{c.en_produccion.toLocaleString('es-PE')} u. en producción{c.capacidad ? ` de ${c.capacidad.toLocaleString('es-PE')} u./mes` : ''} · plan {c.plan}</div>
          </li>
        )
      })}
    </ul>
  )
}

function Entregas({ entregas }) {
  if (!entregas.length) return <EstadoVacio mensaje="No hay entregas programadas." />
  const grupos = entregas.reduce((g, e) => { (g[e.fecha] ??= []).push(e); return g }, {})
  return (
    <ul className="flex flex-col divide-y divide-borde">
      {Object.entries(grupos).map(([f, lista]) => (
        <li key={f} className="flex gap-3 py-2 text-sm">
          <span className="w-28 shrink-0 font-semibold">{fecha(f)}</span>
          <div className="flex flex-col gap-1">
            {lista.map((e) => <span key={e.id}><b>{e.codigo}</b> · {e.producto} <span className="text-xs text-texto-suave">({e.etapa})</span> <InsigniaRiesgo riesgo={e.riesgo} /></span>)}
          </div>
        </li>
      ))}
    </ul>
  )
}
