import { CircleDollarSign, HandCoins, Paperclip, Scale, Wallet } from 'lucide-react'
import { useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useMisPagos } from '../../hooks/useLogistica'
import { ESTADO_PAGO } from '../../utils/estados'
import { fecha, monto } from '../../utils/formato'

const conSigno = (v) => (v > 0 ? `+ ${monto(v)}` : v < 0 ? `− ${monto(-v)}` : monto(0))

/* La API envía todas las órdenes con anticipo confirmado: tarjetas y filtros se calculan en el navegador. */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado del pago', todos: 'Todo estado de pago', valor: (o) => o.estado,
    opciones: Object.values(ESTADO_PAGO).map((e) => ({ value: e, label: e })) },
  { clave: 'etapa', etiqueta: 'Etapa', todos: 'Todas las etapas', valor: (o) => o.etapa },
]
const TARJETAS = [
  { clave: 'por_cobrar', prueba: (o) => o.saldo > 0, suma: (o) => o.saldo },
  { clave: 'en_camino', prueba: (o) => o.estado === ESTADO_PAGO.APROBADO },
  { clave: 'cobrado', prueba: (o) => o.pagado > 0, suma: (o) => o.pagado },
  { clave: 'con_ajustes', prueba: (o) => o.ajustes !== 0, suma: (o) => o.ajustes },
]
const TEXTO = (o) => [o.codigo, o.orden_nacional, o.etapa]

/** Mis pagos y saldos (fabricante, F2-2): lo que JCB le paga por cada orden, con sus ajustes y comprobantes. */
export default function MisPagos() {
  const { lista, verComprobante } = useMisPagos()
  const d = lista.datos
  const [abierta, setAbierta] = useState(null)
  const f = useFiltrosLista(d?.ordenes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const listo = Boolean(d)
  const tarjeta = (clave, formato = (v) => v) => ({ valor: listo ? formato(f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => (
      <><b className="whitespace-nowrap">{o.codigo}</b><div className="text-xs text-texto-suave">{o.etapa}{o.orden_nacional ? ` · Orden de compra de JCB ${o.orden_nacional}` : ''}</div></>
    ) },
    { clave: 'valor', titulo: 'Valor de la mercadería', className: 'whitespace-nowrap text-right', render: (o) => monto(o.valor) },
    { clave: 'ajustes', titulo: 'Ajustes', className: 'whitespace-nowrap text-right', render: (o) => (o.ajustes ? conSigno(o.ajustes) : '—') },
    { clave: 'pagado', titulo: 'Cobrado', className: 'whitespace-nowrap text-right', render: (o) => monto(o.pagado) },
    { clave: 'saldo', titulo: 'Por cobrar', className: 'whitespace-nowrap text-right', render: (o) => <b>{monto(o.saldo)}</b> },
    { clave: 'estado', titulo: 'Estado', render: (o) => <Insignia>{o.estado}</Insignia> },
    { clave: 'accion', titulo: '', className: 'text-right', render: (o) => <Boton tamano="sm" variante="secundario" onClick={() => setAbierta(o)}>Detalle</Boton> },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Mis pagos y saldos"
        descripcion="JCB te paga el valor completo de la mercadería de cada orden, en uno o varios pagos. Los ajustes por diferencias, calidad o devoluciones suman o descuentan de ese valor."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por cobrar" icono={HandCoins} detalle="Saldo de tus órdenes vigentes" {...tarjeta('por_cobrar', monto)} />
            <TarjetaIndicador etiqueta="Pago en camino" icono={CircleDollarSign} detalle={listo ? `${monto(d.indicadores.en_camino)} aprobados por JCB` : null} {...tarjeta('en_camino')} />
            <TarjetaIndicador etiqueta="Cobrado" icono={Wallet} detalle="Pagos que ya recibiste" {...tarjeta('cobrado', monto)} />
            <TarjetaIndicador etiqueta="Ajustes" icono={Scale} detalle="Suman o descuentan del valor" {...tarjeta('con_ajustes', conSigno)} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar orden" />
          <Tabla columnas={columnas} filas={f.filtrados} cargando={lista.cargando}
            vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no tienes órdenes con anticipo confirmado. Los pagos empiezan desde esa etapa.'} />
        </>
      )}
      {abierta && (
        <Modal abierto ancho="max-w-xl" titulo={`Pagos de ${abierta.codigo}`} alCerrar={() => setAbierta(null)}
          pie={<Boton variante="secundario" onClick={() => setAbierta(null)}>Cerrar</Boton>}>
          <div className="flex flex-col gap-4 text-sm">
            <p>Valor {monto(abierta.valor)} {abierta.ajustes ? `${conSigno(abierta.ajustes)} de ajustes ` : ''}= <b>{monto(abierta.total)}</b>. Cobrado {monto(abierta.pagado)}; por cobrar <b>{monto(abierta.saldo)}</b>.</p>
            <section>
              <h3 className="mb-2 font-semibold">Pagos recibidos</h3>
              {!abierta.pagos.length ? <p className="text-texto-suave">Aún no hay pagos de esta orden.</p> : (
                <ul className="divide-y divide-borde">
                  {abierta.pagos.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-2 py-2">
                      <div><b className="cifra">{monto(x.monto)}</b> · {x.concepto}<div className="text-xs text-texto-suave">{fecha(x.fecha)} · {x.referencia}</div></div>
                      {x.comprobante && <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => verComprobante(x.id, x.comprobante_nombre)}>Comprobante</Boton>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {abierta.detalle_ajustes.length > 0 && (
              <section>
                <h3 className="mb-2 font-semibold">Ajustes aplicados</h3>
                <ul className="divide-y divide-borde">
                  {abierta.detalle_ajustes.map((a) => (
                    <li key={a.codigo} className="py-2"><b className="cifra">{conSigno(a.monto)}</b> · {a.motivo}<div className="text-xs text-texto-suave">{fecha(a.fecha)} · {a.detalle}</div></li>
                  ))}
                </ul>
              </section>
            )}
            <p className="text-xs text-texto-suave">¿Ves un error en un pago o un ajuste? Abre un reclamo desde la orden en «Mis órdenes».</p>
          </div>
        </Modal>
      )}
    </div>
  )
}
