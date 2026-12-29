import { AlarmClock, Ban, CheckCircle2, MessageSquareWarning, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from '@/navegacion'
import DetalleCaso from '../../components/casos/DetalleCaso'
import ModalNuevoCaso from '../../components/casos/ModalNuevoCaso'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import { Esqueleto } from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { useAuth } from '../../context/AuthContext'
import { useCasos } from '../../hooks/useCasos'
import { CASO, CASO_TIPO, PRIORIDADES, TONO_PRIORIDAD } from '../../utils/estados'
import { fecha } from '../../utils/formato'
import { NombreEmpresa, NombreOrden } from '../../components/vida/Enlaces'
import TarjetaVisual, { GRILLA_ANCHA } from '../../components/vida/TarjetaVisual'

/* Filtros y tarjetas dinámicas: la API envía los casos visibles (los últimos 300) y se filtran en el navegador. */
const opciones = (o) => Object.values(o).map((v) => ({ value: v, label: v }))
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (c) => c.estado, opciones: opciones(CASO) },
  { clave: 'tipo', etiqueta: 'Tipo', todos: 'Todos los tipos', valor: (c) => c.tipo, opciones: opciones(CASO_TIPO) },
  { clave: 'prioridad', etiqueta: 'Prioridad', todos: 'Todas las prioridades', valor: (c) => c.prioridad, opciones: PRIORIDADES.map((v) => ({ value: v, label: v })) },
  { clave: 'area', etiqueta: 'Área', todos: 'Todas las áreas', valor: (c) => c.area },
  { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (c) => c.comprador },
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (c) => c.fabricante },
]
const DESCRIPCION = { comprador: 'Si algo no llegó bien, JCB lo resuelve contigo.', fabricante: 'Responder pronto protege tu calificación.', jcb: 'Cada caso tiene un turno, un área responsable y un plazo en días hábiles.' }
const enCurso = (c) => c.estado === CASO.ABIERTO || c.estado === CASO.EN_ANALISIS
const TARJETAS = [
  { clave: 'en_curso', prueba: enCurso },
  { clave: 'te_toca', prueba: (c) => c.te_toca },
  { clave: 'vencidos', prueba: (c) => c.vencido },
  { clave: 'resueltos', prueba: (c) => c.estado === CASO.RESUELTO },
  { clave: 'rechazados', prueba: (c) => c.estado === CASO.RECHAZADO },
]
const TEXTO = (c) => [c.codigo, c.tipo, c.asunto, c.orden.codigo, c.producto, c.comprador, c.fabricante, c.area]

export function Detalle() {
  const { id } = useParams()
  const navegar = useNavigate()
  return <DetalleCaso key={id} id={Number(id)} alVolver={() => navegar('..')} />
}

/** Reclamos y casos (JCB) y Reclamos y devoluciones (comprador y fabricante): la API filtra por empresa. */
export default function Casos() {
  const navegar = useNavigate()
  const { usuario } = useAuth()
  const [nuevo, setNuevo] = useState(false)
  const tipoEmpresa = usuario?.empresa?.tipo ?? null
  const esEmpresa = Boolean(usuario?.empresa)
  // Las empresas no filtran por su propia razón social ni por área (el área es interna de JCB).
  const config = useMemo(() => ({
    filtros: FILTROS.filter((x) => (esEmpresa ? x.clave !== 'area' && x.clave !== tipoEmpresa : true)),
    tarjetas: TARJETAS, texto: TEXTO, tarjetaInicial: 'en_curso',
  }), [esEmpresa, tipoEmpresa])
  const c = useCasos(config)
  const f = c.f
  const tarjeta = (clave) => ({ valor: c.lista.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  return (
    <div>
      <EncabezadoPagina titulo={esEmpresa ? 'Reclamos y devoluciones' : 'Reclamos y casos'}
        descripcion={DESCRIPCION[tipoEmpresa ?? 'jcb']}
        acciones={<><BotonActualizar alActualizar={c.lista.recargar} cargando={c.lista.cargando} />{c.lista.datos?.puede_abrir && <Boton icono={TriangleAlert} onClick={() => setNuevo(true)}>{esEmpresa ? 'Tengo un problema' : 'Nuevo caso'}</Boton>}</>} />
      {c.lista.error ? <MensajeError mensaje={c.lista.error} alReintentar={c.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="En curso" icono={MessageSquareWarning} detalle="Abiertos o en análisis" {...tarjeta('en_curso')} />
            {tipoEmpresa === 'comprador' ? <TarjetaIndicador etiqueta="Plazo vencido" icono={AlarmClock} detalle="En curso y fuera de plazo" {...tarjeta('vencidos')} />
              : <TarjetaIndicador etiqueta="Te toca" icono={AlarmClock} detalle={c.lista.datos ? `${f.conteos.vencidos} con el plazo vencido` : 'Esperan tu respuesta'} {...tarjeta('te_toca')} />}
            <TarjetaIndicador etiqueta="Resueltos" icono={CheckCircle2} detalle="Con respuesta de JCB" {...tarjeta('resueltos')} />
            <TarjetaIndicador etiqueta="Rechazados" icono={Ban} detalle="Cerrados sin proceder" {...tarjeta('rechazados')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar caso, orden o empresa" />
          {!c.lista.datos ? <Esqueleto /> : !f.filtrados.length
            ? <EstadoVacio mensaje={f.tarjeta === 'en_curso' && f.activos === 1 ? 'No hay casos en curso. Pulsa «En curso» para ver todos los casos.' : f.activos ? 'Ningún caso coincide con los filtros.' : 'No hay casos.'} /> : (
              <ul className={GRILLA_ANCHA}>
                {f.filtrados.map((x, i) => <li key={x.id} className="entra min-w-0" style={{ '--i': i }}><TarjetaCaso x={x} tipoEmpresa={tipoEmpresa} alAbrir={() => navegar(String(x.id))} /></li>)}
              </ul>
            )}
        </>
      )}
      <ModalNuevoCaso abierto={nuevo} alCerrar={() => setNuevo(false)} alCreado={(id) => navegar(String(id))} />
    </div>
  )
}

/** Un caso: qué pasó, de quién es el turno y cuánto queda para responder. */
function TarjetaCaso({ x, tipoEmpresa, alAbrir }) {
  const abierto = enCurso(x)
  const conAsunto = Boolean(x.asunto) && x.asunto !== x.tipo
  const plazo = x.vencido ? `Plazo vencido el ${fecha(x.plazo)}` : x.dias_habiles === 0 ? 'Vence hoy' : `${x.dias_habiles === 1 ? 'Queda 1 día hábil' : `Quedan ${x.dias_habiles} días hábiles`} para responder`
  const frase = !abierto ? x.solucion ?? 'JCB ya respondió este caso.' : x.te_toca ? 'Te toca responder.' : x.espera === 'fabricante' ? 'Le toca responder al fabricante.' : 'JCB lo está revisando.'
  return (
    <TarjetaVisual portada={{ imagen: x.imagen, nombre: x.producto }} alAbrir={alAbrir} abrir="Abrir caso" insignias={<Insignia>{x.estado}</Insignia>} aviso={x.te_toca ? 'Te toca' : null} destacada={x.te_toca} titulo={conAsunto ? x.asunto : x.producto}
      sub={<>{x.tipo}{conAsunto && ` · ${x.producto}`}{x.cantidad_afectada > 0 && ` · ${x.cantidad_afectada.toLocaleString('es-PE')} de ${x.cantidad.toLocaleString('es-PE')} unidades`}</>} frase={frase}
      acciones={<Boton className="w-full" variante={x.te_toca ? 'primario' : 'secundario'} onClick={alAbrir}>{x.te_toca ? 'Responder' : 'Ver el caso'}</Boton>}>
      {abierto && <p className={`flex items-center gap-2 font-medium ${x.vencido || x.dias_habiles <= 1 ? 'text-peligro' : ''}`}><AlarmClock className="size-4 shrink-0" aria-hidden />{plazo}</p>}
      <div className="flex flex-col gap-0.5 border-t border-borde pt-2 text-xs text-texto-suave">
        {tipoEmpresa !== 'comprador' && <span>Compra: <NombreEmpresa tipo="comprador" id={x.comprador_id}>{x.comprador}</NombreEmpresa></span>}
        {tipoEmpresa !== 'fabricante' && <span>Fabrica: <NombreEmpresa tipo="fabricante" id={x.fabricante_id}>{x.fabricante}</NombreEmpresa></span>}
        <span>{x.codigo} · <NombreOrden id={x.orden.id}>{x.orden.codigo}</NombreOrden>{x.orden.cancelada && ' (cancelada)'}{!tipoEmpresa && x.area && ` · ${x.area}`}</span>
        {x.prioridad === 'Alta' && <span><Insignia tono={TONO_PRIORIDAD.Alta}>Prioridad alta</Insignia></span>}
      </div>
    </TarjetaVisual>
  )
}
