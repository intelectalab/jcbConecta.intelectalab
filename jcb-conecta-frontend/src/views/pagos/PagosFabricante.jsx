import { ArrowRightLeft, Handshake, HandCoins, Paperclip, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { usePagosFabricante } from '../../hooks/useLogistica'
import { fecha, monto } from '../../utils/formato'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })

/* Filtros y tarjetas dinámicas: la API envía todas las órdenes con anticipo confirmado y se filtran en el navegador.
   Las tarjetas siguen las reglas de IndicadoresService::pagosFabricante. */
const situacion = (o) => (o.saldo <= 0 ? 'pagada' : o.pagado > 0 ? 'parcial' : 'sin_pagos')
const FILTROS = [
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (o) => o.fabricante },
  { clave: 'modalidad', etiqueta: 'Modalidad', todos: 'Todas las modalidades', valor: (o) => o.modalidad,
    opciones: [{ value: 'A', label: 'Intermediación (A)' }, { value: 'B', label: 'Trading (B)' }] },
  { clave: 'situacion', etiqueta: 'Situación del pago', todos: 'Toda situación de pago', valor: situacion,
    opciones: [{ value: 'sin_pagos', label: 'Sin pagos' }, { value: 'parcial', label: 'Pago parcial' }, { value: 'pagada', label: 'Pagada por completo' }] },
  { clave: 'etapa', etiqueta: 'Etapa', todos: 'Todas las etapas', valor: (o) => o.etapa },
]
const TARJETAS = [
  { clave: 'saldo', prueba: (o) => o.saldo > 0, suma: (o) => o.saldo },
  { clave: 'con_saldo', prueba: (o) => o.saldo > 0 },
  { clave: 'pagado', prueba: (o) => o.pagado > 0, suma: (o) => o.pagado },
  { clave: 'ordenes_b', prueba: (o) => o.modalidad === 'B' },
  { clave: 'ordenes_a', prueba: (o) => o.modalidad === 'A' },
]
const TEXTO = (o) => [o.codigo, o.fabricante, o.etapa]

/** Pagos al fabricante y registro económico (JCB): JCB paga el valor de la mercadería en ambas modalidades (P-02). */
export default function PagosFabricante() {
  const { lista, detalle, registrar, verComprobante } = usePagosFabricante()
  const [orden, setOrden] = useState(null)
  const f = useFiltrosLista(lista.datos?.ordenes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const listo = Boolean(lista.datos)
  const tarjeta = (clave, formato = (v) => v) => ({ valor: listo ? formato(f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <><b className="whitespace-nowrap">{o.codigo}</b><div className="text-xs text-texto-suave">{o.etapa}</div></> },
    { clave: 'fabricante', titulo: 'Fabricante' },
    { clave: 'modalidad', titulo: 'Modalidad', render: (o) => <Insignia tono={o.modalidad === 'A' ? 'info' : 'aviso'}>{o.modalidad_nombre}</Insignia> },
    { clave: 'valor', titulo: 'Valor', className: 'whitespace-nowrap text-right', render: (o) => monto(o.valor) },
    { clave: 'jcb', titulo: 'Comisión / margen JCB', className: 'whitespace-nowrap text-right', render: (o) => monto(o.monto_jcb) },
    { clave: 'pagado', titulo: 'Pagado', className: 'whitespace-nowrap text-right', render: (o) => monto(o.pagado) },
    { clave: 'saldo', titulo: 'Saldo', className: 'whitespace-nowrap text-right', render: (o) => <b>{monto(o.saldo)}</b> },
    { clave: 'accion', titulo: '', className: 'text-right', render: (o) => <Boton tamano="sm" variante="secundario" onClick={() => setOrden(o.id)}>Ver / pagar</Boton> },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Pagos y registro económico" descripcion="Pago al fabricante por orden, con comprobante y saldo, y el registro económico según la modalidad de cada operación."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Saldo por pagar" icono={HandCoins} detalle={listo ? `${f.conteos.con_saldo} órdenes con saldo` : null} {...tarjeta('saldo', monto)} />
            <TarjetaIndicador etiqueta="Pagado a fabricantes" icono={Wallet} detalle="Órdenes con al menos un pago" {...tarjeta('pagado', monto)} />
            <TarjetaIndicador etiqueta="Órdenes en trading (B)" icono={ArrowRightLeft} detalle="JCB compra y vende" {...tarjeta('ordenes_b')} />
            <TarjetaIndicador etiqueta="Órdenes en intermediación (A)" icono={Handshake} detalle="JCB cobra comisión" {...tarjeta('ordenes_a')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar orden o fabricante" />
          <Tabla columnas={columnas} filas={f.filtrados} cargando={lista.cargando}
            vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes con anticipo confirmado.'} />
        </>
      )}
      <ModalPagos id={orden} alCerrar={() => setOrden(null)} alCargar={detalle} alVerComprobante={verComprobante}
        alRegistrar={(v) => registrar(orden, v)} />
    </div>
  )
}

function ModalPagos({ id, alCerrar, alRegistrar, alCargar, alVerComprobante }) {
  const [d, setD] = useState(null)
  const [v, setV] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)

  const cargar = (oid) => alCargar(oid).then((r) => {
    if (!r) return
    setD(r)
    setV({ monto: r.saldo || '', fecha: hoy(), referencia: '', concepto: r.pagado > 0 ? 'Saldo contra entrega' : 'Adelanto de producción', comprobante: null })
  })

  useEffect(() => {
    setD(null)
    setErrores({})
    if (id) cargar(id)
  }, [id])

  if (!id) return null
  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alRegistrar(v)
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) await cargar(id)
  }

  return (
    <Modal abierto ancho="max-w-2xl" titulo={`Pagos y registro económico · ${d?.codigo ?? ''}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cerrar</Boton>{d?.saldo > 0 && <Boton type="submit" form="form-pago" cargando={enviando}>Registrar pago</Boton>}</>}>
      {!d ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div><div className="text-xs text-texto-suave">Modalidad</div><b>{d.modalidad_nombre}</b></div>
            <div><div className="text-xs text-texto-suave">Valor de la mercadería</div><b>{monto(d.valor)}</b></div>
            <div><div className="text-xs text-texto-suave">Saldo por pagar al fabricante</div><b>{monto(d.saldo)}</b></div>
          </div>
          <div className="rounded-control bg-superficie-alt p-3 text-sm">
            <b>Documentos exigidos en esta modalidad</b>
            <ul className="mt-1 list-disc pl-5">{d.documentos.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <section>
            <h3 className="mb-2 text-sm font-semibold">Pagos registrados</h3>
            {!d.pagos.length ? <p className="text-sm text-texto-suave">Aún no hay pagos.</p> : (
              <ul className="flex flex-col divide-y divide-borde text-sm">
                {d.pagos.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                    <div><b>{monto(p.monto)}</b> · {p.concepto}<div className="text-xs text-texto-suave">{fecha(p.fecha)} · {p.referencia}</div></div>
                    {p.comprobante && <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => alVerComprobante(p.id, p.comprobante_nombre)}>Comprobante</Boton>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          {d.saldo > 0 ? (
            <form id="form-pago" onSubmit={enviar} className="grid gap-3 sm:grid-cols-2">
              <h3 className="text-sm font-semibold sm:col-span-2">Registrar pago</h3>
              <Campo etiqueta="Importe (US$)" type="number" min="0.01" step="0.01" max={d.saldo} required value={v.monto ?? ''} onChange={cambiar('monto')} error={errores.monto} />
              <Campo etiqueta="Fecha del pago" type="date" max={hoy()} required value={v.fecha ?? ''} onChange={cambiar('fecha')} error={errores.fecha} />
              <Campo etiqueta="Comprobante u operación" required maxLength={120} placeholder="Ej.: transferencia BCP n.º" value={v.referencia ?? ''} onChange={cambiar('referencia')} error={errores.referencia} />
              <Campo etiqueta="Concepto" required maxLength={160} value={v.concepto ?? ''} onChange={cambiar('concepto')} error={errores.concepto} />
              <Campo key={d.pagos.length} className="sm:col-span-2" etiqueta="Archivo del comprobante (opcional)" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setV((x) => ({ ...x, comprobante: e.target.files?.[0] ?? null }))} error={errores.comprobante} ayuda={AYUDA_ARCHIVO.documento} />
            </form>
          ) : <p className="rounded-control bg-exito-fondo p-2 text-sm text-exito">El valor de la mercadería está pagado por completo.</p>}
        </div>
      )}
    </Modal>
  )
}
