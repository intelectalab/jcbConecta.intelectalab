import { CheckCircle2, Clock, Link2, Wallet } from 'lucide-react'
import { useState } from 'react'
import ModalVincular from '../../components/anticipos/ModalVincular'
import TablaAnticipos from '../../components/anticipos/TablaAnticipos'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useAnticipos from '../../hooks/useAnticipos'
import { monto } from '../../utils/formato'

const MENSAJES = {
  verificar: 'El anticipo pasa a «En verificación» mientras se revisa el pago en el banco.',
  confirmar: 'Confirma que el dinero se recibió. El anticipo queda disponible para vincularlo a una orden.',
  reembolsar: 'El anticipo se marcará como reembolsado al comprador. Esta acción no se puede deshacer.',
  cerrar_aplicado: 'El anticipo aplicado se cerrará.',
  cerrar_reembolsado: 'El anticipo reembolsado se cerrará.',
}

/** ADVANCE CONTROL (JCB): verificación, confirmación, vínculo con la orden, reembolso y cierre de anticipos. */
export default function AdvanceControl() {
  const a = useAnticipos()
  const [vinculando, setVinculando] = useState(null)
  const [confirmando, setConfirmando] = useState(null) // { anticipo, accion, etiqueta }
  const [enviando, setEnviando] = useState(false)
  const ind = a.lista.datos?.indicadores

  const alAccion = (anticipo, accion, etiqueta) => (accion === 'vincular' ? setVinculando(anticipo) : setConfirmando({ anticipo, accion, etiqueta }))
  const confirmar = async () => {
    setEnviando(true)
    await a.accion(confirmando.anticipo.id, confirmando.accion)
    setEnviando(false)
    setConfirmando(null)
  }

  return (
    <div>
      <EncabezadoPagina titulo="ADVANCE CONTROL" descripcion="Anticipos de los compradores: se verifican, se confirman y se vinculan a una orden. Al entregar la orden pasan a Aplicado."
        acciones={<BotonActualizar alActualizar={a.lista.recargar} cargando={a.lista.cargando} />} />
      {a.lista.error ? <MensajeError mensaje={a.lista.error} alReintentar={a.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <TarjetaIndicador etiqueta="Por verificar" icono={Clock} valor={ind ? monto(ind.por_verificar) : '—'} detalle="Pendiente y En verificación" />
            <TarjetaIndicador etiqueta="Disponibles" icono={Wallet} valor={ind ? monto(ind.disponibles) : '—'} detalle="Confirmados sin orden" />
            <TarjetaIndicador etiqueta="Comprometidos" icono={Link2} valor={ind ? monto(ind.comprometidos) : '—'} detalle="Vinculados a una orden" />
            <TarjetaIndicador etiqueta="Aplicados" icono={CheckCircle2} valor={ind ? monto(ind.aplicados) : '—'} detalle="Órdenes entregadas" />
          </div>
          <Pestanas opciones={[{ clave: '', etiqueta: 'Todos' }, ...(a.lista.datos?.estados ?? []).map((e) => ({ clave: e, etiqueta: e }))]} activa={a.estado} alCambiar={a.setEstado} />
          <TablaAnticipos jcb filas={a.filas} cargando={a.lista.cargando} alAccion={alAccion} alComprobante={a.verComprobante}
            vacio={a.estado ? `No hay anticipos en estado «${a.estado}».` : 'Aún no hay anticipos registrados.'} />
        </>
      )}
      <ModalVincular anticipo={vinculando} alVincular={a.accion} alCerrar={() => setVinculando(null)} />
      <ConfirmarAccion abierto={Boolean(confirmando)} titulo={confirmando ? `${confirmando.etiqueta} ${confirmando.anticipo.codigo}` : ''} mensaje={confirmando ? MENSAJES[confirmando.accion] : ''}
        textoConfirmar={confirmando?.etiqueta} peligro={confirmando?.accion === 'reembolsar'} cargando={enviando} alConfirmar={confirmar} alCerrar={() => setConfirmando(null)} />
    </div>
  )
}
