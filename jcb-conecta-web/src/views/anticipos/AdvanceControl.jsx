import { CheckCircle2, Clock, Link2, Wallet } from 'lucide-react'
import { useState } from 'react'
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
import { useAdvanceControl } from '../../hooks/useAnticipos'
import { mes, monto } from '../../utils/formato'

const MENSAJES = {
  verificar: 'Confirma que revisaste el pago en el banco y coincide con el comprobante. Después lo confirma otra persona con nivel «Aprobar».',
  confirmar: 'Confirma que el dinero se recibió. El anticipo queda disponible para vincularlo a una orden.',
  reembolsar: 'El anticipo se marcará como reembolsado al comprador. Esta acción no se puede deshacer.',
  cerrar_aplicado: 'El anticipo aplicado se cerrará.',
  cerrar_reembolsado: 'El anticipo reembolsado se cerrará.',
}

/* Filtros y tarjetas dinámicas: la API los aplica sobre todos los anticipos y suma los montos con las reglas de sus indicadores. */
const LISTA = {
  filtros: [
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados' },
    { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores' },
    { clave: 'orden', etiqueta: 'Orden', todos: 'Con y sin orden',
      opciones: [{ value: 'sin', label: 'Sin orden vinculada' }, { value: 'con', label: 'Vinculados a una orden' }] },
    { clave: 'mes', etiqueta: 'Mes de pago', todos: 'Todos los meses', rotulo: mes, alReves: true },
  ],
  tarjetas: ['por_verificar', 'por_verificar_n', 'disponibles', 'comprometidos', 'aplicados'],
}

/** ADVANCE CONTROL (JCB): verificación, confirmación, vínculo con la orden, reembolso y cierre de anticipos. */
export default function AdvanceControl() {
  const a = useAdvanceControl(LISTA)
  const [vinculando, setVinculando] = useState(null)
  const [confirmando, setConfirmando] = useState(null) // { anticipo, accion, etiqueta }
  const [observando, setObservando] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const d = a.lista.datos
  // Los estados van en el orden del proceso.
  const f = { ...a.lista.f, filtros: a.lista.f.filtros.map((x) => (x.clave === 'estado' ? { ...x, opciones: (d?.estados ?? []).map((e) => ({ value: e, label: e })) } : x)) }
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
          <TablaAnticipos jcb filas={d?.anticipos} cargando={a.lista.cargando} paginacion={a.lista.paginacion} alCambiarPagina={a.lista.irAPagina} alAccion={alAccion} alComprobante={a.verComprobante}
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
