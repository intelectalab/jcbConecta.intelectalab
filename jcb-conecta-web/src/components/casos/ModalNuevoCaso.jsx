import { Banknote, CircleHelp, Clock3, Handshake, PackageMinus, PackageX, Paperclip, RotateCcw, Scissors, Shuffle, TriangleAlert, Undo2, X, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useAbrirCaso, useOpcionesCasos } from '../../hooks/useCasos'
import { ASUNTO_DEMORA, CASO_TIPO, PRIORIDADES, SOLUCION } from '../../utils/estados'
import { ACEPTA_ARCHIVO, AYUDA_ARCHIVO } from '../../utils/limitesArchivo'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Cargando from '../common/Cargando'
import EstadoVacio from '../common/EstadoVacio'
import Modal from '../common/Modal'
import ImagenProducto from '../vida/ImagenProducto'
import Opciones from '../vida/Opciones'

const TIPOS = {
  [CASO_TIPO.RECLAMO]: { icono: TriangleAlert, detalle: 'Calidad, cantidad, demoras u otro problema con la orden.' },
  [CASO_TIPO.DEVOLUCION]: { icono: Undo2, detalle: 'Devolver mercadería ya despachada o entregada.' },
  [CASO_TIPO.CANCELACION]: { icono: XCircle, detalle: 'Antes del despacho. Si la producción ya empezó, el fabricante debe aceptar y se descuenta lo pagado al taller.' },
}
/** Los asuntos de la API (D-27), dichos como los diría quien recibe la mercadería. */
const ASUNTOS = [
  { valor: 'Calidad de la mercadería', titulo: 'Llegaron con fallas', icono: Scissors }, { valor: 'Cantidad incompleta', titulo: 'Falta mercadería', icono: PackageMinus },
  { valor: 'Producto dañado', titulo: 'Llegaron dañadas', icono: PackageX }, { valor: 'Producto distinto al pedido', titulo: 'No es lo que pedí', icono: Shuffle },
  { valor: ASUNTO_DEMORA, titulo: 'Se demora', icono: Clock3 }, { valor: 'Pagos', titulo: 'Un pago', icono: Banknote }, { valor: 'Otro', titulo: 'Otra cosa', icono: CircleHelp },
]
const CON_UNIDADES = ASUNTOS.slice(0, 4).map((a) => a.valor)

/**
 * Nuevo caso (P-57). Con ordenFija ({ id, codigo, tipos }) se abre desde el expediente;
 * sin ella, se elige la orden entre las que admiten algún caso.
 * tipos: { Reclamo: null | 'motivo por el que no se puede', ... }
 */
export default function ModalNuevoCaso(props) {
  // El formulario se monta al abrir: cada apertura empieza vacía.
  return props.abierto ? <Formulario {...props} /> : null
}

function Formulario({ ordenFija, alCerrar, alCreado }) {
  const esComprador = useAuth().usuario?.empresa?.tipo === 'comprador'
  const opciones = useOpcionesCasos(!ordenFija)
  const abrir = useAbrirCaso()
  const ordenes = ordenFija ? [ordenFija] : (opciones.datos ?? [])
  const [paso, setPaso] = useState(0)
  const [ordenId, setOrdenId] = useState(ordenFija?.id ?? null)
  const [tipoElegido, setTipo] = useState(null)
  const [asunto, setAsunto] = useState(null)
  const [prioridad, setPrioridad] = useState('Media')
  const [cantidad, setCantidad] = useState(1)
  const [solucion, setSolucion] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [evidencia, setEvidencia] = useState(null)
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)

  const orden = ordenes.find((o) => o.id === (ordenId ?? (ordenes.length === 1 ? ordenes[0].id : null)))
  const tipos = orden?.tipos ?? {}
  // Lo habitual es un reclamo: queda elegido si la orden lo admite.
  const tipo = tipoElegido ?? (orden && tipos[CASO_TIPO.RECLAMO] === null ? CASO_TIPO.RECLAMO : null)
  const cancelacion = tipo === CASO_TIPO.CANCELACION
  const conUnidades = !cancelacion && CON_UNIDADES.includes(asunto)
  const conSolucion = esComprador && tipo === CASO_TIPO.RECLAMO && conUnidades
  const elegirOrden = (id) => { setOrdenId(id); setTipo(null); setCantidad(1) }

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await abrir(orden.id, { tipo, asunto: cancelacion ? null : asunto, prioridad, cantidad_afectada: conUnidades ? cantidad : null, solucion_preferida: conSolucion ? solucion : null, motivo: motivo.trim(), evidencia })
    setEnviando(false)
    setErrores(r.errores)
    if (r.errores.tipo) setPaso(0)
    if (r.ok) { alCerrar(); alCreado?.(r.id) }
  }

  return (
    <Modal abierto icono={TriangleAlert} ancho="max-w-2xl" titulo="Cuéntanos qué pasó" alCerrar={alCerrar}
      pie={<>{paso === 0 ? <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton> : <Boton variante="secundario" onClick={() => setPaso(0)}>Atrás</Boton>}
        {paso === 0 ? <Boton key="seguir" disabled={!orden || !tipo || (!cancelacion && !asunto)} onClick={() => setPaso(1)}>Seguir</Boton>
          : <Boton key="enviar" type="submit" form="nuevo-caso" cargando={enviando} disabled={motivo.trim().length < 10}>Enviar a JCB</Boton>}</>}>
      {!ordenFija && !opciones.datos ? <Cargando texto="Cargando tus órdenes…" /> : !ordenes.length ? <EstadoVacio mensaje="No tienes órdenes en las que se pueda abrir un caso." /> : paso === 0 ? (
        <div className="entra flex flex-col gap-5">
          {ordenFija ? <p className="text-sm">Orden <b>{ordenFija.codigo}</b></p> : (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">¿En qué orden?</legend>
              <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto p-0.5 sm:grid-cols-2">
                {ordenes.map((o) => (
                  <button key={o.id} type="button" aria-pressed={orden?.id === o.id} onClick={() => elegirOrden(o.id)}
                    className={`flex min-w-0 items-center gap-3 rounded-tarjeta border p-2 text-left text-sm transition hover:border-acento ${orden?.id === o.id ? 'border-acento bg-acento/10 ring-1 ring-acento' : 'border-borde'}`}>
                    <ImagenProducto src={o.imagen} nombre={o.producto} className="size-12 shrink-0 rounded-control" />
                    <span className="min-w-0"><b className="block truncate">{o.producto}</b><span className="block truncate text-xs text-texto-suave">{o.codigo} · {o.etapa}</span></span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {orden && <Opciones leyenda="¿Qué necesitas?" valor={tipo} alElegir={setTipo} opciones={Object.entries(tipos).map(([t, motivoNo]) => ({ valor: t, ...TIPOS[t], motivo: motivoNo }))} />}
          {errores.tipo && <p className="text-xs text-peligro" role="alert">{errores.tipo}</p>}
          {tipo && !cancelacion && <Opciones centrado columnas="sm:grid-cols-4" leyenda="¿Qué pasó?" valor={asunto} alElegir={setAsunto} opciones={ASUNTOS} />}
        </div>
      ) : (
        <form id="nuevo-caso" onSubmit={enviar} className="entra flex flex-col gap-4">
          <p className="text-sm text-texto-suave">{tipo}{!cancelacion && ` · ${asunto}`} · {orden.codigo}{orden.producto && ` · ${orden.producto}`}</p>
          {conUnidades && (
            <div>
              <div className="flex items-end justify-between gap-3">
                <Campo etiqueta="¿Cuántas unidades?" type="number" min="1" max={orden.cantidad} required className="w-32" value={cantidad} onChange={(e) => setCantidad(e.target.value === '' ? '' : Number(e.target.value))} error={errores.cantidad_afectada} />
                <span className="pb-2 text-sm text-texto-suave">de {orden.cantidad.toLocaleString('es-PE')}</span>
              </div>
              <input type="range" className="regla" min="1" max={orden.cantidad} value={cantidad || 1} aria-label="Unidades afectadas" onChange={(e) => setCantidad(Number(e.target.value))} style={{ '--p': `${((cantidad || 0) / orden.cantidad) * 100}%` }} />
            </div>
          )}
          <Campo como="textarea" rows={4} maxLength={2000} etiqueta="Describe el problema" value={motivo} onChange={(e) => setMotivo(e.target.value)} error={errores.motivo}
            placeholder={conUnidades ? 'Qué notaste y en qué tallas o colores' : undefined} ayuda="Al menos 10 caracteres. No incluyas datos de contacto: JCB ya tiene los tuyos." />
          <Evidencia archivo={evidencia} alElegir={setEvidencia} error={errores.evidencia} />
          {conSolucion && (
            <Opciones leyenda="¿Qué solución prefieres? (opcional)" columnas="sm:grid-cols-2" valor={solucion} alElegir={(v) => setSolucion((x) => (x === v ? null : v))}
              opciones={[{ valor: SOLUCION.REPONER, icono: RotateCcw, detalle: 'El fabricante las hace de nuevo' }, { valor: SOLUCION.DESCONTAR, icono: Handshake, detalle: 'JCB te dirá cómo se te compensa' }]} />
          )}
          <Campo className="max-w-52" etiqueta="Prioridad" opciones={PRIORIDADES} value={prioridad} onChange={(e) => setPrioridad(e.target.value)} error={errores.prioridad} />
        </form>
      )}
    </Modal>
  )
}

function Evidencia({ archivo, alElegir, error }) {
  return (
    <div>
      <div className="mb-1 text-sm font-medium">Foto, video o informe (opcional)</div>
      {archivo ? (
        <div className="flex items-center gap-3 rounded-tarjeta border border-exito/40 bg-exito-fondo p-3 text-sm"><Paperclip className="size-5 shrink-0 text-exito" aria-hidden /><span className="min-w-0 flex-1 truncate font-medium">{archivo.name}</span>
          <Boton tamano="sm" variante="fantasma" icono={X} onClick={() => alElegir(null)}>Quitar</Boton></div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-3 rounded-tarjeta border border-dashed border-acento p-3 text-sm transition focus-within:outline-2 focus-within:outline-acento hover:bg-acento/5">
          <Paperclip className="size-5 text-acento-fuerte" aria-hidden /><b>Agregar evidencia</b>
          <input type="file" accept={ACEPTA_ARCHIVO.evidencia} className="sr-only" aria-label="Evidencia" onChange={(e) => alElegir(e.target.files?.[0] ?? null)} />
        </label>
      )}
      {error ? <p className="mt-1 text-xs text-peligro" role="alert">{error}</p> : <p className="mt-1 text-xs text-texto-suave">{AYUDA_ARCHIVO.evidencia}</p>}
    </div>
  )
}
