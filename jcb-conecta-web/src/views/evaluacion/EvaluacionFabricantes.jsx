import { CheckCircle2, ClipboardCheck, Factory, FileWarning, Star } from 'lucide-react'
import { useMemo, useRef } from 'react'
import { useLocation } from '@/navegacion'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import DatosPersona from '../../components/empresas/DatosPersona'
import CuentaBancaria from '../../components/empresas/CuentaBancaria'
import ExpedienteDocumentos from '../../components/empresas/ExpedienteDocumentos'
import TarjetaVisual from '../../components/vida/TarjetaVisual'
import useEvaluacion from '../../hooks/useEvaluacion'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { FABRICANTE } from '../../utils/estados'

/* Filtros de la lista de fabricantes (la API los devuelve todos). */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (x) => x.estado, opciones: Object.values(FABRICANTE).map((e) => ({ value: e, label: e })) },
  { clave: 'rubro', etiqueta: 'Rubro', todos: 'Todos los rubros', valor: (x) => x.rubro },
]
const TEXTO = (x) => [x.razon_social, x.rubro]
const enRevision = (x) => x.estado === FABRICANTE.EN_REVISION

const ETIQUETA_DECISION = { aprobar: 'Aprobar', pedir_informacion: 'Pedir más información', rechazar: 'Rechazar' }

function Barra({ valor, total }) {
  return <div className="h-2 rounded-full bg-borde"><div className="h-2 rounded-full bg-acento" style={{ width: `${(valor / total) * 100}%` }} /></div>
}

export default function EvaluacionFabricantes() {
  const { state } = useLocation()
  const ev = useEvaluacion(state?.id)
  const expediente = useRef(null)
  // En pantallas angostas el expediente queda arriba de las tarjetas: se lleva la vista hasta él.
  const abrir = (id) => { ev.seleccionar(id); if (window.innerWidth < 1280) requestAnimationFrame(() => expediente.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }
  const reglas = ev.lista.datos?.reglas
  const d = ev.detalle
  // Las tarjetas dependen de las reglas de aprobación que envía la API.
  const minimos = reglas?.documentos_minimos ?? 0
  const tarjetas = useMemo(() => [
    { clave: 'por_evaluar', prueba: enRevision },
    { clave: 'faltan_documentos', prueba: (x) => enRevision(x) && x.documentos_verificados < minimos },
    { clave: 'sin_puntaje', prueba: (x) => enRevision(x) && x.puntaje === null },
    { clave: 'aprobados', prueba: (x) => x.estado === FABRICANTE.APROBADO },
  ], [minimos])
  const f = useFiltrosLista(ev.lista.datos?.fabricantes, { filtros: FILTROS, tarjetas, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: ev.lista.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  return (
    <div>
      <EncabezadoPagina titulo="Evaluación de fabricantes"
        descripcion="Revisa los documentos de cada taller y decide si puede vender. Se aprueba con todos los obligatorios verificados y 3,0 de puntaje o más."
        acciones={<BotonActualizar alActualizar={ev.lista.recargar} cargando={ev.lista.cargando} />} />
      {ev.lista.error && <MensajeError mensaje={ev.lista.error} alReintentar={ev.lista.recargar} />}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TarjetaIndicador etiqueta="Por evaluar" icono={ClipboardCheck} detalle="En revisión, esperan tu decisión" {...tarjeta('por_evaluar')} />
        <TarjetaIndicador etiqueta="Faltan documentos" icono={FileWarning} detalle={`En revisión, menos de ${minimos} verificados`} {...tarjeta('faltan_documentos')} />
        <TarjetaIndicador etiqueta="Sin puntaje" icono={Star} detalle="En revisión, aún sin evaluar criterios" {...tarjeta('sin_puntaje')} />
        <TarjetaIndicador etiqueta="Aprobados" icono={CheckCircle2} detalle="Pueden publicar" {...tarjeta('aprobados')} />
      </div>
      <BarraFiltros f={f} placeholder="Buscar fabricante o rubro" />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="min-w-0">
          {ev.lista.cargando && !ev.lista.datos ? <Cargando /> : !f.filtrados.length ? <EstadoVacio mensaje={f.activos ? 'Ningún fabricante coincide con los filtros.' : 'Aún no hay fabricantes.'} /> : (
            <div className="grid gap-3 min-[480px]:grid-cols-2">
              {f.filtrados.map((x, i) => (
                <TarjetaVisual key={x.id} indice={i} destacada={ev.seleccionado === x.id} portada={{ icono: Factory, rol: 'fabricante', nombre: x.razon_social }} alAbrir={() => abrir(x.id)} abrir="Ver sus documentos" insignias={<Insignia>{x.estado}</Insignia>}
                  titulo={x.razon_social} sub={x.rubro} cifra={x.puntaje != null ? `${x.puntaje} de 5` : 'Sin puntaje'} detalle={x.puntaje != null ? 'puntaje de la evaluación' : 'falta evaluarlo'}
                  acciones={<Boton className="w-full" variante={enRevision(x) ? 'primario' : 'secundario'} onClick={() => abrir(x.id)}>{enRevision(x) ? 'Revisar' : 'Ver documentos'}</Boton>}>
                  <div><Barra valor={x.documentos_verificados} total={reglas.total_documentos} /><div className="mt-1 text-xs text-texto-suave">{x.documentos_verificados} de {reglas.total_documentos} documentos verificados</div></div>
                </TarjetaVisual>
              ))}
            </div>
          )}
        </div>

        <div ref={expediente} className={`min-w-0 scroll-mt-20 ${ev.seleccionado ? 'max-xl:order-first' : ''}`}>
        {!ev.seleccionado ? <Tarjeta><EstadoVacio mensaje="Selecciona un fabricante para ver su expediente" /></Tarjeta> : !d ? <Tarjeta><Cargando /></Tarjeta> : (
          <Tarjeta titulo={`Expediente · ${d.fabricante.razon_social}`} acciones={<Insignia>{d.fabricante.estado}</Insignia>}>
            <p className="mb-3 text-sm text-texto-suave">RUC {d.fabricante.ruc ?? '—'} · {d.fabricante.punto_produccion ?? d.fabricante.ciudad ?? 'Sin punto de producción'}</p>
            <dl className="mb-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              <div><dt className="text-xs text-texto-suave">Contacto</dt><dd>{d.fabricante.contacto ?? '—'}{d.fabricante.contacto_cargo && ` (${d.fabricante.contacto_cargo})`}</dd></div>
              <div><dt className="text-xs text-texto-suave">Teléfono</dt><dd>{d.fabricante.telefono ? <a className="text-acento-fuerte hover:underline" href={`tel:${d.fabricante.telefono.replace(/[^+\d]/g, '')}`}>{d.fabricante.telefono}</a> : '—'}</dd></div>
              <div className="min-w-0"><dt className="text-xs text-texto-suave">Correo</dt><dd className="break-words">{d.fabricante.correo ?? '—'}</dd></div>
            </dl>
            <DatosPersona persona={d.fabricante.persona} />
            <div className="mb-3"><CuentaBancaria cuenta={d.fabricante.cuenta} /></div>
            <h4 className="text-sm font-semibold">Documentos</h4>
            <ExpedienteDocumentos documentos={d.documentos} alVerificar={ev.verificar} />
            <h4 className="mt-4 text-sm font-semibold">Evaluación (1 a 5)</h4>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {d.criterios.map((c) => (
                <label key={c.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>{c.nombre}</span>
                  <select className="rounded-control border border-borde bg-superficie px-2 py-1 outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={c.puntaje ?? ''} disabled={ev.ocupado}
                    onChange={(e) => ev.puntuar(c.id, Number(e.target.value))} aria-label={c.nombre}>
                    <option value="" disabled>—</option>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-control bg-superficie-alt px-3 py-2 text-sm">
              <span>Puntaje promedio</span><b>{d.puntaje ?? '—'}</b>
            </div>
            {d.motivo_no_aprobable && d.acciones.includes('aprobar') && <p className="mt-2 text-xs text-aviso">{d.motivo_no_aprobable}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {d.acciones.map((a) => (
                <Boton key={a} variante={a === 'rechazar' ? 'peligro' : a === 'aprobar' ? 'primario' : 'secundario'} cargando={ev.ocupado}
                  onClick={() => ev.decidir(a)}>{ETIQUETA_DECISION[a]}</Boton>
              ))}
              {!d.acciones.length && <p className="text-sm text-texto-suave">No hay decisiones disponibles para el estado «{d.fabricante.estado}».</p>}
            </div>
          </Tarjeta>
        )}
        </div>
      </div>
    </div>
  )
}
