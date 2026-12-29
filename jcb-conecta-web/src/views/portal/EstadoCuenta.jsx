import { AlertCircle, Clock, Download, FileText, Printer, Wallet } from 'lucide-react'
import { useMemo } from 'react'
import toast from 'react-hot-toast'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useEstadoCuenta } from '../../hooks/useLogistica'
import { ANTICIPO } from '../../utils/estados'
import { exportarExcel } from '../../utils/exportarExcel'
import { fecha, mes, monto } from '../../utils/formato'

/* Tipo de movimiento. La API no envía el tipo: se toma del inicio del concepto que arma EstadoCuentaService. */
const TIPO = { ORDEN: 'Orden', ANTICIPO: 'Anticipo', PAGO_SALDO: 'Pago del saldo' }
const tipo = (m) => (m.concepto.startsWith('Anticipo ') ? TIPO.ANTICIPO : m.concepto.startsWith('Pago del saldo') ? TIPO.PAGO_SALDO : TIPO.ORDEN)
const mesMov = (m) => m.fecha?.slice(0, 7)

/* Filtros y tarjetas dinámicas: la API envía todos los movimientos de la cuenta. */
const TARJETAS = [
  { clave: 'ordenes', prueba: (m) => tipo(m) === TIPO.ORDEN, suma: (m) => m.cargo },
  { clave: 'ordenes_n', prueba: (m) => tipo(m) === TIPO.ORDEN && !m.no_suma },
  { clave: 'abonos', prueba: (m) => m.abono > 0, suma: (m) => m.abono },
  { clave: 'por_confirmar', prueba: (m) => tipo(m) === TIPO.ANTICIPO && (m.estado === ANTICIPO.PENDIENTE || m.estado === ANTICIPO.EN_VERIFICACION) },
]
const TEXTO = (m) => [m.concepto, m.estado]

/** Estado de cuenta del comprador: cargos (órdenes), abonos (anticipos válidos y pago del saldo) y saldo por pagar. */
export default function EstadoCuenta() {
  const { lista, imprimir } = useEstadoCuenta()
  const d = lista.datos
  const ind = d?.indicadores
  const filas = useMemo(() => d?.movimientos.map((m, i) => ({ ...m, id: i })), [d])
  const filtros = useMemo(() => [
    { clave: 'tipo', etiqueta: 'Tipo', todos: 'Todos los movimientos', valor: tipo, opciones: Object.values(TIPO).map((t) => ({ value: t, label: t })) },
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (m) => m.estado },
    { clave: 'mes', etiqueta: 'Mes', todos: 'Todos los meses', valor: mesMov,
      opciones: [...new Set((filas ?? []).map(mesMov).filter(Boolean))].sort().reverse().map((x) => ({ value: x, label: mes(x) })) },
  ], [filas])
  const f = useFiltrosLista(filas, { filtros, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave, conMonto = true) => ({ valor: d ? (conMonto ? monto(f.conteos[clave]) : f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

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
  ], f.filtrados).catch(() => toast.error('No se pudo exportar.'))

  return (
    <div>
      <EncabezadoPagina titulo="Estado de cuenta" descripcion="Movimientos de tus órdenes y anticipos con el saldo por pagar. Los anticipos suman cuando JCB los confirma. La columna Saldo es el saldo acumulado de la cuenta."
        acciones={<><BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />
          <Boton variante="secundario" icono={Download} disabled={!f.filtrados.length} onClick={exportar}>Exportar</Boton>
          <Boton variante="secundario" icono={Printer} disabled={!filas?.length} onClick={imprimir} title="El PDF incluye todos los movimientos">Imprimir (PDF)</Boton></>} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Saldo por pagar" icono={AlertCircle} valor={ind ? monto(ind.saldo_por_pagar) : '—'}
              detalle={ind?.saldo_a_favor > 0 ? `Saldo a favor ${monto(ind.saldo_a_favor)}` : 'De toda tu cuenta, sin filtros'} />
            <TarjetaIndicador etiqueta="Órdenes" icono={FileText} detalle={d ? `${f.conteos.ordenes_n} órdenes vigentes` : null} {...tarjeta('ordenes')} />
            <TarjetaIndicador etiqueta="Abonos" icono={Wallet} detalle="Anticipos confirmados y pagos del saldo" {...tarjeta('abonos')} />
            <TarjetaIndicador etiqueta="Anticipos por confirmar" icono={Clock} detalle="Suman cuando JCB los confirma" {...tarjeta('por_confirmar', false)} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar orden, anticipo o referencia" />
          <Tabla tabular columnas={columnas} filas={f.filtrados} cargando={lista.cargando}
            vacio={f.activos ? 'Ningún movimiento coincide con los filtros.' : 'Aún no tienes movimientos.'} />
        </>
      )}
    </div>
  )
}
