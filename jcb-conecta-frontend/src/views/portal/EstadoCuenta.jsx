import { AlertCircle, Download, FileText, Printer, Wallet } from 'lucide-react'
import toast from 'react-hot-toast'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { useEstadoCuenta } from '../../hooks/useLogistica'
import { exportarExcel } from '../../utils/exportarExcel'
import { fecha, monto } from '../../utils/formato'

/** Estado de cuenta del comprador: cargos (órdenes), abonos (anticipos válidos y pago del saldo) y saldo por pagar. */
export default function EstadoCuenta() {
  const { lista, imprimir } = useEstadoCuenta()
  const d = lista.datos
  const ind = d?.indicadores
  const filas = d?.movimientos.map((m, i) => ({ ...m, id: i })) ?? []

  const columnas = [
    { clave: 'fecha', titulo: 'Fecha', render: (m) => fecha(m.fecha) },
    { clave: 'concepto', titulo: 'Concepto' },
    { clave: 'estado', titulo: 'Estado', render: (m) => <><Insignia>{m.estado}</Insignia>{m.no_suma && <div className="mt-1 text-xs text-texto-suave">No suma al saldo</div>}</> },
    { clave: 'cargo', titulo: 'Cargo', className: 'whitespace-nowrap text-right', render: (m) => (m.cargo ? monto(m.cargo) : '') },
    { clave: 'abono', titulo: 'Abono', className: 'whitespace-nowrap text-right', render: (m) => (m.abono ? monto(m.abono) : '') },
    { clave: 'saldo', titulo: 'Saldo', className: 'whitespace-nowrap text-right', render: (m) => <b>{monto(m.saldo)}</b> },
  ]

  const exportar = () => exportarExcel('Estado de cuenta', 'Estado de cuenta', [
    { titulo: 'Fecha', valor: (m) => m.fecha }, { titulo: 'Concepto', valor: (m) => m.concepto, ancho: 44 },
    { titulo: 'Estado', valor: (m) => m.estado + (m.no_suma ? ' (no suma)' : ''), ancho: 24 },
    { titulo: 'Cargo US$', valor: (m) => m.cargo || null }, { titulo: 'Abono US$', valor: (m) => m.abono || null }, { titulo: 'Saldo US$', valor: (m) => m.saldo },
  ], filas).catch(() => toast.error('No se pudo exportar.'))

  return (
    <div>
      <EncabezadoPagina titulo="Estado de cuenta" descripcion="Movimientos de tus órdenes y anticipos con el saldo por pagar. Los anticipos suman cuando JCB los confirma."
        acciones={<><BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />
          <Boton variante="secundario" icono={Download} disabled={!filas.length} onClick={exportar}>Exportar</Boton>
          <Boton variante="secundario" icono={Printer} disabled={!filas.length} onClick={imprimir}>Imprimir (PDF)</Boton></>} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <TarjetaIndicador etiqueta="Anticipos confirmados" icono={Wallet} valor={ind ? monto(ind.anticipos_confirmados) : '—'} detalle="Confirmados, comprometidos o aplicados" />
            <TarjetaIndicador etiqueta="Órdenes" icono={FileText} valor={ind ? monto(ind.ordenes) : '—'} detalle={ind ? `${ind.cantidad_ordenes} órdenes` : null} />
            <TarjetaIndicador etiqueta="Saldo por pagar" icono={AlertCircle} valor={ind ? monto(ind.saldo_por_pagar) : '—'} detalle={ind?.saldo_a_favor > 0 ? `Saldo a favor ${monto(ind.saldo_a_favor)}` : 'Pendiente de las órdenes'} />
          </div>
          <Tabla columnas={columnas} filas={filas} cargando={lista.cargando} vacio="Aún no tienes movimientos." />
        </>
      )}
    </div>
  )
}
