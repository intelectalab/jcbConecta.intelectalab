import { AlertTriangle, ImageOff, Package, Send, ShoppingCart, Trash2, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { NombreEmpresa, NombreProducto } from '../../components/vida/Enlaces'
import useCarrito from '../../hooks/useCarrito'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { hoy, monto } from '../../utils/formato'

const FILTROS = [
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (i) => i.fabricante },
  { clave: 'categoria', etiqueta: 'Categoría', todos: 'Todas las categorías', valor: (i) => i.categoria },
]
const TARJETAS = [
  { clave: 'listos', prueba: (i) => !i.motivo },
  { clave: 'revisar', prueba: (i) => Boolean(i.motivo) },
  { clave: 'estimado', prueba: (i) => i.estimado != null, suma: (i) => i.estimado },
]
const TEXTO = (i) => [i.producto, i.fabricante, i.indicaciones]

/** Un producto del carrito. La cantidad se guarda al salir del campo; si no cumple, se avisa y se conserva la anterior. */
function Item({ i, elegido, alElegir, carrito, error }) {
  const [cantidad, setCantidad] = useState(i.cantidad)
  const [indicaciones, setIndicaciones] = useState(i.indicaciones ?? '')
  const [aviso, setAviso] = useState(null)
  const guardar = async (datos) => setAviso(await carrito.cambiar(i.id, datos))
  const porTallas = i.variantes.length > 0
  return (
    <li className="grid grid-cols-[auto_1fr] gap-3 py-4 sm:grid-cols-[auto_auto_1fr_auto] sm:items-start">
      <input type="checkbox" className="mt-1 size-4" checked={elegido} disabled={Boolean(i.motivo)} onChange={(e) => alElegir(e.target.checked)} aria-label={`Incluir ${i.producto}`} />
      {i.imagen ? <img src={i.imagen} alt="" className="size-20 rounded-control object-cover" />
        : <span className="flex size-20 items-center justify-center rounded-control bg-superficie-alt"><ImageOff className="size-5 text-texto-suave" aria-hidden /></span>}
      <div className="col-span-2 min-w-0 text-sm sm:col-span-1">
        <div className="font-semibold"><NombreProducto id={i.motivo === null ? i.producto_id : null}>{i.producto}</NombreProducto></div>
        <div className="text-xs text-texto-suave"><NombreEmpresa tipo="fabricante" id={i.fabricante_id}>{i.fabricante}</NombreEmpresa> · mínimo {i.pedido_minimo.toLocaleString('es-PE')} u.</div>
        <div className="mt-2 grid gap-2 sm:grid-cols-[8rem_1fr]">
          {porTallas ? (
            <div><div className="text-xs text-texto-suave">Cantidad por tallas</div><b>{i.cantidad.toLocaleString('es-PE')} u.</b></div>
          ) : (
            <Campo aria-label={`Cantidad de ${i.producto}`} type="number" min={i.pedido_minimo} value={cantidad} onChange={(e) => setCantidad(e.target.value)}
              onBlur={() => Number(cantidad) !== i.cantidad && guardar({ cantidad: Number(cantidad) || 0 })} />
          )}
          <Campo aria-label={`Indicaciones para ${i.producto}`} placeholder="Indicaciones para el fabricante" maxLength={1000} value={indicaciones} onChange={(e) => setIndicaciones(e.target.value)}
            onBlur={() => indicaciones !== (i.indicaciones ?? '') && guardar({ indicaciones })} />
        </div>
        {porTallas && <p className="mt-1 text-xs text-texto-suave">{i.variantes.map((v) => `${v.color} ${v.talla}: ${v.cantidad}`).join(' · ')}. Para cambiarlas, agrega de nuevo el producto desde su ficha.</p>}
        <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={i.solicita_muestra} onChange={(e) => guardar({ solicita_muestra: e.target.checked })} />Quiero una muestra antes de producir</label>
        {(aviso || error || i.motivo) && <p className="mt-2 flex items-center gap-1 text-xs text-peligro" role="alert"><AlertTriangle className="size-3.5 shrink-0" aria-hidden />{aviso ?? error ?? i.motivo}</p>}
      </div>
      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:flex-col sm:items-end">
        <div className="text-right text-sm">{i.estimado != null ? <><b>{monto(i.estimado)}</b><div className="text-xs text-texto-suave">{monto(i.precio)} por unidad</div></> : <Insignia tono="aviso">Por revisar</Insignia>}</div>
        <Boton variante="fantasma" tamano="sm" icono={Trash2} onClick={() => carrito.quitar(i.id)} aria-label={`Quitar ${i.producto}`}>Quitar</Boton>
      </div>
    </li>
  )
}

/** Mi carrito (V7): no es una compra. Al enviarlo, cada producto sale como una solicitud de cotización a su fabricante. */
export default function Carrito() {
  const carrito = useCarrito()
  const d = carrito.lista.datos
  const [fuera, setFuera] = useState([]) // productos que el comprador dejó para después
  const [comun, setComun] = useState({ incoterm: '', fecha_requerida: '', especificaciones: '' })
  const [resultado, setResultado] = useState({ errores: {} })
  const [enviando, setEnviando] = useState(false)
  const f = useFiltrosLista(d?.items, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave, valor) => ({ valor: d ? valor : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const elegidos = (d?.items ?? []).filter((i) => !i.motivo && !fuera.includes(i.id))
  const fabricantes = new Set(elegidos.map((i) => i.fabricante_id)).size
  const total = elegidos.reduce((s, i) => s + (i.estimado ?? 0), 0)
  const excede = d?.disponibles != null && elegidos.length > d.disponibles
  const cambiar = (k) => (e) => setComun((x) => ({ ...x, [k]: e.target.value }))
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    setResultado(await carrito.enviar({ items: elegidos.map((i) => i.id), incoterm: comun.incoterm || null, fecha_requerida: comun.fecha_requerida || null, especificaciones: comun.especificaciones || null }))
    setEnviando(false)
  }

  return (
    <div>
      <EncabezadoPagina titulo="Mi carrito" descripcion="Reúne los productos que te interesan y pide sus cotizaciones de una vez. Todavía no compras nada: cada fabricante te responde con su precio y plazo."
        acciones={<BotonActualizar alActualizar={carrito.lista.recargar} cargando={carrito.lista.cargando} />} />
      {carrito.lista.error && <MensajeError mensaje={carrito.lista.error} alReintentar={carrito.lista.recargar} />}
      {!d ? !carrito.lista.error && <Cargando /> : d.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-tarjeta border border-dashed border-borde bg-superficie px-4 py-12 text-center">
          <ShoppingCart className="size-10 text-acento" aria-hidden />
          <b>Tu carrito está vacío</b>
          <p className="max-w-sm text-sm text-texto-suave">Abre un producto del catálogo, escribe la cantidad y pulsa «Agregar al carrito».</p>
          <Link to="/catalogo" className="text-sm font-medium text-acento-fuerte underline underline-offset-2">Ir al catálogo</Link>
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <TarjetaIndicador etiqueta="Listos para enviar" icono={Package} detalle="Cumplen el pedido mínimo" {...tarjeta('listos', f.conteos.listos)} />
            <TarjetaIndicador etiqueta="Por revisar" icono={AlertTriangle} detalle="Cambiaron en el catálogo" {...tarjeta('revisar', f.conteos.revisar)} />
            <TarjetaIndicador etiqueta="Estimado" icono={Wallet} detalle="A precio de catálogo, sin impuestos ni envío" {...tarjeta('estimado', monto(f.conteos.estimado))} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar producto o fabricante" />
          <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
            <Tarjeta titulo={`Productos (${d.items.length})`}>
              {f.filtrados.length === 0 ? <p className="py-6 text-center text-sm text-texto-suave">Ningún producto coincide con los filtros.</p> : (
                <ul className="divide-y divide-borde">
                  {f.filtrados.map((i) => <Item key={`${i.id}-${i.cantidad}-${i.indicaciones}`} i={i} carrito={carrito} elegido={!i.motivo && !fuera.includes(i.id)} error={resultado.errores[`items.${i.id}`]}
                    alElegir={(v) => setFuera((x) => (v ? x.filter((n) => n !== i.id) : [...x, i.id]))} />)}
                </ul>
              )}
            </Tarjeta>
            <form onSubmit={enviar} className="flex flex-col gap-3 rounded-tarjeta border border-borde bg-superficie p-4 lg:sticky lg:top-0">
              <b>Pedir cotizaciones</b>
              <Campo etiqueta="Entrega (Incoterm)" opciones={[{ value: '', label: 'Por definir' }, ...d.incoterms]} value={comun.incoterm} onChange={cambiar('incoterm')} error={resultado.errores.incoterm} />
              <Campo etiqueta="Fecha en que lo necesitas" type="date" min={hoy()} value={comun.fecha_requerida} onChange={cambiar('fecha_requerida')} error={resultado.errores.fecha_requerida} />
              <Campo etiqueta="Para todos los fabricantes" como="textarea" rows={3} maxLength={2000} placeholder="Ej.: etiqueta con marca propia, empaque individual" value={comun.especificaciones} onChange={cambiar('especificaciones')} error={resultado.errores.especificaciones} />
              <dl className="grid grid-cols-[1fr_auto] gap-1 rounded-control bg-superficie-alt p-3 text-sm">
                <dt className="text-texto-suave">Cotizaciones</dt><dd className="text-right font-semibold">{elegidos.length}</dd>
                <dt className="text-texto-suave">Fabricantes</dt><dd className="text-right font-semibold">{fabricantes}</dd>
                <dt className="text-texto-suave">Estimado</dt><dd className="text-right font-semibold">{monto(total)}</dd>
              </dl>
              <p className={`text-xs ${excede ? 'text-peligro' : 'text-texto-suave'}`}>
                {d.limite == null ? `Tu plan ${d.plan} no tiene límite de cotizaciones.` : `Tu plan ${d.plan} permite ${d.limite} al mes y te quedan ${d.disponibles}.`}
                {excede && ' Desmarca productos o mejora tu membresía.'}
              </p>
              {resultado.mensaje && <p className="text-sm text-peligro" role="alert">{resultado.mensaje}</p>}
              <Boton type="submit" icono={Send} cargando={enviando} disabled={!elegidos.length || excede}>{elegidos.length === 1 ? 'Pedir 1 cotización' : `Pedir ${elegidos.length} cotizaciones`}</Boton>
            </form>
          </div>
        </>
      )}
    </div>
  )
}
