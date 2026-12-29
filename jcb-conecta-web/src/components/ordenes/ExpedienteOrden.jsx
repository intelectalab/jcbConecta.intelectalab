import { ArrowLeft, Flag, MessageSquare } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from '@/navegacion'
import { useRutaCasos } from '../../hooks/useCasos'
import ModalNuevoCaso from '../casos/ModalNuevoCaso'
import useAbrirChat from '../../hooks/useAbrirChat'
import useExpediente from '../../hooks/useExpediente'
import { fecha, monto } from '../../utils/formato'
import ModalRegistrarAnticipo from '../anticipos/ModalRegistrarAnticipo'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import ConfirmarAccion from '../common/ConfirmarAccion'
import MensajeError from '../common/MensajeError'
import Pestanas from '../common/Pestanas'
import { InsigniaRiesgo, Recorrido } from './Avance'
import Costeo from './expediente/Costeo'
import Documentos from './expediente/Documentos'
import Historial from './expediente/Historial'
import Pagos from './expediente/Pagos'
import Produccion from './expediente/Produccion'
import Resumen from './expediente/Resumen'
import Terminos from './expediente/Terminos'
import { ModalCalificar, ModalSaldo, ModalTexto } from './ModalesOrden'
import Par from '../common/Par'
import { NombreCotizacion, NombreEmpresa, NombreProducto } from '../vida/Enlaces'
import HiloTurno from '../vida/HiloTurno'
import { turnoOrden } from '../../utils/turnos'

/** Expediente 360° de la orden. Las pestañas y acciones dependen de lo que la API permite a cada parte (P-34). */
export default function ExpedienteOrden({ id, alVolver }) {
  const e = useExpediente(id)
  const abrirChat = useAbrirChat()
  const [pestana, setPestana] = useState('resumen')
  const [modal, setModal] = useState(null) // { tipo }
  const rutaCasos = useRutaCasos()
  const navegar = useNavigate()
  const [paso, setPaso] = useState(null)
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
    { clave: 'historial', etiqueta: 'Historial' },
  ]
  const valor = o.parte === 'fabricante' ? o.montos.valor_mercaderia : o.montos.total_comprador
  const marcar = async () => { setMarcando(true); await e.marcarHito(p.hito_siguiente.numero); setMarcando(false); cerrar() }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="titular-pagina text-2xl leading-tight">{o.codigo} · <NombreProducto id={o.producto.id}>{o.producto.nombre}</NombreProducto></h1>
          <p className="mt-1 text-sm text-texto-suave"><Par desde={<NombreEmpresa tipo="comprador" id={o.comprador.id}>{o.comprador.razon_social}</NombreEmpresa>} hasta={<NombreEmpresa tipo="fabricante" id={o.fabricante.id}>{o.fabricante.razon_social}</NombreEmpresa>} /> · Cotización <NombreCotizacion id={o.cotizacion_id}>{o.cotizacion}</NombreCotizacion></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Boton variante="secundario" icono={ArrowLeft} onClick={alVolver}>Órdenes</Boton>
          {p.chat && <Boton variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ cotizacion_id: o.cotizacion_id })}>Chat</Boton>}
          {p.hito_siguiente && <Boton icono={Flag} onClick={() => setModal({ tipo: 'hito' })}>Marcar «{p.hito_siguiente.nombre}»</Boton>}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="rounded-tarjeta border border-borde bg-superficie p-4" aria-label="Recorrido de la orden"><Recorrido hitos={o.hitos} hito={o.hito} elegido={paso} alElegir={setPaso} /></section>
        <HiloTurno turno={turnoOrden(o)} miRol={o.parte ?? 'jcb'} nombres={{ comprador: o.comprador.razon_social, fabricante: o.fabricante.razon_social, jcb: 'Verifica y respalda' }} cierre={o.cancelada_at ? 'La orden fue cancelada.' : 'La orden fue entregada al comprador.'} />
      </div>

      <dl className="mb-4 grid grid-cols-2 gap-3 rounded-tarjeta border border-borde bg-superficie p-4 text-sm md:grid-cols-5">
        <div><dt className="text-xs text-texto-suave">{o.parte === 'fabricante' ? 'Valor' : 'Total'}</dt><dd className="font-semibold">{monto(valor)}</dd></div>
        <div><dt className="text-xs text-texto-suave">Modalidad</dt><dd className="font-semibold">{o.modalidad.nombre}</dd></div>
        <div><dt className="text-xs text-texto-suave">Etapa</dt><dd className="font-semibold">{o.etapa}</dd></div>
        <div><dt className="text-xs text-texto-suave">Entrega prometida</dt><dd className="font-semibold">{fecha(o.entrega_prometida)}</dd></div>
        <div><dt className="text-xs text-texto-suave">Riesgo</dt><dd><InsigniaRiesgo riesgo={o.riesgo} /></dd></div>
      </dl>

      {o.cancelada_at && (
        <div className="mb-4 rounded-control border border-borde bg-neutro-fondo px-3 py-2 text-sm text-neutro">
          Orden cancelada el {fecha(o.cancelada_at)}. No avanza más; el detalle está en su caso de cancelación.
        </div>
      )}

      {p.aceptar_terminos && pestana !== 'terminos' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-control border border-aviso bg-aviso-fondo px-3 py-2 text-sm text-aviso">
          Falta tu aceptación de los términos TRADE PROTECT de esta orden.
          <Boton tamano="sm" variante="secundario" onClick={() => setPestana('terminos')}>Revisar términos</Boton>
        </div>
      )}

      <Pestanas opciones={pestanas} activa={pestana} alCambiar={setPestana} />
      {pestana === 'resumen' && <Resumen o={o} alNuevoCaso={() => setModal({ tipo: 'caso' })} alCalificar={() => setModal({ tipo: 'calificar' })} />}
      {pestana === 'costeo' && <Costeo c={o.costeo} cantidad={o.cantidad} />}
      {pestana === 'produccion' && <Produccion o={o} alSubir={e.subirEvidencia} />}
      {pestana === 'documentos' && <Documentos documentos={o.documentos} alAbrir={e.abrirDocumento} alVerEvidencias={() => setPestana('produccion')} />}
      {pestana === 'pagos' && <Pagos o={o} alRegistrarAnticipo={() => setModal({ tipo: 'anticipo' })} alRegistrarSaldo={() => setModal({ tipo: 'saldo' })} alResolverSaldo={(accion) => setModal({ tipo: `saldo-${accion}` })} />}
      {pestana === 'terminos' && <Terminos o={o} alAceptar={e.aceptarTerminos} />}
      {pestana === 'historial' && <Historial o={o} />}

      <ConfirmarAccion abierto={modal?.tipo === 'hito'} titulo="Marcar hito" cargando={marcando} alConfirmar={marcar} alCerrar={cerrar}
        mensaje={p.hito_siguiente ? `Se registrará «${p.hito_siguiente.nombre}» con la fecha de hoy y se avisará a las partes.` : ''} textoConfirmar="Marcar hito" />
      <ModalNuevoCaso abierto={modal?.tipo === 'caso'} ordenFija={{ id: o.id, codigo: o.codigo, producto: o.producto.nombre, cantidad: o.cantidad, tipos: p.casos }} alCerrar={cerrar}
        alCreado={(idCaso) => (rutaCasos ? navegar(`${rutaCasos}/${idCaso}`) : e.exp.recargar())} />
      <ModalSaldo abierto={modal?.tipo === 'saldo'} saldo={o.pagos?.saldo} alEnviar={e.registrarSaldo} alCerrar={cerrar} />
      <ConfirmarAccion abierto={modal?.tipo === 'saldo-confirmar'} titulo="Confirmar el pago del saldo" textoConfirmar="Confirmar" cargando={marcando} alCerrar={cerrar}
        mensaje={o.pagos?.por_confirmar ? `Confirma que ${monto(o.pagos.por_confirmar.monto)} llegaron a la cuenta de JCB con la operación ${o.pagos.por_confirmar.referencia}.` : ''}
        alConfirmar={async () => { setMarcando(true); await e.resolverSaldo('confirmar'); setMarcando(false); cerrar() }} />
      <ModalTexto abierto={modal?.tipo === 'saldo-devolver'} titulo="Devolver el pago del saldo" etiqueta="Motivo" maximo={300} textoBoton="Devolver a Finanzas"
        ayuda="El pago se borra de la orden y Finanzas lo registra de nuevo con el dato correcto." alEnviar={(motivo) => e.resolverSaldo('devolver', motivo)} alCerrar={cerrar} />
      <ModalCalificar abierto={modal?.tipo === 'calificar'} fabricante={o.fabricante.razon_social} alEnviar={e.calificar} alCerrar={cerrar} />
      <ModalRegistrarAnticipo abierto={modal?.tipo === 'anticipo'} ordenFija={o.id} alCerrar={cerrar} alEnviar={e.registrarAnticipo}
        ordenes={[{ id: o.id, codigo: o.codigo, producto: o.producto.nombre, total: o.montos.total_comprador, sugerido: o.anticipo_sugerido, porcentaje: o.porcentaje_anticipo }]} />
    </div>
  )
}
