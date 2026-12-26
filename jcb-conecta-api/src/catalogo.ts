import type { FastifyRequest } from 'fastify'
import { ajustes, type Ajustes } from './ajustes.ts'
import { enlaceFirmado } from './archivos.ts'
import { base, parecido, type Fila } from './base.ts'
import { conDescuento, miles, sinImpuesto } from './dinero.ts'
import { calificacionDe, calificaciones } from './empresas.ts'
import { hoy } from './fechas.ts'

/** Consultas y presentación del catálogo: tarjetas, ficha, recomendaciones y publicidad. */
export const PRODUCTOS = `SELECT p.id, p.nombre, p.fabricante_id, p.categoria_id, p.precio_unitario, p.precio_incluye_impuesto, p.pedido_minimo, p.video_duracion_segundos, p.estado, p.motivo_rechazo,
    c.nombre AS categoria, f.razon_social, pl.nombre AS plan, pl.nivel_recomendacion,
    (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id
  FROM productos p JOIN categorias c ON c.id = p.categoria_id JOIN fabricantes f ON f.id = p.fabricante_id AND f.deleted_at IS NULL JOIN planes pl ON pl.id = f.plan_id
  WHERE p.deleted_at IS NULL`
/** Visible en el catálogo: publicado y de un fabricante aprobado. */
export const VISIBLE = "p.estado = 'Publicado' AND f.estado = 'Aprobado'"
export const tasaImpuesto = async () => (await ajustes()).decimal('impuesto_tasa', '0')
export const imagenDe = (r: FastifyRequest, id: number | null): string | null => (id ? enlaceFirmado(r, 'imagenes', id) : null)
export const precioDe = (p: Fila, tasa: string) => sinImpuesto(p.precio_unitario, p.precio_incluye_impuesto, tasa)

export function tarjeta(r: FastifyRequest, p: Fila, tasa: string, favoritos: Set<number>, puntaje: number | null = null) {
  return {
    id: p.id, nombre: p.nombre, categoria: p.categoria, fabricante: { id: p.fabricante_id, razon_social: p.razon_social, plan: p.plan }, precio: precioDe(p, tasa), pedido_minimo: p.pedido_minimo,
    imagen: imagenDe(r, p.imagen_id), video_segundos: p.video_duracion_segundos, favorito: favoritos.has(p.id), puntaje, estado: p.estado,
  }
}
export const favoritosDe = async (compradorId: number) =>
  new Set((await base.filas('SELECT v.producto_id AS id FROM favoritos v JOIN productos p ON p.id = v.producto_id AND p.deleted_at IS NULL WHERE v.comprador_id = $1', [compradorId])).map((f) => f.id as number))

/**
 * Puntaje de recomendación, igual en catálogo, recomendados y vista previa:
 *   100 × (Wcat × afinidad + Wplan × nivel/3 + Wcal × calificación/5 + Wnov × novedad) / suma de pesos
 *   afinidad = 1 si el comprador ya cotizó esa categoría, si no 0,35. Novedad = 0,4 si alguien ya cotizó el producto, si no 1.
 */
export async function puntajes(productos: Fila[], compradorId: number): Promise<Map<number, number>> {
  const [a, cat, cot, cal] = await Promise.all([ajustes(),
    base.filas('SELECT DISTINCT p.categoria_id AS id FROM cotizaciones q JOIN productos p ON p.id = q.producto_id WHERE q.comprador_id = $1 AND q.deleted_at IS NULL', [compradorId]),
    base.filas('SELECT DISTINCT producto_id AS id FROM cotizaciones WHERE deleted_at IS NULL'), calificaciones([...new Set(productos.map((p) => p.fabricante_id as number))])])
  const w = { categoria: a.numero('peso_categoria', 40), plan: a.numero('peso_plan', 30), calificacion: a.numero('peso_calificacion', 20), reciente: a.numero('peso_reciente', 10) }
  const suma = w.categoria + w.plan + w.calificacion + w.reciente || 1
  const categorias = new Set(cat.map((f) => f.id))
  const cotizados = new Set(cot.map((f) => f.id))
  return new Map(productos.map((p) => [p.id, Math.round(100 * (w.categoria * (categorias.has(p.categoria_id) ? 1 : 0.35) + w.plan * ((p.nivel_recomendacion ?? 1) / 3)
    + w.calificacion * ((cal.get(p.fabricante_id)?.promedio ?? 0) / 5) + w.reciente * (cotizados.has(p.id) ? 0.4 : 1)) / suma)]))
}

export interface Filtros { q?: string; categoria?: number; fabricante?: number; precioMax?: number; soloFavoritos?: boolean; orden?: string }
/** Catálogo del comprador: texto (producto o fabricante), categoría, fabricante, precio máximo, favoritos y orden. */
export async function buscar(r: FastifyRequest, compradorId: number, f: Filtros) {
  const [tasa, favoritos] = await Promise.all([tasaImpuesto(), favoritosDe(compradorId)])
  let productos = await base.filas(`${PRODUCTOS} AND ${VISIBLE} AND ($1::text IS NULL OR ${parecido('p.nombre', 1)} OR ${parecido('f.razon_social', 1)})
    AND ($2::bigint IS NULL OR p.categoria_id = $2) AND ($3::bigint IS NULL OR p.fabricante_id = $3) AND ($4::bigint[] IS NULL OR p.id = ANY($4)) ORDER BY p.id`,
  [f.q ? `%${f.q}%` : null, f.categoria ?? null, f.fabricante ?? null, f.soloFavoritos ? [...favoritos] : null])
  if (f.precioMax) productos = productos.filter((p) => precioDe(p, tasa) <= f.precioMax!)
  const puntos = await puntajes(productos, compradorId)
  const recomendados = (f.orden ?? 'recomendados') === 'recomendados'
  if (recomendados) productos.sort((a, b) => puntos.get(b.id)! - puntos.get(a.id)!)
  else productos.sort((a, b) => (f.orden === 'precio_asc' ? 1 : -1) * (precioDe(a, tasa) - precioDe(b, tasa)))
  // D-13: al buscar un texto, las marcas con «Primeros resultados de búsqueda» van primero, rotuladas «Publicidad».
  const marcas = f.q && recomendados ? (await vigentes('busqueda')).map((c) => c.fabricante_id as number) : []
  const lugar = (p: Fila) => { const i = marcas.indexOf(p.fabricante_id); return i < 0 ? marcas.length : i }
  if (marcas.length) productos.sort((a, b) => lugar(a) - lugar(b))
  return productos.map((p) => ({ ...tarjeta(r, p, tasa, favoritos, puntos.get(p.id)), publicidad: marcas.includes(p.fabricante_id) }))
}
export async function recomendados(r: FastifyRequest, compradorId: number, limite?: number) {
  const [tasa, favoritos, productos] = await Promise.all([tasaImpuesto(), favoritosDe(compradorId), base.filas(`${PRODUCTOS} AND ${VISIBLE} ORDER BY p.id`)])
  const puntos = await puntajes(productos, compradorId)
  return productos.sort((a, b) => puntos.get(b.id)! - puntos.get(a.id)!).slice(0, limite).map((p) => tarjeta(r, p, tasa, favoritos, puntos.get(p.id)))
}
/** Categorías y fabricantes que tienen productos visibles. */
export async function opcionesFiltro() {
  const con = (columna: string) => `(SELECT p.${columna} FROM productos p JOIN fabricantes f ON f.id = p.fabricante_id AND f.deleted_at IS NULL WHERE p.deleted_at IS NULL AND ${VISIBLE})`
  const [categorias, fabricantes] = await Promise.all([base.filas(`SELECT id, nombre FROM categorias WHERE id IN ${con('categoria_id')} ORDER BY orden, id`),
    base.filas(`SELECT id, razon_social FROM fabricantes WHERE deleted_at IS NULL AND id IN ${con('fabricante_id')} ORDER BY razon_social, id`)])
  return { categorias, fabricantes }
}

/** Escalas referenciales de precio por volumen (parámetros en Configuración). */
export function escalas(precio: number, minimo: number, a: Ajustes): { desde: number; hasta: number | null; precio: number }[] {
  const desde2 = Math.trunc(a.numero('escala2_desde', 3)) * minimo
  const desde3 = Math.trunc(a.numero('escala3_desde', 8)) * minimo
  return [{ desde: minimo, hasta: desde2 - 1, precio }, { desde: desde2, hasta: desde3 - 1, precio: conDescuento(precio, a.decimal('escala2_descuento', '4')) },
    { desde: desde3, hasta: null, precio: conDescuento(precio, a.decimal('escala3_descuento', '8')) }]
}

/** Ficha completa. Con comprador: marca sus favoritos. */
export async function ficha(r: FastifyRequest, id: number, compradorId?: number) {
  const [p, tasa, a] = await Promise.all([
    base.una(`SELECT p.*, c.nombre AS categoria, f.razon_social, f.rubro, pl.nombre AS plan, pl.video_max_segundos FROM productos p JOIN categorias c ON c.id = p.categoria_id
      JOIN fabricantes f ON f.id = p.fabricante_id JOIN planes pl ON pl.id = f.plan_id WHERE p.id = $1`, [id]) as Promise<Fila>, tasaImpuesto(), ajustes()])
  const [imagenes, variantes, favoritos, similares, calificacion] = await Promise.all([
    base.filas('SELECT id FROM producto_imagenes WHERE producto_id = $1 AND deleted_at IS NULL ORDER BY orden, id', [id]),
    base.filas('SELECT color, talla, stock FROM producto_variantes WHERE producto_id = $1 AND deleted_at IS NULL ORDER BY id', [id]),
    compradorId ? favoritosDe(compradorId) : new Set<number>(),
    base.filas(`${PRODUCTOS} AND ${VISIBLE} AND p.categoria_id = $1 AND p.id <> $2 ORDER BY p.id LIMIT 3`, [p.categoria_id, id]), calificacionDe(p.fabricante_id)])
  const precio = precioDe(p, tasa)
  const especificaciones = Object.entries({ Composición: p.composicion, Gramaje: p.gramaje, Tejido: p.tejido, Cuidado: p.cuidado,
    'Capacidad mensual': p.capacidad_mensual ? `hasta ${miles(p.capacidad_mensual)} u.` : null, 'Tiempo de producción': p.dias_produccion ? `${p.dias_produccion} días` : null }).filter(([, v]) => v && v !== '0')
  const unicos = (k: string) => [...new Set(variantes.map((v) => v[k]))]
  const moq = p.pedido_minimo
  return {
    id, nombre: p.nombre, categoria: p.categoria, categoria_id: p.categoria_id, estado: p.estado, motivo_rechazo: p.motivo_rechazo, precio, pedido_minimo: moq, tallas: p.tallas,
    imagenes: imagenes.map((i) => ({ id: i.id, url: imagenDe(r, i.id) })), video: p.video_ruta ? { url: enlaceFirmado(r, 'videos', id), segundos: p.video_duracion_segundos } : null,
    video_max_plan: p.video_max_segundos, plan_fabricante: p.plan, favorito: favoritos.has(id),
    fabricante: { id: p.fabricante_id, razon_social: p.razon_social, rubro: p.rubro, plan: p.plan, calificacion },
    variantes: variantes.length ? { colores: unicos('color'), tallas: unicos('talla'), stock: Object.fromEntries(variantes.map((v) => [`${v.color}|${v.talla}`, v.stock])) } : null,
    escalas: escalas(precio, moq, a),
    especificaciones: especificaciones.length ? Object.fromEntries(especificaciones) : [],
    similares: similares.map((x) => tarjeta(r, x, tasa, favoritos)),
  }
}

// --- Publicidad (se contrata en «publicidad.ts»; aquí solo se muestra) ------------------------------------------

/** Contrataciones vigentes de un espacio: primero las de orden fijo y el resto al azar, una por marca. */
async function vigentes(ubicacion: 'banner' | 'categoria' | 'busqueda', categoriaId?: number): Promise<Fila[]> {
  const filas = await base.filas(`SELECT k.fabricante_id, k.categoria_id, e.cupos, f.razon_social, f.rubro, f.ciudad FROM contrataciones_publicidad k JOIN espacios_publicidad e ON e.id = k.espacio_id AND e.activo
      JOIN fabricantes f ON f.id = k.fabricante_id AND f.deleted_at IS NULL AND f.estado = 'Aprobado'
    WHERE e.ubicacion = $1 AND k.deleted_at IS NULL AND k.estado IN ('Aprobado', 'Activo') AND k.desde <= $2 AND k.hasta >= $2 AND ($1 <> 'categoria' OR k.categoria_id = $3)
    ORDER BY k.orden NULLS LAST, random()`, [ubicacion, hoy(), categoriaId ?? null])
  const vistas = new Set<number>()
  return filas.filter((f) => !vistas.has(f.fabricante_id) && vistas.add(f.fabricante_id)).slice(0, filas[0]?.cupos)
}
/** Tarjeta de marca: nombre, rubro, ciudad y la foto de un producto publicado. */
async function marca(r: FastifyRequest, c: Fila) {
  const f = (await base.una(`SELECT count(*) AS productos, (SELECT i.id FROM producto_imagenes i JOIN productos p ON p.id = i.producto_id WHERE p.fabricante_id = $1 AND p.estado = 'Publicado' AND p.deleted_at IS NULL
      AND i.deleted_at IS NULL AND ($2::bigint IS NULL OR p.categoria_id = $2) ORDER BY p.id DESC, i.orden, i.id LIMIT 1) AS imagen_id
    FROM productos WHERE fabricante_id = $1 AND estado = 'Publicado' AND deleted_at IS NULL`, [c.fabricante_id, c.categoria_id]))!
  return { id: c.fabricante_id, razon_social: c.razon_social, rubro: c.rubro, ciudad: c.ciudad, imagen: imagenDe(r, f.imagen_id), productos: f.productos }
}
/** Banner del catálogo y marca destacada de la categoría filtrada. */
export async function publicidad(r: FastifyRequest, categoriaId?: number) {
  const [banner, destacadas] = await Promise.all([vigentes('banner'), categoriaId ? vigentes('categoria', categoriaId) : []])
  return { banner: await Promise.all(banner.map((c) => marca(r, c))), categoria: destacadas[0] ? await marca(r, destacadas[0]) : null }
}
