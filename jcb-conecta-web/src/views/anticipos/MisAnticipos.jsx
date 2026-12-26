import { CheckCircle2, Clock, FileClock, Plus, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import ModalRegistrarAnticipo from '../../components/anticipos/ModalRegistrarAnticipo'
import TablaAnticipos from '../../components/anticipos/TablaAnticipos'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useAnticipos from '../../hooks/useAnticipos'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { ANTICIPO } from '../../utils/estados'
import { mes, monto } from '../../utils/formato'

/* Filtros y tarjetas dinámicas: la API envía todos los anticipos del comprador. Las tarjetas suman montos. */
const mesPago = (a) => a.fecha_pago?.slice(0, 7)
const TARJETAS = [
  { clave: 'por_verificar', prueba: (a) => a.estado === ANTICIPO.PENDIENTE || a.estado === ANTICIPO.EN_VERIFICACION, suma: (a) => a.monto },
  { clave: 'confirmados', prueba: (a) => a.estado === ANTICIPO.CONFIRMADO, suma: (a) => a.monto },
  { clave: 'aplicados', prueba: (a) => a.estado === ANTICIPO.COMPROMETIDO || a.estado === ANTICIPO.APLICADO, suma: (a) => a.monto },
]
const TEXTO = (a) => [a.codigo, a.referencia, a.orden, a.orden_sugerida]

/** Mis anticipos (comprador): registra los pagos y sigue su verificación en JCB. */
export default function MisAnticipos() {
  const a = useAnticipos()
  const [registrando, setRegistrando] = useState(false)
  const d = a.lista.datos
  const filas = d?.anticipos
  const pendientes = d?.ordenes_pendientes ?? []
  const filtros = useMemo(() => [
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (x) => x.estado, opciones: (d?.estados ?? []).map((e) => ({ value: e, label: e })) },
    { clave: 'orden', etiqueta: 'Orden', todos: 'Todas las órdenes', valor: (x) => x.orden ?? x.orden_sugerida },
    { clave: 'mes', etiqueta: 'Mes de pago', todos: 'Todos los meses', valor: mesPago,
      opciones: [...new Set((filas ?? []).map(mesPago).filter(Boolean))].sort().reverse().map((m) => ({ value: m, label: mes(m) })) },
  ], [d, filas])
  const f = useFiltrosLista(filas, { filtros, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: d ? monto(f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  return (
    <div>
      <EncabezadoPagina titulo="Mis anticipos" descripcion="Registra la transferencia del anticipo. JCB la verifica y la aplica a tu orden; el dinero queda protegido por TRADE PROTECT."
        acciones={<><BotonActualizar alActualizar={a.lista.recargar} cargando={a.lista.cargando} /><Boton icono={Plus} onClick={() => setRegistrando(true)}>Registrar anticipo</Boton></>} />
      {a.lista.error ? <MensajeError mensaje={a.lista.error} alReintentar={a.lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Órdenes por pagar" icono={FileClock} valor={d ? pendientes.length : '—'}
              detalle={pendientes.length ? 'Esperan tu anticipo: usa «Registrar anticipo»' : 'Ninguna orden espera anticipo'} />
            <TarjetaIndicador etiqueta="En verificación" icono={Clock} detalle="JCB revisa tu pago" {...tarjeta('por_verificar')} />
            <TarjetaIndicador etiqueta="Confirmados" icono={Wallet} detalle="Recibidos, por aplicar a la orden" {...tarjeta('confirmados')} />
            <TarjetaIndicador etiqueta="Aplicados a tus órdenes" icono={CheckCircle2} detalle="Comprometidos o aplicados" {...tarjeta('aplicados')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar anticipo, referencia u orden" />
          <TablaAnticipos filas={f.filtrados} cargando={a.lista.cargando} alComprobante={a.verComprobante}
            vacio={f.activos ? 'Ningún anticipo coincide con los filtros.' : 'Aún no registraste anticipos.'} />
        </>
      )}
      <ModalRegistrarAnticipo abierto={registrando} ordenes={pendientes} alEnviar={a.registrar} alCerrar={() => setRegistrando(false)} />
    </div>
  )
}
