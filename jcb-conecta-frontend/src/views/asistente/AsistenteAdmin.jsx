import { BookOpen, HelpCircle, MessageSquareReply, Pencil, Plus, ThumbsDown, Trash2 } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import useRecurso from '../../hooks/useRecurso'
import * as api from '../../services/asistente'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { fechaHora } from '../../utils/formato'

const APLICA = { comprador: 'Compradores', fabricante: 'Fabricantes', ambos: 'Compradores y fabricantes' }

/* ---------- Base de conocimiento (D-15) ---------- */

const FILTROS_BASE = [
  { clave: 'aplica', etiqueta: 'Aplica a', todos: 'Todos', valor: (c) => APLICA[c.aplica_a] },
  { clave: 'activo', etiqueta: 'Estado', todos: 'Activas e inactivas', valor: (c) => (c.activo ? 'Activa' : 'Inactiva') },
]
const TARJETAS_BASE = [
  { clave: 'activas', prueba: (c) => c.activo },
  { clave: 'no_utiles', prueba: (c) => c.no_utiles > 0 },
  { clave: 'inactivas', prueba: (c) => !c.activo },
]
const TEXTO_BASE = (c) => [c.pregunta, c.palabras_clave, c.respuesta]

function ModalRespuesta({ entrada, alGuardar, alCerrar }) {
  const [d, setD] = useState(entrada ?? { pregunta: '', palabras_clave: '', respuesta: '', aplica_a: 'ambos', activo: true, orden: 0 })
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true); setErrores({})
    try { await alGuardar(entrada?.id, d); alCerrar() } catch (x) { setErrores(erroresCampos(x)); toast.error(mensajeError(x)) } finally { setGuardando(false) }
  }
  return (
    <Modal abierto titulo={entrada ? 'Editar respuesta' : 'Nueva respuesta'} alCerrar={alCerrar} ancho="max-w-2xl"
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-respuesta" cargando={guardando}>Guardar</Boton></>}>
      <form id="form-respuesta" onSubmit={guardar} className="grid gap-3 sm:grid-cols-2">
        <Campo className="sm:col-span-2" etiqueta="Pregunta" required maxLength={200} value={d.pregunta} onChange={set('pregunta')} error={errores.pregunta}
          ayuda="Es el título que ve el usuario y el tema sugerido." />
        <Campo className="sm:col-span-2" etiqueta="Palabras clave" required maxLength={500} value={d.palabras_clave} onChange={set('palabras_clave')} error={errores.palabras_clave}
          ayuda="Separadas por espacio. No importan tildes ni mayúsculas; «anticipo» también encuentra «anticipos»." />
        <Campo className="sm:col-span-2" como="textarea" rows={4} etiqueta="Respuesta" required maxLength={3000} value={d.respuesta} onChange={set('respuesta')} error={errores.respuesta}
          ayuda="Puedes usar {videos} (límites de video de los planes) y {horas_reclamo} (plazo para reclamar)." />
        <Campo etiqueta="Aplica a" opciones={Object.entries(APLICA).map(([value, label]) => ({ value, label }))} value={d.aplica_a} onChange={set('aplica_a')} />
        <Campo etiqueta="Orden" type="number" min="0" max="999" value={d.orden} onChange={set('orden')} ayuda="Orden de los temas sugeridos." />
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={d.activo} onChange={set('activo')} />Activa</label>
      </form>
    </Modal>
  )
}

function Base() {
  const r = useRecurso(api.listarBase)
  const [editando, setEditando] = useState(null)
  const [borrando, setBorrando] = useState(null)
  const [prueba, setPrueba] = useState({ pregunta: '', aplica_a: 'comprador' })
  const [resultado, setResultado] = useState(null)
  const f = useFiltrosLista(r.datos, { filtros: FILTROS_BASE, tarjetas: TARJETAS_BASE, texto: TEXTO_BASE })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const guardar = async (id, datos) => { const x = await api.guardarRespuesta(id, datos); toast.success(x.message); r.recargar() }
  const probar = async (e) => {
    e.preventDefault()
    try { setResultado(await api.probarAsistente(prueba)) } catch (x) { toast.error(mensajeError(x)) }
  }
  const columnas = [
    { clave: 'pregunta', titulo: 'Pregunta', render: (c) => <><div className="font-medium">{c.pregunta}</div><div className="text-xs text-texto-suave">{c.palabras_clave}</div></> },
    { clave: 'aplica', titulo: 'Aplica a', render: (c) => APLICA[c.aplica_a] },
    { clave: 'uso', titulo: 'Consultas', render: (c) => <>{c.consultas}<div className="text-xs text-texto-suave">{c.utiles} útiles · {c.no_utiles} no útiles</div></> },
    { clave: 'estado', titulo: 'Estado', render: (c) => <Insignia>{c.activo ? 'Activo' : 'Inactivo'}</Insignia> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (c) => (
        <div className="flex justify-end gap-1">
          <button type="button" onClick={() => setEditando(c)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Editar ${c.pregunta}`}><Pencil className="size-4" /></button>
          <button type="button" onClick={() => setBorrando(c)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Eliminar ${c.pregunta}`}><Trash2 className="size-4" /></button>
        </div>
      ),
    },
  ]
  if (r.error) return <MensajeError mensaje={r.error} alReintentar={r.recargar} />
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <TarjetaIndicador etiqueta="Activas" icono={BookOpen} detalle="El asistente las usa" {...tarjeta('activas')} />
        <TarjetaIndicador etiqueta="Con valoraciones negativas" icono={ThumbsDown} detalle="Conviene mejorarlas" {...tarjeta('no_utiles')} />
        <TarjetaIndicador etiqueta="Inactivas" icono={HelpCircle} detalle="No se usan" {...tarjeta('inactivas')} />
      </div>
      <Tarjeta titulo="Probar el asistente" className="mb-4">
        <form onSubmit={probar} className="flex flex-wrap items-end gap-2">
          <Campo className="min-w-64 flex-1" etiqueta="Pregunta" value={prueba.pregunta} onChange={(e) => setPrueba({ ...prueba, pregunta: e.target.value })} placeholder="¿Cómo registro un anticipo?" />
          <Campo etiqueta="Como" opciones={[{ value: 'comprador', label: 'Comprador' }, { value: 'fabricante', label: 'Fabricante' }]} value={prueba.aplica_a}
            onChange={(e) => setPrueba({ ...prueba, aplica_a: e.target.value })} />
          <Boton type="submit" variante="secundario" disabled={!prueba.pregunta.trim()}>Probar</Boton>
        </form>
        {resultado && <p className="mt-3 rounded-control bg-superficie-alt p-3 text-sm">{resultado.encontrada ? <><b>{resultado.pregunta}</b><br />{resultado.respuesta}</> : 'Sin respuesta: el usuario vería «Hablar con un asesor».'}</p>}
      </Tarjeta>
      <div className="mb-3 flex justify-end"><Boton icono={Plus} onClick={() => setEditando('nueva')}>Nueva respuesta</Boton></div>
      <BarraFiltros f={f} placeholder="Buscar pregunta, palabra clave o respuesta" />
      <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando} vacio={f.activos ? 'Ninguna respuesta coincide con los filtros.' : 'La base está vacía.'} />
      {editando && <ModalRespuesta entrada={editando === 'nueva' ? null : editando} alGuardar={guardar} alCerrar={() => setEditando(null)} />}
      <ConfirmarAccion abierto={Boolean(borrando)} titulo="Eliminar respuesta" peligro textoConfirmar="Eliminar"
        mensaje={`Se elimina «${borrando?.pregunta}». La puedes recuperar desde la Papelera; si solo quieres que no se use, desactívala.`}
        alConfirmar={async () => {
          try { toast.success((await api.eliminarRespuesta(borrando.id)).message); setBorrando(null); r.recargar() } catch (x) { toast.error(mensajeError(x)) }
        }} alCerrar={() => setBorrando(null)} />
    </>
  )
}

/* ---------- Consultas (D-16, D-17) ---------- */

const FILTROS_CONSULTAS = [
  { clave: 'tipo', etiqueta: 'Tipo', todos: 'Todos', valor: (c) => c.tipo },
  { clave: 'empresa', etiqueta: 'Empresa', todos: 'Todas las empresas', valor: (c) => c.empresa ?? 'JCB' },
]
const TARJETAS_CONSULTAS = [
  { clave: 'sin_respuesta', prueba: (c) => !c.respuesta },
  { clave: 'no_utiles', prueba: (c) => c.util === false },
  { clave: 'derivadas', prueba: (c) => Boolean(c.ticket) },
]
const TEXTO_CONSULTAS = (c) => [c.pregunta, c.respuesta, c.empresa, c.usuario, c.ticket]

function Consultas() {
  const r = useRecurso(api.listarConsultas)
  const f = useFiltrosLista(r.datos, { filtros: FILTROS_CONSULTAS, tarjetas: TARJETAS_CONSULTAS, texto: TEXTO_CONSULTAS })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const columnas = [
    { clave: 'pregunta', titulo: 'Pregunta', render: (c) => <><div className="font-medium">{c.pregunta}</div><div className="text-xs text-texto-suave">{c.usuario} · {c.empresa ?? 'JCB'} · {fechaHora(c.fecha)}</div></> },
    { clave: 'respuesta', titulo: 'Respuesta dada', render: (c) => (c.respuesta ?? <Insignia tono="aviso">Sin respuesta</Insignia>) },
    { clave: 'util', titulo: '¿Sirvió?', render: (c) => (c.util === null ? '—' : <Insignia tono={c.util ? 'exito' : 'peligro'}>{c.util ? 'Sí' : 'No'}</Insignia>) },
    { clave: 'ticket', titulo: 'Ticket', render: (c) => (c.ticket ? <Link to="/ayuda" className="text-primario hover:underline">{c.ticket}</Link> : '—') },
  ]
  if (r.error) return <MensajeError mensaje={r.error} alReintentar={r.recargar} />
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <TarjetaIndicador etiqueta="Sin respuesta" icono={HelpCircle} detalle="Faltan en la base" {...tarjeta('sin_respuesta')} />
        <TarjetaIndicador etiqueta="No sirvieron" icono={ThumbsDown} detalle="Respuesta mejorable" {...tarjeta('no_utiles')} />
        <TarjetaIndicador etiqueta="Derivadas a un asesor" icono={MessageSquareReply} detalle="Con ticket de soporte" {...tarjeta('derivadas')} />
      </div>
      <BarraFiltros f={f} placeholder="Buscar pregunta, empresa o ticket" />
      <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando} vacio={f.activos ? 'Ninguna consulta coincide con los filtros.' : 'Todavía no hay consultas.'} />
    </>
  )
}

export default function AsistenteAdmin() {
  const [pestana, setPestana] = useState('base')
  const [version, setVersion] = useState(0)
  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Asistente de ayuda" descripcion="Base de conocimiento del asistente y lo que preguntan las empresas. Sin respuesta, el usuario puede hablar con un asesor (ticket)."
        acciones={<BotonActualizar alActualizar={() => setVersion((v) => v + 1)} />} />
      <div key={version}>
        <Pestanas activa={pestana} alCambiar={setPestana} opciones={[{ clave: 'base', etiqueta: 'Base de conocimiento' }, { clave: 'consultas', etiqueta: 'Consultas' }]} />
        {pestana === 'base' ? <Base /> : <Consultas />}
      </div>
    </div>
  )
}
