import { conArchivos } from './archivos.ts'
import { avisarEmpresa, avisarModulo } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { empresa } from './empresas.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { paraBase } from './fechas.ts'
import { exigirSinContacto } from './filtro.ts'
import type { Archivo } from './formulario.ts'
import type { Contexto } from './ruta.ts'
import { si, type Datos } from './validar.ts'
import { duracionVideo } from './video.ts'

/** Reglas de los productos: límites del plan, edición, pausa, borrado y moderación. */
export const MAX_IMAGENES = 4
const CAMPOS = ['categoria_id', 'nombre', 'precio_unitario', 'precio_incluye_impuesto', 'pedido_minimo', 'tallas', 'composicion', 'gramaje', 'tejido', 'cuidado', 'capacidad_mensual', 'dias_produccion']
const campos = (d: Datos): Fila => Object.fromEntries(CAMPOS.filter((k) => d[k] !== undefined).map((k) => [k, k === 'precio_incluye_impuesto' ? si(d[k]) : d[k]]))
const lista = <T>(v: unknown) => Object.values((v ?? []) as object) as T[]
const minutos = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`

const planDe = async (fabricanteId: number, tx: Base = base) =>
  (await tx.una('SELECT p.nombre, p.limite_productos, p.video_max_segundos FROM fabricantes f JOIN planes p ON p.id = f.plan_id WHERE f.id = $1', [fabricanteId]))!
const cuantos = async (fabricanteId: number, tx: Base = base): Promise<number> => (await tx.una('SELECT count(*) AS n FROM productos WHERE fabricante_id = $1 AND deleted_at IS NULL', [fabricanteId]))!.n
export async function usoPlan(fabricanteId: number) {
  const [plan, productos] = await Promise.all([planDe(fabricanteId), cuantos(fabricanteId)])
  return { plan: plan.nombre, productos, limite_productos: plan.limite_productos, video_max_segundos: plan.video_max_segundos }
}
/** Producto de esa empresa; 404 si no existe o es de otra. */
export async function propio(fabricanteId: number, id: number, tx: Base = base, bloquear = false): Promise<Fila> {
  const p = await tx.una(`SELECT * FROM productos WHERE id = $1 AND fabricante_id = $2 AND deleted_at IS NULL${bloquear ? ' FOR UPDATE' : ''}`, [id, fabricanteId])
  if (!p) throw new ErrorApi(404, 'El producto no existe.')
  return p
}
const porModerar = (id: number, nombre: string) => avisarModulo('catalogo_moderacion', `Producto «${nombre}» por moderar`, `/catalogo-videos?abrir=${id}`)

/** Q2: la duración la mide el servidor; el dato del navegador solo sirve para el aviso previo en pantalla. */
async function medirVideo(fabricanteId: number, video: Archivo | undefined): Promise<number | null> {
  if (!video) return null
  const dura = await duracionVideo(video.temporal, video.mime)
  if (dura === null) throw errorValidacion({ video: 'No se pudo leer la duración del video. Exporta el archivo como MP4 e inténtalo de nuevo.' })
  const plan = await planDe(fabricanteId)
  if (plan.video_max_segundos !== null && dura > plan.video_max_segundos) {
    throw errorValidacion({ video: `Tu plan ${plan.nombre} permite videos de hasta ${minutos(plan.video_max_segundos)}. Tu video dura ${minutos(dura)}.` })
  }
  return dura
}
/** E13: los textos de la ficha los ven los compradores, y un producto publicado se actualiza sin moderación (P-30). */
async function sinContacto(d: Datos): Promise<void> {
  const textos: Record<string, unknown> = Object.fromEntries(['nombre', 'composicion', 'gramaje', 'tejido', 'cuidado', 'tallas'].map((k) => [k, d[k]]))
  lista<Fila>(d.variantes).forEach((v, i) => { textos[`variantes.${i}.color`] = v.color; textos[`variantes.${i}.talla`] = v.talla })
  await exigirSinContacto(textos)
}
/** Reemplaza las variantes (color y talla con stock). Las anteriores quedan con borrado lógico. */
async function cambiarVariantes(tx: Base, id: number, variantes: unknown): Promise<void> {
  const ahora = paraBase()
  await tx.ejecutar('UPDATE producto_variantes SET deleted_at = $2, updated_at = $2 WHERE producto_id = $1 AND deleted_at IS NULL', [id, ahora])
  for (const v of lista<Fila>(variantes)) await insertar(tx, 'producto_variantes', { producto_id: id, color: v.color, talla: v.talla, stock: Number(v.stock) })
}

export async function crearProducto(c: Contexto, fabricanteId: number, d: Datos): Promise<void> {
  const imagenes = lista<Archivo>(d.imagenes)
  const video = d.video as Archivo | undefined
  const limite = (plan: Fila, n: number) => { if (plan.limite_productos !== null && n >= plan.limite_productos) throw errorValidacion({ nombre: `Llegaste al límite de ${plan.limite_productos} productos del plan ${plan.nombre}.` }) }
  limite(await planDe(fabricanteId), await cuantos(fabricanteId))
  const dura = await medirVideo(fabricanteId, video)
  await sinContacto(d)
  const nuevo = await conArchivos((guardar) => transaccion(async (tx) => {
    // Con la empresa bloqueada, dos envíos a la vez no pasan juntos el límite del plan.
    await empresa('fabricante', fabricanteId, tx, true)
    limite(await planDe(fabricanteId, tx), await cuantos(fabricanteId, tx))
    const id = await insertar(tx, 'productos', { ...campos(d), fabricante_id: fabricanteId, estado: 'En revisión', created_by: c.usuario.id, updated_by: c.usuario.id })
    for (const [i, img] of imagenes.entries()) await insertar(tx, 'producto_imagenes', { producto_id: id, ruta: await guardar(img, `productos/${id}/imagenes`), mime: img.mime, orden: i })
    if (video) await actualizar(tx, 'productos', id, { video_ruta: await guardar(video, `productos/${id}/video`), video_mime: video.mime, video_duracion_segundos: dura })
    await cambiarVariantes(tx, id, d.variantes)
    await anotar(tx, c, `Subió el producto «${d.nombre}» (en revisión)`, 'Catálogo', ['Producto', id])
    return id
  }))
  await porModerar(nuevo, d.nombre)
}

/**
 * Edición. Cambiar precio, mínimo o datos de un producto publicado se publica de inmediato (P-30); cambiar fotos o video
 * lo devuelve a revisión, y uno rechazado vuelve a revisión al editarlo. Devuelve el estado final.
 */
export async function editarProducto(c: Contexto, fabricanteId: number, productoId: number, d: Datos): Promise<string> {
  const nuevas = lista<Archivo>(d.imagenes)
  const quitar = lista<unknown>(d.quitar_imagenes).map(Number)
  const video = d.video as Archivo | undefined
  const quitarVideo = si(d.quitar_video)
  const dura = await medirVideo(fabricanteId, video)
  await sinContacto(d)
  const estado = await conArchivos((guardar) => transaccion(async (tx) => {
    const p = await propio(fabricanteId, productoId, tx, true)
    const quedan = (await tx.una('SELECT count(*) AS n FROM producto_imagenes WHERE producto_id = $1 AND deleted_at IS NULL AND id <> ALL($2::bigint[])', [p.id, quitar]))!.n
    if (quedan + nuevas.length > MAX_IMAGENES) throw errorValidacion({ imagenes: `Un producto puede tener hasta ${MAX_IMAGENES} fotos.` })
    const ahora = paraBase()
    await tx.ejecutar('UPDATE producto_imagenes SET deleted_at = $3, updated_at = $3 WHERE producto_id = $1 AND deleted_at IS NULL AND id = ANY($2::bigint[])', [p.id, quitar, ahora])
    const orden = (await tx.una('SELECT COALESCE(max(orden), 0) + 1 AS n FROM producto_imagenes WHERE producto_id = $1 AND deleted_at IS NULL', [p.id]))!.n
    for (const [i, img] of nuevas.entries()) await insertar(tx, 'producto_imagenes', { producto_id: p.id, ruta: await guardar(img, `productos/${p.id}/imagenes`), mime: img.mime, orden: orden + i })
    const cambiaMedia = nuevas.length > 0 || quitar.length > 0 || video !== undefined || quitarVideo
    const aRevision = p.estado === 'Rechazado' || (p.estado === 'Publicado' && cambiaMedia)
    await actualizar(tx, 'productos', p.id, { ...campos(d), updated_by: c.usuario.id,
      ...(video ? { video_ruta: await guardar(video, `productos/${p.id}/video`), video_mime: video.mime, video_duracion_segundos: dura } : quitarVideo ? { video_ruta: null, video_mime: null, video_duracion_segundos: null } : {}),
      ...(aRevision ? { estado: 'En revisión', motivo_rechazo: null } : {}) })
    await cambiarVariantes(tx, p.id, d.variantes)
    await anotar(tx, c, `Editó el producto «${d.nombre}»${aRevision ? ' (vuelve a revisión)' : ''}`, 'Catálogo', ['Producto', p.id])
    return aRevision ? 'En revisión' : p.estado as string
  }))
  if (estado === 'En revisión') await porModerar(productoId, d.nombre)
  return estado
}

/** Pausar desde Publicado o En revisión; reactivar uno pausado lo devuelve a revisión. */
export async function alternarPausa(c: Contexto, fabricanteId: number, id: number): Promise<string> {
  const [estado, nombre] = await transaccion(async (tx) => {
    const p = await propio(fabricanteId, id, tx, true)
    if (p.estado === 'Rechazado') throw errorValidacion({ estado: 'Un producto rechazado no se puede pausar; edítalo para enviarlo de nuevo a revisión.' })
    const destino = p.estado === 'Pausado' ? 'En revisión' : 'Pausado'
    await actualizar(tx, 'productos', id, { estado: destino, updated_by: c.usuario.id })
    await anotar(tx, c, `${destino === 'Pausado' ? 'Pausó' : 'Reactivó'} el producto «${p.nombre}»`, 'Catálogo', ['Producto', id])
    return [destino, p.nombre as string]
  })
  if (estado === 'En revisión') await porModerar(id, nombre)
  return estado
}

/** Borrado lógico, con sus fotos y variantes en la misma fecha para que vuelvan juntas desde la papelera. */
export async function eliminarProducto(c: Contexto, fabricanteId: number, id: number): Promise<void> {
  await transaccion(async (tx) => {
    const p = await propio(fabricanteId, id, tx, true)
    const usos = (await tx.una(`SELECT EXISTS (SELECT 1 FROM ordenes WHERE producto_id = $1 AND deleted_at IS NULL) AS ordenes,
      EXISTS (SELECT 1 FROM cotizaciones WHERE producto_id = $1 AND estado IN ('Solicitada', 'Respondida') AND deleted_at IS NULL) AS cotizaciones`, [id]))!
    if (usos.ordenes) throw new ErrorApi(409, 'El producto tiene órdenes: no se puede eliminar. Puedes pausarlo.')
    if (usos.cotizaciones) throw new ErrorApi(409, 'El producto tiene cotizaciones en curso: no se puede eliminar. Puedes pausarlo.')
    const ahora = paraBase()
    await tx.ejecutar('UPDATE productos SET deleted_at = $2, updated_at = $2 WHERE id = $1', [id, ahora])
    for (const t of ['producto_imagenes', 'producto_variantes']) await tx.ejecutar(`UPDATE ${t} SET deleted_at = $2, updated_at = $2 WHERE producto_id = $1 AND deleted_at IS NULL`, [id, ahora])
    await anotar(tx, c, `Eliminó el producto «${p.nombre}»`, 'Catálogo', ['Producto', id])
  })
}

export async function moderar(c: Contexto, id: number, publicar: boolean, motivo: string | null): Promise<void> {
  const p = await transaccion(async (tx) => {
    const p = await tx.una('SELECT id, nombre, estado, fabricante_id FROM productos WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id])
    if (!p) throw new ErrorApi(404, 'El registro no existe.')
    if (p.estado !== 'En revisión') throw errorValidacion({ decision: 'Solo se moderan productos en revisión.' })
    await actualizar(tx, 'productos', id, { ...(publicar ? { estado: 'Publicado', publicado_at: paraBase(), motivo_rechazo: null } : { estado: 'Rechazado', motivo_rechazo: motivo }), updated_by: c.usuario.id })
    await anotar(tx, c, `${publicar ? 'Publicó' : 'Rechazó'} el producto «${p.nombre}»`, 'Catálogo', ['Producto', id])
    return p
  })
  await avisarEmpresa({ tipo: 'fabricante', id: p.fabricante_id }, 'novedades', `Tu producto «${p.nombre}» fue ${publicar ? 'publicado' : 'rechazado'}${motivo && !publicar ? `: ${motivo}` : '.'}`, `/mis-productos?abrir=${id}`)
}
