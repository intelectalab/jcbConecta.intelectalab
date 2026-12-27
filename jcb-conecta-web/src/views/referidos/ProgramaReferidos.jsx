import { AlertCircle, CheckCircle2, Gift, MailQuestion } from 'lucide-react'
import { useEffect, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import SelectorModo from '../../components/common/SelectorModo'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import AvanceReferido from '../../components/referidos/Avance'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import useModo from '../../hooks/useModo'
import { useProgramaReferidos } from '../../hooks/useReferidos'
import { fecha } from '../../utils/formato'
import { REFERIDO } from '../../utils/estados'

const ACCION = { Registrado: 'Marcar registrado', 'En evaluación': 'Evaluar', Calificado: 'Calificar', Rechazado: 'Rechazar' }
const PARA = { CF: 'Compradores y fabricantes', C: 'Solo compradores', F: 'Solo fabricantes' }

/* Filtros y tarjetas dinámicas de la pestaña Referidos (la API envía todos los referidos; los números se recalculan con los filtros). */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Avance', todos: 'Todos los avances', valor: (r) => r.estado, opciones: Object.values(REFERIDO).map((e) => ({ value: e, label: e })) },
  { clave: 'tipo', etiqueta: 'Tipo', todos: 'Todos los tipos', valor: (r) => r.tipo },
  { clave: 'referente_tipo', etiqueta: 'Recomendada por', todos: 'Recomendadas por cualquiera', valor: (r) => r.referente_tipo },
  { clave: 'referente', etiqueta: 'Empresa que recomienda', todos: 'Todas las empresas que recomiendan', valor: (r) => r.referente },
]
const TARJETAS = [
  { clave: 'por_evaluar', prueba: (r) => r.estado === REFERIDO.REGISTRADO || r.estado === REFERIDO.EN_EVALUACION },
  { clave: 'invitadas', prueba: (r) => r.estado === REFERIDO.INVITADO },
  { clave: 'calificadas', prueba: (r) => r.estado === REFERIDO.CALIFICADO },
  { clave: 'puntos', prueba: (r) => Number(r.puntos) > 0, suma: (r) => r.puntos },
  { clave: 'todas', prueba: () => true }, // sin tarjeta propia: total con los filtros, para la conversión
]
const TEXTO = (r) => [r.nombre, r.contacto, r.referente, r.empresa_registrada]

/** Programa de referidos (JCB): avance de los referidos, premios canjeados, ranking y configuración. */
export default function ProgramaReferidos() {
  const { lista, avanzar, configurar } = useProgramaReferidos()
  const [pestana, setPestana] = useState('lista')
  const d = lista.datos
  const f = useFiltrosLista(d?.referidos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  // Al elegir una tarjeta se muestra la pestaña Referidos, que es la lista que filtra.
  const tarjeta = (clave) => ({ valor: d ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => { f.elegirTarjeta(clave); setPestana('lista') } })
  const { todas = 0, calificadas = 0 } = f.conteos

  const columnas = [
    { clave: 'nombre', titulo: 'Empresa recomendada', render: (r) => <><b>{r.nombre}</b><div className="text-xs text-texto-suave">{fecha(r.fecha)}{r.contacto ? ` · ${r.contacto}` : ''}</div></> },
    { clave: 'referente', titulo: 'Recomendada por', render: (r) => <>{r.referente}<div className="text-xs text-texto-suave">{r.referente_tipo}</div></> },
    { clave: 'tipo', titulo: 'Tipo', render: (r) => <>{r.tipo}{r.empresa_registrada && <div className="text-xs text-texto-suave">Registrada: {r.empresa_registrada}</div>}</> },
    { clave: 'estado', titulo: 'Avance', render: (r) => <AvanceReferido estado={r.estado} /> },
    { clave: 'puntos', titulo: 'Puntos', className: 'text-right', render: (r) => (r.puntos ? `+${r.puntos}` : '—') },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (r) => (
        <div className="flex justify-end gap-1">
          {r.siguientes.map((e) => <Boton key={e} tamano="sm" variante={e === REFERIDO.RECHAZADO ? 'secundario' : 'primario'} onClick={() => avanzar(r.id, e)}>{ACCION[e]}</Boton>)}
        </div>
      ),
    },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Programa de referidos" descripcion="Recomienda y gana: las empresas que traen nuevos compradores o fabricantes acumulan puntos y los canjean por planes superiores o beneficios."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : !d ? <Cargando /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por evaluar" icono={AlertCircle} detalle="Registradas o en evaluación" {...tarjeta('por_evaluar')} />
            <TarjetaIndicador etiqueta="Invitadas" icono={MailQuestion} detalle="Aún no se registran" {...tarjeta('invitadas')} />
            <TarjetaIndicador etiqueta="Calificadas" icono={CheckCircle2} detalle={`${todas ? Math.round((calificadas / todas) * 100) : 0} % de ${todas} recomendadas`} {...tarjeta('calificadas')} />
            <TarjetaIndicador etiqueta="Puntos entregados" icono={Gift} detalle={`${d.canjes.length} premios canjeados`} {...tarjeta('puntos')} />
          </div>
          <Pestanas opciones={[{ clave: 'lista', etiqueta: 'Referidos' }, { clave: 'canjes', etiqueta: 'Premios canjeados' }, { clave: 'ranking', etiqueta: 'Ranking' }, { clave: 'config', etiqueta: 'Configuración' }]}
            activa={pestana} alCambiar={setPestana} />
          {pestana === 'lista' && (
            <>
              <BarraFiltros f={f} placeholder="Buscar empresa, contacto o quien recomienda" />
              <Tabla columnas={columnas} filas={f.filtrados} vacio={f.activos ? 'Ningún referido coincide con los filtros.' : 'Aún no hay empresas recomendadas.'} />
            </>
          )}
          {pestana === 'canjes' && (
            <Tabla filas={d.canjes} vacio="Aún no hay premios canjeados." columnas={[
              { clave: 'empresa', titulo: 'Empresa' }, { clave: 'premio', titulo: 'Premio' },
              { clave: 'fecha', titulo: 'Fecha', render: (c) => fecha(c.fecha) }, { clave: 'vigente', titulo: 'Vigente hasta', render: (c) => fecha(c.vigente_hasta) },
              { clave: 'puntos', titulo: 'Puntos', className: 'text-right', render: (c) => `−${c.puntos}` }, { clave: 'estado', titulo: 'Estado', render: (c) => <Insignia>{c.estado}</Insignia> },
            ]} />
          )}
          {pestana === 'ranking' && (!d.ranking.length ? <EstadoVacio mensaje="Aún no hay empresas que recomienden." /> : (
            <Tarjeta>
              <ol className="flex flex-col divide-y divide-borde">
                {d.ranking.map((x, i) => (
                  <li key={x.empresa} className="flex items-center gap-3 py-2 text-sm">
                    <b className="w-6">{i + 1}</b>
                    <span className="flex-1"><b>{x.empresa}</b><span className="block text-xs text-texto-suave">{x.tipo} · nivel {x.nivel.nivel}</span></span>
                    <Insignia tono="neutro">{x.nivel.calificados} calificados</Insignia><b className="w-20 text-right">{x.puntos} pts</b>
                  </li>
                ))}
              </ol>
            </Tarjeta>
          ))}
          {pestana === 'config' && <Configuracion d={d} alGuardar={configurar} />}
        </>
      )}
    </div>
  )
}

function Configuracion({ d, alGuardar }) {
  const parametros = d.configuracion.flatMap((g) => g.parametros)
  const [valores, setValores] = useState({})
  const [premios, setPremios] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const { modo, avanzada, cambiar: cambiarModo } = useModo('referidos')
  useEffect(() => {
    setValores(Object.fromEntries(parametros.map((p) => [p.clave, p.valor])))
    setPremios(Object.fromEntries(d.premios.map((p) => [p.id, p.puntos])))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d])
  const guardar = async () => {
    setEnviando(true)
    const r = await alGuardar({ valores, premios: Object.entries(premios).map(([id, puntos]) => ({ id: Number(id), puntos: puntos === '' || puntos == null ? null : Number(puntos) })) })
    setEnviando(false)
    setErrores(r.errores)
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
        <SelectorModo modo={modo} alCambiar={cambiarModo} />
        {!avanzada && <span className="text-sm text-texto-suave">El vencimiento de los puntos y los premios están en la vista avanzada.</span>}
      </div>
      <Tarjeta titulo="Puntos por referido calificado">
        <div className="flex flex-col gap-3">
          {parametros.filter((p) => avanzada || p.basico || errores[`valores.${p.clave}`]).map((p) => (
            <Campo key={p.clave} etiqueta={p.etiqueta} ayuda={p.descripcion} type="number" min={p.minimo} max={p.maximo} value={valores[p.clave] ?? ''}
              onChange={(e) => setValores((v) => ({ ...v, [p.clave]: e.target.value }))} error={errores[`valores.${p.clave}`]} />
          ))}
        </div>
      </Tarjeta>
      {avanzada && <Tarjeta titulo="Catálogo de premios (puntos)">
        <ul className="flex flex-col divide-y divide-borde">
          {d.premios.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span><b>{p.nombre}</b><span className="block text-xs text-texto-suave">{PARA[p.para]}</span></span>
              <input type="number" min="1" aria-label={`Puntos de ${p.nombre}`} className="w-24 rounded-control border border-borde px-2 py-1 text-right"
                value={premios[p.id] ?? ''} onChange={(e) => setPremios((v) => ({ ...v, [p.id]: e.target.value }))} />
            </li>
          ))}
        </ul>
      </Tarjeta>}
      <div className="lg:col-span-2"><Boton cargando={enviando} onClick={guardar}>Guardar configuración</Boton></div>
    </div>
  )
}
