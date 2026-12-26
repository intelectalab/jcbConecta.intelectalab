import { fecha, fechaHora, monto } from '../../../utils/formato'
import EstimadoImpuestos from '../../impuestos/EstimadoImpuestos'
import Boton from '../../common/Boton'
import Insignia from '../../common/Insignia'
import Tabla from '../../common/Tabla'
import Tarjeta from '../../common/Tarjeta'

/** Pestaña Pagos: cronograma del comprador (anticipo según la condición de pago y saldo contra despacho). */
export default function Pagos({ o, alRegistrarAnticipo, alRegistrarSaldo, alResolverSaldo }) {
  const columnas = [
    { clave: 'concepto', titulo: 'Concepto', render: (f) => <><b>{f.concepto}</b>{f.detalle && <div className="text-xs text-texto-suave">{f.detalle}</div>}</> },
    { clave: 'vence', titulo: 'Vence', render: (f) => fecha(f.vence) },
    { clave: 'monto', titulo: 'Monto', className: 'text-right', render: (f) => monto(f.monto) },
    { clave: 'estado', titulo: 'Estado', render: (f) => <Insignia>{f.estado}</Insignia> },
  ]
  const s = o.pagos.por_confirmar
  return (
    <div className="flex flex-col gap-4">
    <Tarjeta titulo="Cronograma de pagos" acciones={<>
      {o.permisos.registrar_anticipo && <Boton tamano="sm" onClick={alRegistrarAnticipo}>Registrar anticipo</Boton>}
      {o.permisos.registrar_saldo && <Boton tamano="sm" onClick={alRegistrarSaldo}>Registrar pago del saldo</Boton>}
    </>}>
      {s && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-info-fondo p-3 text-sm text-info">
          <span><b>Saldo de {monto(s.monto)} por confirmar.</b> Operación {s.referencia}, registrada por {s.registrado_por ?? '—'} ({fechaHora(s.fecha)}).{!o.permisos.confirmar_saldo && ' Lo confirma otra persona con nivel «Aprobar» en ADVANCE CONTROL.'}</span>
          {o.permisos.confirmar_saldo && <span className="flex gap-2"><Boton tamano="sm" variante="secundario" onClick={() => alResolverSaldo('devolver')}>Devolver</Boton><Boton tamano="sm" onClick={() => alResolverSaldo('confirmar')}>Confirmar</Boton></span>}
        </div>
      )}
      <Tabla columnas={columnas} filas={o.pagos.filas} claveFila="concepto" />
      <p className="mt-3 text-xs text-texto-suave">
        Total de la orden {monto(o.montos.total_comprador)} · cubierto por anticipo {monto(o.pagos.cubierto)} · pendiente {monto(o.pagos.pendiente)}{o.pagos.a_favor > 0 && ` · a favor del comprador ${monto(o.pagos.a_favor)}`}.
        Un anticipo se aplica a una sola orden. La mercadería no sale ni se entrega con saldo pendiente.
      </p>
    </Tarjeta>
    {o.impuestos && <Tarjeta titulo="Impuestos estimados"><EstimadoImpuestos d={o.impuestos} /></Tarjeta>}
    </div>
  )
}
