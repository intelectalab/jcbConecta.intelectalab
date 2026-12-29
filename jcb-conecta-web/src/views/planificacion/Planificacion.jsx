import { AlertTriangle, CalendarClock, ClipboardList, Gauge } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from '@/navegacion'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import Paginacion from '../../components/common/Paginacion'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { InsigniaRiesgo } from '../../components/ordenes/Avance'
import { useMenu } from '../../context/MenuContext'
import { usePlanificacion } from '../../hooks/useOrdenes'
import { COLOR_NIVEL, fecha, mes } from '../../utils/formato'

const DIA = 86400000
const dia = (s) => Date.parse(`${s}T00:00:00Z`)
const hoyUtc = () => dia(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' }))

/* Filtros y tarjetas dinámicas sobre el cronograma (los aplica y los cuenta la API sobre todas las órdenes activas). */
const RIESGOS = [['en_plazo', 'En plazo'], ['riesgo', 'En riesgo'], ['atrasada', 'Atrasada'], ['anticipo', 'Pendiente de anticipo'],
  ['reclamo', 'Reclamo en curso']].map(([value, label]) => ({ value, label }))
const LISTA = {
  filtros: [
    { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes' },
    { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores' },
    { clave: 'etapa', etiqueta: 'Etapa', todos: 'Todas las etapas' },
    { clave: 'riesgo', etiqueta: 'Riesgo', todos: 'Todos los riesgos', opciones: RIESGOS },
    { clave: 'mes', etiqueta: 'Mes de entrega', todos: 'Todos los meses', rotulo: mes },
  ],
  tarjetas: ['activas', 'atrasadas', 'en_riesgo', 'entregan'],
}

/** Planificación (JCB: todas las órdenes activas; fabricante: las suyas y su capacidad). */
export default function Planificacion() {
  const r = usePlanificacion(LISTA)
  const d = r.datos
  const esFabricante = d?.parte === 'fabricante'
  // El fabricante solo ve lo suyo: sin desplegables de empresa. Las etapas van en el orden del proceso.
  const f = {
    ...r.f,
    filtros: r.f.filtros.filter((x) => !esFabricante || !['fabricante', 'comprador'].includes(x.clave)).map((x) => (x.clave === 'etapa'
      ? { ...x, opciones: (d?.etapas ?? []).filter((e) => x.opciones.some((op) => op.value === e)).map((e) => ({ value: e, label: e })) } : x)),
  }
  const tarjeta = (clave) => ({ valor: d ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const fabricante = f.filtros.find((x) => x.clave === 'fabricante')?.valor

  return (
    <div>
      <EncabezadoPagina titulo={esFabricante ? 'Planificación y capacidad' : 'Planificación'} descripcion="Qué se produce, para cuándo y qué se entrega pronto."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : !d ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Órdenes activas" icono={ClipboardList} detalle="Aún no entregadas" {...tarjeta('activas')} />
            <TarjetaIndicador etiqueta="Atrasadas" icono={AlertTriangle} detalle="Fuera del plan del siguiente hito" {...tarjeta('atrasadas')} />
            <TarjetaIndicador etiqueta="En riesgo" icono={Gauge} detalle="Con días de atraso, aún en margen" {...tarjeta('en_riesgo')} />
            <TarjetaIndicador etiqueta="Entregan en 7 días" icono={CalendarClock} detalle="Entrega prometida esta semana" {...tarjeta('entregan')} />
          </div>
          <div className="-mb-3">
            <BarraFiltros f={f} placeholder="Buscar orden, producto o empresa" />
          </div>
          <Tarjeta titulo="Cronograma de órdenes activas">
            <Gantt ordenes={d.cronograma} etapas={d.etapas} esFabricante={esFabricante} vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'No hay órdenes activas.'} />
            <Paginacion paginacion={r.paginacion} alCambiar={r.irAPagina} />
          </Tarjeta>
          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Capacidad mensual">
              <Capacidad filas={fabricante ? d.capacidad.filter((c) => c.fabricante === fabricante) : d.capacidad} />
            </Tarjeta>
            <Tarjeta titulo="Calendario de entregas">
              <Entregas entregas={d.entregas} />
            </Tarjeta>
          </div>
        </div>
      )}
    </div>
  )
}

function Gantt({ ordenes, etapas, esFabricante, vacio }) {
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
  if (!ordenes.length || !rango) return <EstadoVacio mensaje={vacio} />
  const pos = (s) => `${((dia(s) - rango.inicio) / rango.total) * 100}%`
  const hoy = `${((hoyUtc() - rango.inicio) / rango.total) * 100}%`

  return (
    <div className="flex flex-col gap-1">
      <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-texto-suave">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-exito" />Hito cumplido</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full border-2 border-primario bg-superficie" />Hito planificado</span>
        <span className="flex items-center gap-1"><span className="h-3 w-px bg-peligro" />Hoy</span>
      </div>
      <div className="grid gap-3 text-xs text-texto-suave sm:grid-cols-[minmax(9rem,14rem)_1fr]" aria-hidden>
        <span className="max-sm:hidden" />
        <div className="relative h-4">
          <span className="absolute left-0">{fecha(new Date(rango.inicio).toISOString().slice(0, 10))}</span>          <span className="absolute right-0">{fecha(new Date(rango.inicio + rango.total).toISOString().slice(0, 10))}</span>
        </div>
      </div>
      {ordenes.map((o) => {
        const primero = o.hitos[0].plan
        const ultimo = o.hitos[o.hitos.length - 1].plan
        return (
          <div key={o.id} className="grid items-center gap-x-3 gap-y-1 border-t sm:grid-cols-[minmax(9rem,14rem)_1fr] border-borde py-2 text-sm">
            <button type="button" className="text-left disabled:cursor-default" disabled={!rutaOrdenes} onClick={() => navegar(`${rutaOrdenes}/${o.id}`)}>
              <b className="text-primario">{o.codigo}</b> <InsigniaRiesgo riesgo={o.riesgo} />
              <div className="break-words text-xs text-texto-suave">{o.producto} · {o.cantidad.toLocaleString('es-PE')} u.{esFabricante ? '' : ` · ${o.fabricante}`}</div>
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
