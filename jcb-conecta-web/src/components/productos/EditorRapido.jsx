import { Minus, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import useProductoPropio from '../../hooks/useProductoPropio'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { monto } from '../../utils/formato'
import { colorPrenda } from '../../utils/variantes'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Cargando from '../common/Cargando'

const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const COLORES = ['Negro', 'Blanco', 'Gris', 'Azul marino', 'Rojo', 'Beige']
const PASO = 10

/** Lista de valores con sugerencias de un toque y campo para escribir otro. */
function Opciones({ titulo, valores, sugerencias, alAgregar, alQuitar, muestra }) {
  const [nuevo, setNuevo] = useState('')
  const agregar = (v) => { const x = v.trim(); if (x && !valores.some((y) => y.toLowerCase() === x.toLowerCase())) alAgregar(x); setNuevo('') }
  const libres = sugerencias.filter((s) => !valores.some((v) => v.toLowerCase() === s.toLowerCase()))
  return (
    <div>
      <div className="mb-1.5 text-sm font-medium">{titulo}</div>
      <div className="flex flex-wrap items-center gap-1.5">
        {valores.map((v) => (
          <span key={v} className="late inline-flex items-center gap-1.5 rounded-full bg-primario py-1 pl-3 pr-1.5 text-sm text-primario-texto">
            {muestra?.(v) && <span className="size-3 rounded-full border border-white/50" style={{ background: muestra(v) }} aria-hidden />}{v}
            <button type="button" onClick={() => alQuitar(v)} aria-label={`Quitar ${v}`} className="rounded-full p-0.5 hover:bg-white/20"><X className="size-3.5" /></button>
          </span>
        ))}
        {libres.map((s) => <button key={s} type="button" onClick={() => agregar(s)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-texto-suave/50 px-2.5 py-1 text-sm text-texto-suave transition hover:border-acento hover:text-texto"><Plus className="size-3" aria-hidden />{s}</button>)}
        <input value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregar(nuevo) } }} onBlur={() => agregar(nuevo)}
          placeholder="Otro…" aria-label={`Agregar a ${titulo}`} maxLength={titulo === 'Tallas' ? 20 : 40} className="w-24 rounded-full border border-borde px-3 py-1 text-sm outline-none focus:border-acento" />
      </div>
    </div>
  )
}

/**
 * Edición del producto dentro de su propia ficha (fabricante): precio, mínimo, tallas, colores y stock.
 * Fotos, video y especificaciones siguen en «Editar producto». alGuardado recarga la ficha.
 */
export default function EditorRapido({ id, alGuardado, alCancelar }) {
  const { producto: p, error, guardar } = useProductoPropio(id)
  const [d, setD] = useState(null)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!p) return
    setD({
      precio_unitario: p.precio_unitario, pedido_minimo: p.pedido_minimo,
      colores: [...new Set(p.variantes.map((v) => v.color))], tallas: [...new Set(p.variantes.map((v) => v.talla))],
      stock: Object.fromEntries(p.variantes.map((v) => [`${v.color}|${v.talla}`, Number(v.stock)])),
    })
  }, [p])

  if (error) return <p className="text-sm text-peligro" role="alert">{error}</p>
  if (!d) return <Cargando texto="Preparando el editor…" />

  const stock = (c, t) => Number(d.stock[`${c}|${t}`]) || 0
  const poner = (c, t, v) => setD((x) => ({ ...x, stock: { ...x.stock, [`${c}|${t}`]: Math.max(0, Number(v) || 0) } }))
  const total = d.colores.reduce((s, c) => s + d.tallas.reduce((a, t) => a + stock(c, t), 0), 0)
  const agregar = (k) => (v) => setD((x) => ({ ...x, [k]: [...x[k], v] }))
  const quitar = (k) => (v) => setD((x) => ({ ...x, [k]: x[k].filter((y) => y !== v) }))
  const incompleta = (d.colores.length > 0) !== (d.tallas.length > 0)

  const enviar = async () => {
    setEnviando(true); setErrores({}); setMensaje(null)
    const variantes = d.colores.flatMap((c) => d.tallas.map((t) => ({ color: c, talla: t, stock: stock(c, t) })))
    try { await guardar({ precio_unitario: d.precio_unitario, pedido_minimo: d.pedido_minimo, variantes }); alGuardado() } catch (e) { setErrores(erroresCampos(e)); setMensaje(mensajeError(e)) } finally { setEnviando(false) }
  }

  return (
    <div className="entra flex flex-col gap-4 rounded-xl border border-acento bg-acento/8 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta={`Precio por unidad (US$, ${p.precio_incluye_impuesto ? 'con' : 'sin'} impuesto)`} type="number" min="0" step="0.01" value={d.precio_unitario} onChange={(e) => setD({ ...d, precio_unitario: e.target.value })} error={errores.precio_unitario}
          ayuda={Number(d.precio_unitario) !== Number(p.precio_unitario) ? `Antes ${monto(p.precio_unitario)}. Los compradores verán el nuevo precio al guardar.` : undefined} />
        <Campo etiqueta="Pedido mínimo (unidades)" type="number" min="1" value={d.pedido_minimo} onChange={(e) => setD({ ...d, pedido_minimo: e.target.value })} error={errores.pedido_minimo} />
      </div>
      <Opciones titulo="Colores" valores={d.colores} sugerencias={COLORES} alAgregar={agregar('colores')} alQuitar={quitar('colores')} muestra={colorPrenda} />
      <Opciones titulo="Tallas" valores={d.tallas} sugerencias={TALLAS} alAgregar={agregar('tallas')} alQuitar={quitar('tallas')} />
      {d.colores.length > 0 && d.tallas.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-sm"><span className="font-medium">Stock por color y talla</span><span><b className="cifra">{total.toLocaleString('es-PE')}</b> unidades en total</span></div>
          <div className="overflow-x-auto rounded-control border border-borde bg-superficie">
            <table className="w-full text-sm">
              <thead><tr className="text-xs text-texto-suave"><th className="px-3 py-2 text-left font-medium">Color</th>{d.tallas.map((t) => <th key={t} className="px-1 py-2 font-medium">{t}</th>)}</tr></thead>
              <tbody>{d.colores.map((c) => (
                <tr key={c} className="border-t border-borde">
                  <td className="whitespace-nowrap px-3 py-2 font-medium">{c}</td>
                  {d.tallas.map((t) => (
                    <td key={t} className="px-1 py-1.5">
                      <span className="mx-auto flex w-28 items-center rounded-control border border-borde focus-within:border-acento">
                        <button type="button" onClick={() => poner(c, t, stock(c, t) - PASO)} aria-label={`Quitar ${PASO} de ${c} ${t}`} className="p-1.5 text-texto-suave hover:text-texto"><Minus className="size-3.5" /></button>
                        <input type="number" min="0" value={stock(c, t)} onChange={(e) => poner(c, t, e.target.value)} aria-label={`Stock ${c} ${t}`} className="w-full min-w-0 bg-transparent text-center outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                        <button type="button" onClick={() => poner(c, t, stock(c, t) + PASO)} aria-label={`Sumar ${PASO} a ${c} ${t}`} className="p-1.5 text-texto-suave hover:text-texto"><Plus className="size-3.5" /></button>
                      </span>
                    </td>
                  ))}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
      {incompleta && <p className="text-sm text-aviso">Agrega al menos un color y una talla para declarar el stock.</p>}
      {mensaje && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
      <div className="flex justify-end gap-2"><Boton variante="secundario" onClick={alCancelar}>Descartar</Boton><Boton cargando={enviando} disabled={incompleta} onClick={enviar}>Guardar cambios</Boton></div>
    </div>
  )
}
