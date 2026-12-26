import { CheckCircle2, Clock, Link2, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import ModalVincular from '../../components/anticipos/ModalVincular'
import SaldosPorConfirmar from '../../components/anticipos/SaldosPorConfirmar'
import TablaAnticipos from '../../components/anticipos/TablaAnticipos'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { ModalTexto } from '../../components/ordenes/ModalesOrden'
import useAnticipos from '../../hooks/useAnticipos'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { mes, monto } from '../../utils/formato'
import { ANTICIPO } from '../../utils/estados'

const MENSAJES = {
  verificar: 'Confirma que revisaste el pago en el banco y coincide con el comprobante. Después lo confirma otra persona con nivel «Aprobar».',
  confirmar: 'Confirma que el dinero se recibió. El anticipo queda disponible para vincularlo a una orden.',
  reembolsar: 'El anticipo se marcará como reembolsado al comprador. Esta acción no se puede deshacer.',
  cerrar_aplicado: 'El anticipo aplicado se cerrará.',
  cerrar_reembolsado: 'El anticipo reembolsado se cerrará.',
}

/* Filtros y tarjetas dinámicas: la API envía todos los anticipos y se filtran en el navegador.
   Las tarjetas suman montos con las mismas reglas que IndicadoresService::anticipos. */
const mesPago = (a) => a.fecha_pago?.slice(0, 7)
const FILTROS_BASE = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (a) => a.estado },
  { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (a) => a.comprador },
  { clave: 'orden', etiqueta: 'Orden', todos: 'Con y sin orden', valor: (a) => (a.orden ? 'con' : 'sin'),
    opciones: [{ value: 'sin', label: 'Sin orden vinculada' }, { value: 'con', label: 'Vinculados a una orden' }] },
]
const porVerificar = (a) => a.estado === ANTICIPO.PENDIENTE || a.estado === ANTICIPO.EN_VERIFICACION
const TARJETAS = [
  { clave: 'por_verificar', prueba: porVerificar, suma: (a) => a.monto },
  { clave: 'por_verificar_n', prueba: porVerificar },
  { clave: 'disponibles', prueba: (a) => a.estado === ANTICIPO.CONFIRMADO, suma: (a) => a.monto },
  { clave: 'comprometidos', prueba: (a) => a.estado === ANTICIPO.COMPROMETIDO, suma: (a) => a.monto },
  { clave: 'aplicados', prueba: (a) => a.estado === ANTICIPO.APLICADO, suma: (a) => a.monto },
]
const TEXTO = (a) => [a.codigo, a.comprador, a.referencia, a.orden, a.orden_sugerida]

/** ADVANCE CONTROL (JCB): verificación, confirmación, vínculo con la orden, reembolso y cierre de anticipos. */
export default function AdvanceControl() {
  const a = useAnticipos()
  const [vinculando, setVinculando] = useState(null)
  const [confirmando, setConfirmando] = useState(null) // { anticipo, accion, etiqueta }
  const [observando, setObservando] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const d = a.lista.datos
  const filas = d?.anticipos
  // Estados en el orden del proceso y meses de pago presentes, del más reciente al más antiguo.
  const filtros = useMemo(() => [
    { ...FILTROS_BASE[0], opciones: (d?.estados ?? []).map((e) => ({ value: e, label: e })) },
    ...FILTROS_BASE.slice(1),
    { clave: 'mes', etiqueta: 'Mes de pago', todos: 'Todos los meses', valor: mesPago,
      opciones: [...new Set((filas ?? []).map(mesPago).filter(Boolean))].sort().reverse().map((m) => ({ value: m, label: mes(m) })) },
  ], [d, filas])
  const f = useFiltrosLista(filas, { filtros, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: d ? monto(f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const alAccion = (anticipo, accion, etiqueta) => {
    if (accion === 'vincular') setVinculando(anticipo)
    else if (accion === 'observar') setObservando(anticipo)
    else setConfirmando({ anticipo, accion, etiqueta })
  }
  const confirmar = async () => {
    setEnviando(true)
    await a.accion(confirmando.anticipo.id, confirmando.accion)
    setEnviando(false)
    setConfirmando(null)
  }

  return (
    <div>
      <EncabezadoPagina titulo="ADVANCE CONTROL" descripcion="Anticipos de los compradores: Finanzas los verifica y otra persona, con nivel «Aprobar», los confirma y los vincula a una orden. Aquí también se confirma el pago del saldo de cada orden."
        acciones={<BotonActualizar alActualizar={a.lista.recargar} cargando={a.lista.cargando} />} />
      {a.lista.error ? <MensajeError mensaje={a.lista.error} alReintentar={a.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por verificar" icono={Clock} detalle={d ? `${f.conteos.por_verificar_n} anticipos sin confirmar` : 'Pendiente y En verificación'} {...tarjeta('por_verificar')} />
            <TarjetaIndicador etiqueta="Disponibles" icono={Wallet} detalle="Confirmados sin orden" {...tarjeta('disponibles')} />
            <TarjetaIndicador etiqueta="Comprometidos" icono={Link2} detalle="Vinculados a una orden" {...tarjeta('comprometidos')} />
            <TarjetaIndicador etiqueta="Aplicados" icono={CheckCircle2} detalle="Órdenes entregadas" {...tarjeta('aplicados')} />
          </div>
          <SaldosPorConfirmar saldos={d?.saldos_por_confirmar} alResolver={a.resolverSaldo} />
          <BarraFiltros f={f} placeholder="Buscar anticipo, comprador, referencia u orden" />
          <TablaAnticipos jcb filas={f.filtrados} cargando={a.lista.cargando} alAccion={alAccion} alComprobante={a.verComprobante}
            vacio={f.activos ? 'Ningún anticipo coincide con los filtros.' : 'Aún no hay anticipos registrados.'} />
        </>
      )}
      <ModalVincular anticipo={vinculando} alVincular={a.accion} alCerrar={() => setVinculando(null)} />
      <ModalTexto abierto={Boolean(observando)} titulo={`Pedir corrección de ${observando?.codigo ?? ''}`} etiqueta="Qué debe corregir el comprador" maximo={300} textoBoton="Enviar al comprador"
        ayuda="El anticipo queda «Observado» y el comprador lo registra de nuevo con el dato corregido." alEnviar={(motivo) => a.observar(observando.id, motivo)} alCerrar={() => setObservando(null)} />
      <ConfirmarAccion abierto={Boolean(confirmando)} titulo={confirmando ? `${confirmando.etiqueta} ${confirmando.anticipo.codigo}` : ''} mensaje={confirmando ? MENSAJES[confirmando.accion] : ''}
        textoConfirmar={confirmando?.etiqueta} peligro={confirmando?.accion === 'reembolsar'} cargando={enviando} alConfirmar={confirmar} alCerrar={() => setConfirmando(null)} />
    </div>
  )
}
