import { ImagePlus, Video, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { duracion } from '../../utils/formato'
import { duracionVideo } from '../../utils/video'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Cargando from '../common/Cargando'
import Modal from '../common/Modal'
import { variantesParaApi } from '../../utils/variantes'
import EditorVariantes from './EditorVariantes'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'
import { aFormData } from '../../utils/formulario'

const MAX_FOTOS = 4

/** Vista previa de una foto nueva: libera la URL temporal al quitarla o cerrar la ventana (E34). */
function VistaPreviaFoto({ archivo }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    const u = URL.createObjectURL(archivo)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [archivo])
  return url ? <img src={url} alt="" className="size-full rounded-control object-cover" /> : null
}
const VACIO = {
  nombre: '', categoria_id: '', precio_unitario: '', precio_incluye_impuesto: false, pedido_minimo: 60, tallas: '',
  composicion: '', gramaje: '', tejido: '', cuidado: '', capacidad_mensual: '', dias_produccion: '',
}

/** Subir producto (id null) o editarlo. uso: límites del plan; alCargar(id) trae el producto; alGuardar(id, FormData). */
export default function ModalProducto({ id, abierto, categorias, uso, alCerrar, alCargar, alGuardar }) {
  const [d, setD] = useState(VACIO)
  const [existentes, setExistentes] = useState([])
  const [quitar, setQuitar] = useState([])
  const [nuevas, setNuevas] = useState([])
  const [video, setVideo] = useState(null)
  const [videoActual, setVideoActual] = useState(null)
  const [quitarVideo, setQuitarVideo] = useState(false)
  const [variantes, setVariantes] = useState({ colores: '', tallas: '', stock: {} })
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [guardando, setGuardando] = useState(false)
  // El componente se monta de nuevo para cada producto (key en el padre): el estado inicial ya está limpio.
  const [cargando, setCargando] = useState(Boolean(id))

  useEffect(() => {
    if (!id) return
    alCargar(id).then((p) => {
      setD(Object.fromEntries(Object.keys(VACIO).map((k) => [k, p[k] ?? ''])))
      setExistentes(p.imagenes)
      setVideoActual(p.video ? { url: p.video, segundos: p.video_duracion_segundos } : null)
      setVariantes({
        colores: [...new Set(p.variantes.map((v) => v.color))].join(', '),
        tallas: [...new Set(p.variantes.map((v) => v.talla))].join(', '),
        stock: Object.fromEntries(p.variantes.map((v) => [`${v.color}|${v.talla}`, v.stock])),
      })
    }).catch((e) => setMensaje(mensajeError(e))).finally(() => setCargando(false))
  }, [id, alCargar])

  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const fotosTotales = existentes.filter((i) => !quitar.includes(i.id)).length + nuevas.length

  const elegirVideo = async (archivo) => {
    if (!archivo) return
    try {
      const segundos = await duracionVideo(archivo)
      if (uso.video_max_segundos != null && segundos > uso.video_max_segundos) {
        setErrores((x) => ({ ...x, video: `Tu plan ${uso.plan} permite videos de hasta ${duracion(uso.video_max_segundos)}. Tu video dura ${duracion(segundos)}.` }))
        return
      }
      setErrores((x) => ({ ...x, video: null }))
      setVideo({ archivo, segundos })
    } catch (e) { setErrores((x) => ({ ...x, video: e.message })) }
  }

  const guardar = async () => {
    setGuardando(true); setErrores({}); setMensaje(null)
    // E19: aFormData envía los vacíos (para poder borrar un campo opcional al editar) y los booleanos como 1/0.
    const fd = aFormData({ ...d, precio_incluye_impuesto: Boolean(d.precio_incluye_impuesto) })
    nuevas.forEach((f) => fd.append('imagenes[]', f))
    quitar.forEach((qid) => fd.append('quitar_imagenes[]', qid))
    if (video) { fd.append('video', video.archivo); fd.append('video_duracion_segundos', video.segundos) }
    if (id && quitarVideo && !video) fd.append('quitar_video', '1')
    variantesParaApi(variantes).forEach((v, i) => Object.entries(v).forEach(([k, val]) => fd.append(`variantes[${i}][${k}]`, val)))
    try { await alGuardar(id, fd); alCerrar() } catch (e) { setErrores(erroresCampos(e)); setMensaje(mensajeError(e)) } finally { setGuardando(false) }
  }

  const errorFotos = Object.entries(errores).find(([k]) => k.startsWith('imagenes'))?.[1]

  return (
    <Modal abierto={abierto} titulo={id ? 'Editar producto' : 'Subir producto'} alCerrar={alCerrar} ancho="max-w-3xl"
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton cargando={guardando} onClick={guardar} disabled={cargando}>{id ? 'Guardar' : 'Enviar a revisión'}</Boton></>}>
      {cargando ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Nombre del producto" value={d.nombre} onChange={set('nombre')} error={errores.nombre} />
            <Campo etiqueta="Categoría" error={errores.categoria_id}>
              <select className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={d.categoria_id} onChange={set('categoria_id')}>
                <option value="" disabled>Selecciona…</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Precio por unidad (US$)" type="number" step="0.01" min="0" value={d.precio_unitario} onChange={set('precio_unitario')} error={errores.precio_unitario} />
            <Campo etiqueta="El precio ingresado">
              <select className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={d.precio_incluye_impuesto ? '1' : '0'}
                onChange={(e) => setD({ ...d, precio_incluye_impuesto: e.target.value === '1' })}>
                <option value="0">No incluye impuesto</option><option value="1">Incluye impuesto</option>
              </select>
            </Campo>
            <Campo etiqueta="Pedido mínimo (uds)" type="number" min="1" value={d.pedido_minimo} onChange={set('pedido_minimo')} error={errores.pedido_minimo} />
            <Campo etiqueta="Tallas" placeholder="S–XL" value={d.tallas} onChange={set('tallas')} error={errores.tallas} />
          </div>
          {id && <p className="text-xs text-texto-suave">Si cambias el precio de un producto publicado, se mostrará de inmediato a los compradores. Si cambias fotos o video, vuelve a revisión de JCB.</p>}

          <section>
            <h3 className="mb-2 text-sm font-semibold">Fotos del producto (hasta {MAX_FOTOS})</h3>
            <div className="flex flex-wrap gap-2">
              {existentes.filter((i) => !quitar.includes(i.id)).map((i) => (
                <div key={i.id} className="relative size-20"><img src={i.url} alt="" className="size-full rounded-control object-cover" />
                  <button type="button" onClick={() => setQuitar([...quitar, i.id])} aria-label="Quitar foto" className="absolute -right-1 -top-1 rounded-full bg-peligro p-0.5 text-white"><X className="size-3" /></button></div>
              ))}
              {nuevas.map((f, i) => (
                <div key={`${f.name}-${f.size}-${f.lastModified}`} className="relative size-20"><VistaPreviaFoto archivo={f} />
                  <button type="button" onClick={() => setNuevas(nuevas.filter((_, k) => k !== i))} aria-label="Quitar foto" className="absolute -right-1 -top-1 rounded-full bg-peligro p-0.5 text-white"><X className="size-3" /></button></div>
              ))}
              {fotosTotales < MAX_FOTOS && (
                <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-control border border-dashed border-borde text-xs text-texto-suave hover:bg-superficie-alt">
                  <ImagePlus className="size-5" aria-hidden />{fotosTotales === 0 ? 'Principal' : 'Foto'}
                  <input type="file" accept=".jpg,.jpeg,.png,.webp" className="sr-only" onChange={(e) => { if (e.target.files[0]) setNuevas([...nuevas, e.target.files[0]]); e.target.value = '' }} />
                </label>
              )}
            </div>
            <p className="mt-1 text-xs text-texto-suave">{AYUDA_ARCHIVO.imagen} La primera es la foto principal del catálogo.</p>
            {errorFotos && <p className="text-xs text-peligro">{errorFotos}</p>}
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Video <span className="font-normal text-texto-suave">(límite de tu plan {uso.plan}: {duracion(uso.video_max_segundos)})</span></h3>
            {video ? <p className="text-sm">{video.archivo.name} · {duracion(video.segundos)} <Boton variante="fantasma" tamano="sm" onClick={() => setVideo(null)}>Quitar</Boton></p>
              : videoActual && !quitarVideo ? <p className="text-sm">Video actual · {duracion(videoActual.segundos)} <Boton variante="fantasma" tamano="sm" onClick={() => setQuitarVideo(true)}>Quitar</Boton></p> : null}
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-control border border-borde px-3 text-sm hover:bg-superficie-alt">
              <Video className="size-4" aria-hidden />{video || (videoActual && !quitarVideo) ? 'Reemplazar video' : 'Elegir video'}
              <input type="file" accept="video/mp4,video/webm" className="sr-only" onChange={(e) => { elegirVideo(e.target.files[0]); e.target.value = '' }} />
            </label>
            <p className="mt-1 text-xs text-texto-suave">{AYUDA_ARCHIVO.video}</p>
            {errores.video && <p className="text-xs text-peligro" role="alert">{errores.video}</p>}
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Variantes y disponibilidad</h3>
            <EditorVariantes valor={variantes} alCambiar={setVariantes} />
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Especificaciones técnicas</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo etiqueta="Composición" placeholder="Algodón 100 %" value={d.composicion} onChange={set('composicion')} error={errores.composicion} />
              <Campo etiqueta="Gramaje" placeholder="180 g/m²" value={d.gramaje} onChange={set('gramaje')} error={errores.gramaje} />
              <Campo etiqueta="Tejido" value={d.tejido} onChange={set('tejido')} error={errores.tejido} />
              <Campo etiqueta="Cuidado" value={d.cuidado} onChange={set('cuidado')} error={errores.cuidado} />
              <Campo etiqueta="Capacidad mensual (u.)" type="number" min="1" value={d.capacidad_mensual} onChange={set('capacidad_mensual')} error={errores.capacidad_mensual} />
              <Campo etiqueta="Tiempo de producción (días)" type="number" min="1" value={d.dias_produccion} onChange={set('dias_produccion')} error={errores.dias_produccion} />
            </div>
          </section>
          {mensaje && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
        </div>
      )}
    </Modal>
  )
}
