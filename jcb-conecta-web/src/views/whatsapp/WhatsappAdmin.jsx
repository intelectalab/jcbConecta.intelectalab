import { CheckCircle2, FlaskConical, Pencil, Send, Users, XCircle } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import useRecurso from '../../hooks/useRecurso'
import * as api from '../../services/whatsapp'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { fechaHora } from '../../utils/formato'

const MODO = {
  prueba: ['Modo prueba', 'aviso', 'Los mensajes se registran como «Simulado» y no se envían. Para enviar hacen falta la cuenta de Meta Business, el número y las plantillas aprobadas (WHATSAPP_MODO=meta).'],
  meta: ['Conectado a Meta', 'exito', 'Los mensajes se envían por la Cloud API de Meta con la plantilla aprobada de cada evento.'],
  apagado: ['Apagado', 'neutro', 'No se registra ni se envía ningún mensaje (WHATSAPP_MODO=apagado).'],
}

const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (m) => m.estado, opciones: ['Enviado', 'Simulado', 'Fallido'].map((e) => ({ value: e, label: e })) },
  { clave: 'evento', etiqueta: 'Evento', todos: 'Todos los eventos', valor: (m) => m.evento },
]
const TARJETAS = [
  { clave: 'enviados', prueba: (m) => m.estado === 'Enviado' },
  { clave: 'simulados', prueba: (m) => m.estado === 'Simulado' },
  { clave: 'fallidos', prueba: (m) => m.estado === 'Fallido' },
  { clave: 'pruebas', prueba: (m) => m.prueba },
]
const TEXTO = (m) => [m.usuario, m.telefono, m.evento, m.texto, m.error]

function ModalPlantilla({ plantilla, modo, alGuardar, alCerrar }) {
  const [d, setD] = useState({ nombre_meta: plantilla.nombre_meta, idioma: plantilla.idioma, texto: plantilla.texto, activo: plantilla.activo })
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const vista = d.texto.replaceAll('{nombre}', 'Ana').replaceAll('{aviso}', 'Tu cotización CT-0004 fue respondida.')
  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true); setErrores({})
    try { await alGuardar(plantilla.id, d); alCerrar() } catch (x) { setErrores(erroresCampos(x)); toast.error(mensajeError(x)) } finally { setGuardando(false) }
  }
  return (
    <Modal abierto titulo={`Plantilla: ${plantilla.etiqueta}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-plantilla" cargando={guardando}>Guardar</Boton></>}>
      <form id="form-plantilla" onSubmit={guardar} className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Nombre en Meta" required maxLength={100} value={d.nombre_meta} onChange={set('nombre_meta')} error={errores.nombre_meta} ayuda="Igual al de la plantilla aprobada." />
        <Campo etiqueta="Idioma" required maxLength={10} value={d.idioma} onChange={set('idioma')} error={errores.idioma} ayuda="Por ejemplo: es" />
        <Campo className="sm:col-span-2" como="textarea" rows={3} etiqueta="Texto" required maxLength={1000} value={d.texto} onChange={set('texto')} error={errores.texto}
          ayuda={`{nombre} es el nombre del usuario y {aviso} el texto del aviso.${modo === 'meta' ? ' Un texto nuevo debe aprobarlo Meta antes de usarse.' : ''}`} />
        <div className="sm:col-span-2">
          <div className="mb-1 text-sm font-medium">Vista previa</div>
          <div className="rounded-tarjeta bg-[#e7f6e7] p-3 text-sm">{vista}</div>
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={d.activo} onChange={set('activo')} />Activa: se envía a quien eligió este evento por WhatsApp.</label>
      </form>
    </Modal>
  )
}

export default function WhatsappAdmin() {
  const r = useRecurso(api.obtenerWhatsappAdmin)
  const [pestana, setPestana] = useState('plantillas')
  const [editando, setEditando] = useState(null)
  const [prueba, setPrueba] = useState({ telefono: '', plantilla_id: '' })
  const [errorPrueba, setErrorPrueba] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const d = r.datos
  const f = useFiltrosLista(d?.mensajes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: d ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => { setPestana('historial'); f.elegirTarjeta(clave) } })

  const guardar = async (id, datos) => { const x = await api.guardarPlantilla(id, datos); toast.success(x.message); r.recargar() }
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true); setErrorPrueba(null)
    try { toast.success((await api.enviarPrueba(prueba)).message); r.recargar() } catch (x) { setErrorPrueba(erroresCampos(x).telefono ?? mensajeError(x)) } finally { setEnviando(false) }
  }
  const columnas = [
    { clave: 'fecha', titulo: 'Fecha', render: (m) => <>{fechaHora(m.fecha)}{m.prueba && <div className="text-xs text-texto-suave">{m.enviado_por ? `Prueba de ${m.enviado_por}` : 'Mensaje de prueba'}</div>}</> },
    { clave: 'destino', titulo: 'Destino', render: (m) => <><div className="font-medium">{m.usuario ?? '—'}</div><div className="text-xs text-texto-suave">{m.telefono}</div></> },
    { clave: 'texto', titulo: 'Mensaje', render: (m) => <><div className="text-xs text-texto-suave">{m.evento}</div><div className="max-w-md">{m.texto}</div></> },
    { clave: 'estado', titulo: 'Estado', render: (m) => <><Insignia tono={{ Enviado: 'exito', Simulado: 'info', Fallido: 'peligro' }[m.estado]}>{m.estado}</Insignia>{m.error && <div className="text-xs text-peligro">{m.error}</div>}</> },
  ]

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="WhatsApp Business" descripcion="Avisos por WhatsApp a quienes aceptaron recibirlos, con una plantilla por evento."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      {!d ? <Cargando /> : (
        <>
          <div className={`flex flex-wrap items-start gap-3 rounded-tarjeta p-3 text-sm ${d.canal.modo === 'meta' ? 'bg-exito-fondo text-exito' : d.canal.modo === 'prueba' ? 'bg-aviso-fondo text-aviso' : 'bg-superficie-alt'}`}>
            <Insignia tono={MODO[d.canal.modo][1]}>{MODO[d.canal.modo][0]}</Insignia>
            <span className="flex-1">{MODO[d.canal.modo][2]}{d.canal.modo === 'meta' && !d.canal.configurado && ' Faltan WHATSAPP_TOKEN o WHATSAPP_NUMERO_ID en el servidor.'}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <TarjetaIndicador etiqueta="Usuarios con WhatsApp" icono={Users} valor={d.canal.usuarios_con_whatsapp} detalle="Aceptaron recibir avisos" />
            <TarjetaIndicador etiqueta="Enviados" icono={CheckCircle2} detalle="Por Meta" {...tarjeta('enviados')} />
            <TarjetaIndicador etiqueta="Simulados" icono={FlaskConical} detalle="Modo prueba" {...tarjeta('simulados')} />
            <TarjetaIndicador etiqueta="Fallidos" icono={XCircle} detalle="Con el motivo" {...tarjeta('fallidos')} />
            <TarjetaIndicador etiqueta="Mensajes de prueba" icono={Send} detalle="Enviados desde aquí" {...tarjeta('pruebas')} />
          </div>
          <div>
            <Pestanas activa={pestana} alCambiar={setPestana} opciones={[{ clave: 'plantillas', etiqueta: 'Eventos y plantillas' }, { clave: 'historial', etiqueta: 'Historial' }]} />
            {pestana === 'plantillas' ? (
              <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
                <ul className="divide-y divide-borde rounded-tarjeta border border-borde bg-superficie">
                  {d.plantillas.map((p) => (
                    <li key={p.id} className="flex items-start gap-3 p-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2"><span className="font-medium">{p.etiqueta}</span><Insignia tono={p.activo ? 'exito' : 'neutro'}>{p.activo ? 'Activa' : 'Inactiva'}</Insignia></div>
                        <div className="text-xs text-texto-suave">{p.nombre_meta} · {p.idioma}</div>
                        <div className="mt-1 text-sm">{p.vista_previa}</div>
                      </div>
                      <button type="button" onClick={() => setEditando(p)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Editar plantilla ${p.etiqueta}`}><Pencil className="size-4" /></button>
                    </li>
                  ))}
                </ul>
                <form onSubmit={enviar} className="flex h-fit flex-col gap-3 rounded-tarjeta border border-borde bg-superficie p-4">
                  <div className="font-medium">Enviar mensaje de prueba</div>
                  <Campo etiqueta="Plantilla" opciones={[{ value: '', label: 'Elige un evento' }, ...d.plantillas.map((p) => ({ value: p.id, label: p.etiqueta }))]} value={prueba.plantilla_id}
                    onChange={(e) => setPrueba({ ...prueba, plantilla_id: e.target.value })} />
                  <Campo etiqueta="Número" placeholder="+51 987 654 321" value={prueba.telefono} onChange={(e) => setPrueba({ ...prueba, telefono: e.target.value })} error={errorPrueba} />
                  <Boton type="submit" icono={Send} cargando={enviando} disabled={!prueba.telefono.trim() || !prueba.plantilla_id || d.canal.modo === 'apagado'}>Enviar prueba</Boton>
                  <p className="text-xs text-texto-suave">Queda en el historial. En modo prueba se registra sin enviarse.</p>
                </form>
              </div>
            ) : (
              <>
                <BarraFiltros f={f} placeholder="Buscar usuario, número o texto" />
                <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando} vacio={f.activos ? 'Ningún mensaje coincide con los filtros.' : 'Todavía no hay mensajes.'} />
              </>
            )}
          </div>
        </>
      )}
      {editando && <ModalPlantilla plantilla={editando} modo={d?.canal.modo} alGuardar={guardar} alCerrar={() => setEditando(null)} />}
    </div>
  )
}
