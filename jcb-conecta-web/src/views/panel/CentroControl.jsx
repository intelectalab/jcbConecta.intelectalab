import { AlertTriangle, BarChart3, Crown, FileText, Wallet } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from '@/navegacion'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EstadoVacio from '../../components/common/EstadoVacio'
import GraficoBarras from '../../components/common/GraficoBarras'
import MensajeError from '../../components/common/MensajeError'
import Paginacion from '../../components/common/Paginacion'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import IndicadoresFase2 from '../../components/panel/IndicadoresFase2'
import BienvenidaRol from '../../components/vida/BienvenidaRol'
import { NombreEmpresa } from '../../components/vida/Enlaces'
import { useAuth } from '../../context/AuthContext'
import { useMenu } from '../../context/MenuContext'
import { useCentroControl } from '../../hooks/usePaneles'
import { COLOR_NIVEL, fechaHora, monto, serieMensual } from '../../utils/formato'

const SEVERIDAD = { alta: 'bg-peligro', media: 'bg-aviso', baja: 'bg-info' }
const NOMBRE_SEVERIDAD = { alta: 'Crítica', media: 'Media', baja: 'Baja' }
const TARJETAS = ['criticas']
const POR_PAGINA = 8
/** Pantalla y tarjeta que muestran cada etapa del embudo (V8). */
const ETAPA = {
  Solicitudes: ['/cotizaciones'], Cotizadas: ['/cotizaciones'], Aceptadas: ['/cotizaciones', 'aceptadas'], 'Con anticipo confirmado': ['/advance-control'],
  'En producción o más': ['/ordenes'], Entregadas: ['/ordenes', 'entregadas'],
}

function FilaEmbudo({ etapa, puedeIr, children }) {
  const [ruta, tarjeta] = ETAPA[etapa] ?? []
  const clase = 'grid grid-cols-[11rem_1fr_3rem] items-center gap-2 rounded-control px-1 text-sm'
  return ruta && puedeIr(ruta)
    ? <Link to={ruta} state={tarjeta ? { tarjeta } : undefined} title="Ver el detalle" className={`${clase} hover:bg-superficie-alt`}>{children}</Link>
    : <div className={clase}>{children}</div>
}

/** Centro de control (JCB): lo que requiere atención, el estado del negocio y la red de fabricantes. */
export default function CentroControl() {
  const navegar = useNavigate()
  const items = useMenu().secciones.flatMap((s) => s.items)
  const rutas = new Set(items.map((i) => i.ruta))
  const puedeIr = (ruta) => rutas.has('/' + ruta.split(/[/?]/)[1])
  // Área de cada alerta: la pantalla a la que lleva (Órdenes, ADVANCE CONTROL, Reclamos y casos...).
  const config = useMemo(() => ({
    porPagina: POR_PAGINA, tarjetas: TARJETAS,
    filtros: [
      { clave: 'severidad', etiqueta: 'Severidad', todos: 'Todas las severidades', opciones: Object.entries(NOMBRE_SEVERIDAD).map(([value, label]) => ({ value, label })) },
      { clave: 'area', etiqueta: 'Área', todos: 'Todas las áreas', rotulo: (ruta) => items.find((i) => i.ruta === ruta)?.titulo ?? 'Otras' },
    ],
  }), [items])
  const r = useCentroControl(config)
  const { datos: d, f } = r
  const { usuario } = useAuth()
  // Lo pendiente, por la pantalla que lo resuelve; la API ya lo entrega con lo crítico primero.
  const tareas = (d?.por_area ?? []).flatMap((a) => {
    const item = items.find((i) => i.ruta === a.ruta)
    return item ? [{ n: a.cantidad, ruta: a.ruta, uno: `por atender en ${item.titulo}`, varios: `por atender en ${item.titulo}`, icono: AlertTriangle }] : []
  }).slice(0, 4)

  return (
    <div>
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : !d ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <BienvenidaRol rol="jcb" nombre={usuario.nombre?.split(' ')[0]} detalle="Lo que requiere atención hoy, el estado del negocio y el rendimiento de la red."
            tareas={tareas} libre={{ icono: BarChart3, titulo: 'Todo está atendido', texto: 'Buen momento para revisar los reportes.', ruta: puedeIr('/reportes') ? '/reportes' : '/ordenes' }} />
          <div className="flex justify-end"><BotonActualizar alActualizar={r.recargar} cargando={r.cargando} /></div>
          <div className="-mt-2 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <TarjetaIndicador etiqueta="Valor transado" icono={Wallet} valor={monto(d.indicadores.valor_transado)} detalle={`${d.indicadores.ordenes} órdenes`} a="/ordenes" />
            <TarjetaIndicador etiqueta="Ingreso JCB (comisión + margen)" icono={Crown} valor={monto(d.indicadores.ingreso_jcb)} detalle={`${d.indicadores.ingreso_pct} % del valor`} a="/reportes" />
            <TarjetaIndicador etiqueta="Pipeline de cotizaciones" icono={FileText} valor={monto(d.indicadores.pipeline)} detalle={`${d.indicadores.por_aceptar} por aceptar`} a="/cotizaciones" tarjeta="por_aceptar" />
            <TarjetaIndicador etiqueta="Alertas críticas" icono={AlertTriangle} valor={f.conteos.criticas} detalle={`${f.total} alertas abiertas en total`}
              activa={f.tarjeta === 'criticas'} alSeleccionar={() => f.elegirTarjeta('criticas')} />
          </div>
          {d.fase2 && <IndicadoresFase2 f={d.fase2} />}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Requiere atención">
              {f.total > 0 && <BarraFiltros f={f} placeholder="Buscar alerta" />}
              {!f.total ? <EstadoVacio mensaje="Todo al día." /> : !d.alertas.length ? <EstadoVacio mensaje="Ninguna alerta coincide con los filtros." /> : (
                <ul className="flex flex-col divide-y divide-borde">
                  {d.alertas.map((a, i) => (
                    <li key={i} className="flex items-center gap-3 py-2 text-sm">
                      <span className={`size-2.5 shrink-0 rounded-full ${SEVERIDAD[a.severidad]}`} aria-label={`Severidad ${a.severidad}`} />
                      <div className="min-w-0 flex-1"><div className="font-medium">{a.titulo}</div><div className="truncate text-xs text-texto-suave">{a.detalle}</div></div>
                      {puedeIr(a.ruta) && <Boton tamano="sm" variante="secundario" onClick={() => navegar(a.ruta)}>{a.accion}</Boton>}
                    </li>
                  ))}
                </ul>
              )}
              <Paginacion paginacion={r.paginacion} alCambiar={r.irAPagina} />
            </Tarjeta>
            <Tarjeta titulo="Embudo comercial" acciones={<span className="text-xs text-texto-suave">conversión global {d.embudo[0].cantidad ? Math.round(d.embudo[5].cantidad / d.embudo[0].cantidad * 100) : 0} %</span>}>
              <ul className="flex flex-col gap-2">
                {d.embudo.map((e) => (
                  <li key={e.etapa}><FilaEmbudo etapa={e.etapa} puedeIr={puedeIr}>
                    <span className="truncate">{e.etapa}</span>
                    <div className="h-5 rounded-control bg-superficie-alt">
                      <div className="crece flex h-full items-center rounded-control bg-primario px-1.5 text-xs text-primario-texto"
                        style={{ width: `${Math.max(8, d.embudo[0].cantidad ? (e.cantidad / d.embudo[0].cantidad) * 100 : 0)}%` }}>{e.cantidad}</div>
                    </div>
                    <span className="text-right text-xs text-texto-suave">{e.pct_anterior != null ? `${e.pct_anterior} %` : ''}</span>
                  </FilaEmbudo></li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-texto-suave">Porcentaje a la derecha: paso respecto a la etapa anterior.</p>
            </Tarjeta>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Valor transado por mes (US$)">
              <GraficoBarras datos={serieMensual(d.valor_por_mes)} formato={monto} />
            </Tarjeta>
            <Tarjeta titulo="Red de fabricantes" acciones={puedeIr('/planificacion') && <Boton tamano="sm" variante="fantasma" onClick={() => navegar('/planificacion')}>Ver planificación</Boton>}>
              {!d.red.length ? <EstadoVacio mensaje="Aún no hay fabricantes aprobados." /> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-texto-suave"><tr><th className="py-1 font-medium">Fabricante</th><th className="py-1 font-medium">Carga / capacidad</th><th className="py-1 text-right font-medium">Resp. (h)</th><th className="py-1 text-right font-medium">Cumpl.</th></tr></thead>
                    <tbody>
                      {d.red.map((f) => (
                        <tr key={f.fabricante} className="border-t border-borde">
                          <td className="py-2 font-medium"><NombreEmpresa tipo="fabricante" id={f.fabricante_id}>{f.fabricante}</NombreEmpresa></td>
                          <td className="w-2/5 py-2">
                            <div className="h-1.5 rounded-full bg-superficie-alt"><div className={`h-full rounded-full ${COLOR_NIVEL[f.nivel] ?? 'bg-primario'}`} style={{ width: `${Math.min(100, f.uso ?? 0)}%` }} /></div>
                            <div className="text-xs text-texto-suave">{f.carga.toLocaleString('es-PE')} / {f.capacidad ? f.capacidad.toLocaleString('es-PE') : '—'} u./mes</div>
                          </td>
                          <td className="py-2 text-right">{f.respuesta_horas ?? '—'}</td>
                          <td className="py-2 text-right">{f.cumplimiento != null ? `${f.cumplimiento} %` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-2 text-xs text-texto-suave">Resp.: horas promedio para responder cotizaciones. Cumpl.: hitos registrados en o antes de su fecha plan.</p>
                </div>
              )}
            </Tarjeta>
          </div>

          <Tarjeta titulo="Actividad reciente" acciones={puedeIr('/bitacora') && <Boton tamano="sm" variante="fantasma" onClick={() => navegar('/bitacora')}>Ver bitácora</Boton>}>
            <ul className="flex flex-col divide-y divide-borde">
              {d.actividad.map((b, i) => <li key={i} className="py-2 text-sm"><div>{b.accion}</div><div className="text-xs text-texto-suave">{fechaHora(b.fecha)} · {b.usuario} · {b.modulo}</div></li>)}
            </ul>
          </Tarjeta>
        </div>
      )}
    </div>
  )
}
