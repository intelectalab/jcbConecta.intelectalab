import { CheckCircle2, Circle, FileText, PackageCheck, Percent, Receipt, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useTrading } from '../../hooks/useLogistica'
import useRutas from '../../hooks/useRutas'
import { fecha, monto } from '../../utils/formato'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'
import { NombreEmpresa, NombreOrden } from '../../components/vida/Enlaces'

const TOTAL_PASOS = 5
const vigente = (o) => !o.cancelada

/* La API envía todas las órdenes de modalidad B con anticipo confirmado: tarjetas y filtros en el navegador. */
const FILTROS = [
  { clave: 'siguiente', etiqueta: 'Siguiente paso', todos: 'Todos los pasos', valor: (o) => o.siguiente ?? (o.cancelada ? 'Cancelada' : 'Completa') },
  { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (o) => o.comprador },
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (o) => o.fabricante },
  { clave: 'duenio', etiqueta: 'Dueño de la mercadería', todos: 'Cualquier dueño', valor: (o) => o.duenio },
]
const TARJETAS = [
  { clave: 'sin_orden', prueba: (o) => vigente(o) && o.pasos_hechos === 0 },
  { clave: 'en_curso', prueba: (o) => vigente(o) && o.pasos_hechos > 0 && o.pasos_hechos < TOTAL_PASOS },
  { clave: 'completas', prueba: (o) => o.pasos_hechos === TOTAL_PASOS },
  { clave: 'margen', prueba: vigente, suma: (o) => o.margen },
]
const TEXTO = (o) => [o.codigo, o.comprador, o.fabricante, o.orden_nacional, o.factura_exportacion?.numero]

/** Compras y trading (JCB, F2-2): en la modalidad B, JCB compra al fabricante y vende al comprador, en 5 pasos. */
export default function Trading() {
  const t = useTrading()
  const { lista } = t
  const d = lista.datos
  const [abierta, setAbierta] = useState(null)
  const f = useFiltrosLista(d?.ordenes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const listo = Boolean(d)
  const tarjeta = (clave, formato = (v) => v) => ({ valor: listo ? formato(f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const orden = abierta && d?.ordenes.find((o) => o.id === abierta)

  const columnas = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <><NombreOrden id={o.id} className="whitespace-nowrap font-bold">{o.codigo}</NombreOrden><div className="text-xs text-texto-suave">{o.orden_nacional ?? 'Sin orden de compra nacional'}</div></> },
    { clave: 'partes', titulo: 'Fabricante → comprador', render: (o) => <><NombreEmpresa tipo="fabricante" id={o.fabricante_id}>{o.fabricante}</NombreEmpresa><div className="text-xs text-texto-suave"><NombreEmpresa tipo="comprador" id={o.comprador_id}>{o.comprador}</NombreEmpresa></div></> },
    { clave: 'costo', titulo: 'Costo', className: 'whitespace-nowrap text-right', render: (o) => monto(o.costo) },
    { clave: 'venta', titulo: 'Venta', className: 'whitespace-nowrap text-right', render: (o) => monto(o.venta) },
    { clave: 'margen', titulo: 'Margen', className: 'whitespace-nowrap text-right', render: (o) => (o.cancelada ? '—' : <><b>{monto(o.margen)}</b><div className="text-xs text-texto-suave">{o.margen_pct}%</div></>) },
    { clave: 'duenio', titulo: 'Dueño', render: (o) => <Insignia>{o.duenio}</Insignia> },
    { clave: 'avance', titulo: 'Avance', render: (o) => <AvanceCadena o={o} /> },
    { clave: 'accion', titulo: '', className: 'text-right', render: (o) => <Boton tamano="sm" variante="secundario" onClick={() => setAbierta(o.id)}>Ver cadena</Boton> },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Compras y trading"
        descripcion="Órdenes en modalidad B: JCB compra la mercadería al fabricante y la vende al comprador. Cada orden pasa por 5 pasos, y cada paso guarda quién lo hizo y su documento."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Sin orden de compra" icono={ShoppingCart} detalle="Emite la orden nacional al fabricante" {...tarjeta('sin_orden')} />
            <TarjetaIndicador etiqueta="Cadena en curso" icono={PackageCheck} detalle="Con pasos pendientes" {...tarjeta('en_curso')} />
            <TarjetaIndicador etiqueta="Completas" icono={Receipt} detalle="Con factura de exportación" {...tarjeta('completas')} />
            <TarjetaIndicador etiqueta="Margen de JCB" icono={Percent} detalle="Venta menos costo, órdenes vigentes" {...tarjeta('margen', monto)} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar orden, empresa o factura" />
          <Tabla columnas={columnas} filas={f.filtrados} cargando={lista.cargando}
            vacio={f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes en modalidad B con anticipo confirmado.'} />
        </>
      )}
      {orden && <ModalCadena o={orden} puedeEditar={d.puede_editar} t={t} alCerrar={() => setAbierta(null)} />}
    </div>
  )
}

function AvanceCadena({ o }) {
  return (
    <div className="w-36">
      <div className="avance-pista h-1.5 overflow-hidden rounded-full" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL_PASOS} aria-valuenow={o.pasos_hechos} aria-label="Avance de la cadena">
        <div className="h-full rounded-full bg-primario" style={{ width: `${(o.pasos_hechos / TOTAL_PASOS) * 100}%` }} />
      </div>
      <div className="mt-1 text-xs text-texto-suave">{o.cancelada ? 'Orden cancelada' : `${o.pasos_hechos}/${TOTAL_PASOS}${o.siguiente ? ` · Sigue: ${o.siguiente}` : ' · Completa'}`}</div>
    </div>
  )
}

function ModalCadena({ o, puedeEditar, t, alCerrar }) {
  const puede = useRutas()
  const editable = puedeEditar && !o.cancelada
  const hecho = (n) => o.pasos[n - 1].hecho
  return (
    <Modal abierto ancho="max-w-2xl" titulo={`Cadena de trading · ${o.codigo}`} alCerrar={alCerrar} pie={<Boton onClick={alCerrar}>Cerrar</Boton>}>
      <div className="flex flex-col gap-4 text-sm">
        <p>{o.fabricante} vende a JCB por <b>{monto(o.costo)}</b>; JCB vende a {o.comprador} por <b>{monto(o.venta)}</b>. Margen {monto(o.margen)} ({o.margen_pct}%).</p>
        {o.cancelada && <p className="rounded-control bg-superficie-alt p-2">La orden está cancelada: la cadena no avanza.</p>}
        <ol className="flex flex-col gap-3">
          {o.pasos.map((p) => (
            <li key={p.numero} className="flex gap-3">
              {p.hecho ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-exito" aria-hidden /> : <Circle className="mt-0.5 size-5 shrink-0 text-texto-suave" aria-hidden />}
              <div className="min-w-0 flex-1">
                <div className="font-medium">{p.numero}. {p.nombre}</div>
                <div className="text-xs text-texto-suave">
                  {p.hecho ? [p.fecha && fecha(p.fecha), p.por, p.detalle].filter(Boolean).join(' · ') : (p.detalle ?? 'Pendiente')}
                </div>
                {editable && !p.hecho && o.siguiente === p.nombre && (
                  <div className="mt-2">
                    <AccionPaso numero={p.numero} o={o} t={t} puedeIrAPagos={puede('/pagos-fabricante')} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
        {editable && hecho(1) && !hecho(3) && (
          <FormFactura titulo={o.factura_fabricante ? `Factura del fabricante registrada: ${o.factura_fabricante.numero}. Puedes reemplazarla.` : 'Factura del fabricante a JCB (se exige antes del paso 3)'}
            accept="application/pdf,image/jpeg,image/png,image/webp" ayuda={AYUDA_ARCHIVO.documento} boton="Guardar factura"
            alEnviar={(v) => t.registrar(o.id, 'factura-fabricante', v)} />
        )}
        {(o.factura_fabricante?.archivo || o.factura_exportacion?.archivo) && (
          <div className="flex flex-wrap gap-2">
            {o.factura_fabricante?.archivo && <Boton tamano="sm" variante="secundario" icono={FileText} onClick={() => t.verDocumento(o.id, 'fabricante', `Factura ${o.factura_fabricante.numero}`)}>Factura del fabricante</Boton>}
            {o.factura_exportacion?.archivo && <Boton tamano="sm" variante="secundario" icono={FileText} onClick={() => t.verDocumento(o.id, 'exportacion', `Factura ${o.factura_exportacion.numero}.pdf`)}>Factura de exportación</Boton>}
          </div>
        )}
      </div>
    </Modal>
  )
}

function AccionPaso({ numero, o, t, puedeIrAPagos }) {
  const [enviando, setEnviando] = useState(false)
  const accion = (paso) => async () => { setEnviando(true); await t.registrar(o.id, paso); setEnviando(false) }
  switch (numero) {
    case 1: return <Boton tamano="sm" cargando={enviando} onClick={accion('emitir')}>Emitir orden de compra nacional</Boton>
    case 2: return (
      <p className="text-xs">Se cumple solo cuando el saldo del fabricante llega a cero (falta {monto(o.saldo_fabricante)}).
        {puedeIrAPagos && <> Solicita y aprueba los pagos en <Link className="text-primario underline" to="/pagos-fabricante">Pagos y registro económico</Link>.</>}</p>
    )
    case 3: return <Boton tamano="sm" cargando={enviando} onClick={accion('propiedad')} disabled={!o.factura_fabricante}>Confirmar que la mercadería es de JCB</Boton>
    case 4: return <Boton tamano="sm" cargando={enviando} onClick={accion('inventario')}>Registrar ingreso a inventario</Boton>
    case 5: return (
      <FormFactura titulo="Factura de exportación de JCB al comprador (emitida en el facturador de JCB)" accept="application/pdf" ayuda="PDF de hasta 10 MB."
        boton="Registrar factura" alEnviar={(v) => t.registrar(o.id, 'factura-exportacion', v)} />
    )
    default: return null
  }
}

function FormFactura({ titulo, accept, ayuda, boton, alEnviar }) {
  const [v, setV] = useState({ numero: '', archivo: null })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alEnviar(v)
    setEnviando(false)
    setErrores(r.errores)
  }
  return (
    <form onSubmit={enviar} className="grid gap-3 rounded-control border border-borde p-3 sm:grid-cols-2">
      <p className="text-sm font-medium sm:col-span-2">{titulo}</p>
      <Campo etiqueta="Número de factura" required maxLength={40} placeholder="Ej.: F001-000123" value={v.numero} onChange={(e) => setV((x) => ({ ...x, numero: e.target.value }))} error={errores.numero} />
      <Campo etiqueta="Archivo" type="file" required accept={accept} onChange={(e) => setV((x) => ({ ...x, archivo: e.target.files?.[0] ?? null }))} error={errores.archivo ?? errores.paso} ayuda={ayuda} />
      <div className="sm:col-span-2"><Boton type="submit" tamano="sm" cargando={enviando}>{boton}</Boton></div>
    </form>
  )
}
