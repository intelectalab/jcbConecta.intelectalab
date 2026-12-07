import { ArrowLeft, Flag, MessageSquare } from 'lucide-react'
import { useState } from 'react'
import useAbrirChat from '../../hooks/useAbrirChat'
import useExpediente from '../../hooks/useExpediente'
import { fecha, monto } from '../../utils/formato'
import ModalRegistrarAnticipo from '../anticipos/ModalRegistrarAnticipo'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import ConfirmarAccion from '../common/ConfirmarAccion'
import MensajeError from '../common/MensajeError'
import Pestanas from '../common/Pestanas'
import { InsigniaRiesgo } from './Avance'
import Auditoria from './expediente/Auditoria'
import Costeo from './expediente/Costeo'
import Documentos from './expediente/Documentos'
import Pagos from './expediente/Pagos'
import Produccion from './expediente/Produccion'
import Resumen from './expediente/Resumen'
import Terminos from './expediente/Terminos'
import { ModalCalificar, ModalTexto } from './ModalesOrden'
import Par from '../common/Par'

/** Expediente 360° de la orden. Las pestañas y acciones dependen de lo que la API permite a cada parte (P-34). */
export default function ExpedienteOrden({ id, alVolver }) {
  const e = useExpediente(id)
  const abrirChat = useAbrirChat()
  const [pestana, setPestana] = useState('resumen')
  const [modal, setModal] = useState(null) // { tipo, incidencia? }
  const [marcando, setMarcando] = useState(false)
  const cerrar = () => setModal(null)

  if (e.exp.error) return <MensajeError mensaje={e.exp.error} alReintentar={e.exp.recargar} />
  const o = e.exp.datos
  if (!o) return <Cargando />
  const p = o.permisos

  const pestanas = [
    { clave: 'resumen', etiqueta: 'Resumen' },
    ...(o.costeo ? [{ clave: 'costeo', etiqueta: 'Costeo' }] : []),
    { clave: 'produccion', etiqueta: 'Producción' },
    { clave: 'documentos', etiqueta: 'Documentos' },
    ...(o.pagos ? [{ clave: 'pagos', etiqueta: 'Pagos' }] : []),
    { clave: 'terminos', etiqueta: 'Términos' },
    ...(o.auditoria ? [{ clave: 'auditoria', etiqueta: 'Auditoría' }] : []),
  ]
  const valor = o.parte === 'fabricante' ? o.montos.valor_mercaderia : o.montos.total_comprador
  const marcar = async () => { setMarcando(true); await e.marcarHito(p.hito_siguiente.numero); setMarcando(false); cerrar() }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{o.codigo} · {o.producto.nombre}</h1>
          <p className="mt-1 text-sm text-texto-suave"><Par desde={o.comprador.razon_social} hasta={o.fabricante.razon_social} /></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Boton variante="secundario" icono={ArrowLeft} onClick={alVolver}>Órdenes</Boton>
          {p.chat && <Boton variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ cotizacion_id: o.cotizacion_id })}>Chat</Boton>}
          {p.hito_siguiente && <Boton icono={Flag} onClick={() => setModal({ tipo: 'hito' })}>Marcar «{p.hito_siguiente.nombre}»</Boton>}
        </div>
      </div>

      <dl className="mb-4 grid grid-cols-2 gap-3 rounded-tarjeta border border-borde bg-superficie p-4 text-sm md:grid-cols-5">
        <div><dt className="text-xs text-texto-suave">{o.parte === 'fabricante' ? 'Valor' : 'Total'}</dt><dd className="font-semibold">{monto(valor)}</dd></div>
        <div><dt className="text-xs text-texto-suave">Modalidad</dt><dd className="font-semibold">{o.modalidad.nombre}</dd></div>
        <div><dt className="text-xs text-texto-suave">Etapa</dt><dd className="font-semibold">{o.etapa}</dd></div>
        <div><dt className="text-xs text-texto-suave">Entrega prometida</dt><dd className="font-semibold">{fecha(o.entrega_prometida)}</dd></div>
        <div><dt className="text-xs text-texto-suave">Riesgo</dt><dd><InsigniaRiesgo riesgo={o.riesgo} /></dd></div>
      </dl>

      {p.aceptar_terminos && pestana !== 'terminos' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-control border border-aviso bg-aviso-fondo px-3 py-2 text-sm text-aviso">
          Falta tu aceptación de los términos TRADE PROTECT de esta orden.
          <Boton tamano="sm" variante="secundario" onClick={() => setPestana('terminos')}>Revisar términos</Boton>
        </div>
      )}

      <Pestanas opciones={pestanas} activa={pestana} alCambiar={setPestana} />
      {pestana === 'resumen' && <Resumen o={o} alIncidencia={() => setModal({ tipo: 'incidencia' })} alResponder={(i) => setModal({ tipo: 'responder', incidencia: i })}
        alResolver={(i) => setModal({ tipo: 'resolver', incidencia: i })} alCalificar={() => setModal({ tipo: 'calificar' })} />}
      {pestana === 'costeo' && <Costeo c={o.costeo} cantidad={o.cantidad} />}
      {pestana === 'produccion' && <Produccion o={o} alSubir={e.subirEvidencia} />}
      {pestana === 'documentos' && <Documentos documentos={o.documentos} alAbrir={e.abrirDocumento} alVerEvidencias={() => setPestana('produccion')} />}
      {pestana === 'pagos' && <Pagos o={o} alRegistrarAnticipo={() => setModal({ tipo: 'anticipo' })} alRegistrarSaldo={() => setModal({ tipo: 'saldo' })} />}
      {pestana === 'terminos' && <Terminos o={o} alAceptar={e.aceptarTerminos} />}
      {pestana === 'auditoria' && <Auditoria eventos={o.auditoria} />}

      <ConfirmarAccion abierto={modal?.tipo === 'hito'} titulo="Marcar hito" cargando={marcando} alConfirmar={marcar} alCerrar={cerrar}
        mensaje={p.hito_siguiente ? `Se registrará «${p.hito_siguiente.nombre}» con la fecha de hoy y se avisará a las partes.` : ''} textoConfirmar="Marcar hito" />
      <ModalTexto abierto={modal?.tipo === 'incidencia'} titulo="Reportar incidencia" etiqueta="Describe la incidencia" textoBoton="Reportar"
        ayuda={o.parte === 'comprador' ? `Tienes hasta ${o.terminos?.horas_incidencia ?? ''} horas después de la entrega. No incluyas datos de contacto.` : 'JCB hará seguimiento con las partes.'}
        alEnviar={e.reportarIncidencia} alCerrar={cerrar} />
      <ModalTexto abierto={modal?.tipo === 'responder'} titulo="Responder incidencia" etiqueta="Tu respuesta para JCB" alEnviar={(t) => e.responderIncidencia(modal.incidencia.id, t)} alCerrar={cerrar} />
      <ModalTexto abierto={modal?.tipo === 'resolver'} titulo="Resolver incidencia" etiqueta="Resolución" textoBoton="Marcar como resuelta" alEnviar={(t) => e.resolverIncidencia(modal.incidencia.id, t)} alCerrar={cerrar} />
      <ModalTexto abierto={modal?.tipo === 'saldo'} titulo="Registrar pago del saldo" etiqueta="Referencia del pago" multilinea={false} maximo={120} textoBoton="Registrar"
        alEnviar={e.registrarSaldo} alCerrar={cerrar} />
      <ModalCalificar abierto={modal?.tipo === 'calificar'} fabricante={o.fabricante.razon_social} alEnviar={e.calificar} alCerrar={cerrar} />
      <ModalRegistrarAnticipo abierto={modal?.tipo === 'anticipo'} ordenFija={o.id} alCerrar={cerrar} alEnviar={e.registrarAnticipo}
        ordenes={[{ id: o.id, codigo: o.codigo, producto: o.producto.nombre, sugerido: o.anticipo_sugerido, porcentaje: o.porcentaje_anticipo }]} />
    </div>
  )
}
