import { agrupados } from '../ajustes.ts'
import { entregar, exigirFirma } from '../archivos.ts'
import { base } from '../base.ts'
import { buscar, favoritosDe, ficha, opcionesFiltro, PRODUCTOS, publicidad, recomendados, tarjeta, tasaImpuesto, VISIBLE } from '../catalogo.ts'
import { calificacionDe, calificaciones, miEmpresa } from '../empresas.ts'
import { ErrorApi } from '../errores.ts'
import { paraBase } from '../fechas.ts'
import { nivelesDe } from '../permisos.ts'
import type { Contexto, creadorDeRutas, Publico } from '../ruta.ts'
import { esInterno } from '../usuario.ts'
import { booleano, desde, entero, hasta, maximo, numerico, si, texto, uno, validar } from '../validar.ts'

const noExiste = () => new ErrorApi(404, 'El producto no existe o no está publicado.')

/** Catálogo del comprador, ficha, favoritos, recomendaciones, fabricantes verificados y entrega de fotos y videos. */
export function rutasCatalogo({ privada, publica }: ReturnType<typeof creadorDeRutas>): void {
  const comprador = async (c: Contexto) => (await miEmpresa(c, 'comprador')).id as number
  const producto = async (id: number) => {
    const p = await base.una(`SELECT p.id, p.fabricante_id, (${VISIBLE} AND f.deleted_at IS NULL) AS visible FROM productos p JOIN fabricantes f ON f.id = p.fabricante_id WHERE p.id = $1 AND p.deleted_at IS NULL`, [id])
    if (!p) throw new ErrorApi(404, 'El registro no existe.')
    return p
  }

  privada('catalogo.index', async (c) => {
    const d = await validar(c.r.query, { q: [texto, maximo(100)], categoria_id: [entero], fabricante_id: [entero], precio_max: [numerico, desde(0), hasta(1000000)], solo_favoritos: [booleano], orden: [uno(['recomendados', 'precio_asc', 'precio_desc'])] })
    const categoria = Number(d.categoria_id) || undefined
    const id = await comprador(c)
    const [productos, opciones, anuncios] = await Promise.all([
      buscar(c.r, id, { q: d.q, categoria, fabricante: Number(d.fabricante_id) || undefined, precioMax: Number(d.precio_max) || undefined, soloFavoritos: si(d.solo_favoritos), orden: d.orden ?? undefined }),
      opcionesFiltro(), publicidad(c.r, categoria)])
    return { productos, ...opciones, publicidad: anuncios }
  })
  /** Disponible para quien puede ver el producto: comprador, fabricante dueño o JCB. */
  privada('catalogo.producto', async ({ r, id, usuario, token }) => {
    const p = await producto(id)
    const e = usuario.empresa
    const niveles = await nivelesDe(usuario)
    const esPropio = e?.tipo === 'fabricante' && e.id === p.fabricante_id
    if (!(esInterno(usuario) ? niveles.has('catalogo_moderacion') || niveles.has('fabricantes') : esPropio || p.visible)) throw noExiste()
    const compradorId = e?.tipo === 'comprador' ? e.id : undefined
    // V5: el administrador que mira como un comprador no suma visitas. Tampoco la cotización, que pide la ficha para comparar precios (D-56).
    const { origen } = await validar(r.query, { origen: [uno(['cotizacion'])] })
    if (compradorId && !token.visto_por && !origen) await base.ejecutar('INSERT INTO producto_vistas (producto_id, comprador_id, fecha) VALUES ($1, $2, $3)', [id, compradorId, paraBase()])
    return { ...await ficha(r, id, compradorId), es_propio: esPropio }
  })

  privada('favoritos.alternar', async (c) => {
    const p = await producto(c.id)
    const id = await comprador(c)
    if (!p.visible) throw noExiste()
    const quitado = await base.ejecutar('DELETE FROM favoritos WHERE comprador_id = $1 AND producto_id = $2', [id, c.id])
    if (!quitado) await base.ejecutar('INSERT INTO favoritos (comprador_id, producto_id, created_at, updated_at) VALUES ($1, $2, $3, $3) ON CONFLICT DO NOTHING', [id, c.id, paraBase()])
    return { favorito: !quitado, message: quitado ? 'Quitado de favoritos' : 'Añadido a favoritos' }
  })
  privada('favoritos.index', async (c) => {
    const [favoritos, tasa] = await Promise.all([favoritosDe(await comprador(c)), tasaImpuesto()])
    return (await base.filas(`${PRODUCTOS} AND ${VISIBLE} AND p.id = ANY($1) ORDER BY p.id`, [[...favoritos]])).map((p) => tarjeta(c.r, p, tasa, favoritos))
  })
  privada('recomendados', async (c) => recomendados(c.r, await comprador(c)))

  privada('recomendaciones.index', async ({ r }) => {
    const { comprador_id: pedido } = await validar(r.query, { comprador_id: [entero] })
    const compradores = await base.filas("SELECT id, razon_social FROM compradores WHERE estado = 'Activo' AND deleted_at IS NULL ORDER BY razon_social, id")
    const elegido = compradores.find((c) => c.id === Number(pedido)) ?? compradores[0]
    return { pesos: await agrupados('recomendaciones'), compradores, comprador_id: elegido?.id ?? null, vista_previa: elegido ? await recomendados(r, elegido.id, 6) : [] }
  })

  privada('fabricantes-verificados.index', async (c) => {
    await comprador(c)
    const lista = await base.filas(`SELECT f.id, f.razon_social, f.rubro, p.nombre AS plan, (SELECT count(*) FROM productos x WHERE x.fabricante_id = f.id AND x.estado = 'Publicado' AND x.deleted_at IS NULL) AS productos_publicados
      FROM fabricantes f JOIN planes p ON p.id = f.plan_id WHERE f.estado = 'Aprobado' AND f.deleted_at IS NULL ORDER BY f.razon_social, f.id`)
    const cal = await calificaciones(lista.map((f) => f.id))
    return lista.map((f) => ({ ...f, calificacion: cal.get(f.id) }))
  })
  /** Perfil público del fabricante: sin dirección ni contacto directo. */
  privada('fabricantes-verificados.show', async (c) => {
    const f = await base.una('SELECT f.id, f.razon_social, f.rubro, p.nombre AS plan, f.fecha_alta, f.estado FROM fabricantes f JOIN planes p ON p.id = f.plan_id WHERE f.id = $1 AND f.deleted_at IS NULL', [c.id])
    if (!f) throw new ErrorApi(404, 'El registro no existe.')
    const compradorId = await comprador(c)
    if (f.estado !== 'Aprobado') throw new ErrorApi(404, 'El fabricante no existe.')
    const [favoritos, tasa, calificacion, opiniones, productos] = await Promise.all([favoritosDe(compradorId), tasaImpuesto(), calificacionDe(f.id),
      // P-34: las opiniones no dicen quién las dio, solo su ciudad.
      base.filas(`SELECT k.estrellas, k.comentario, c.ciudad, to_char(k.created_at, 'YYYY-MM-DD') AS fecha FROM calificaciones k LEFT JOIN compradores c ON c.id = k.comprador_id AND c.deleted_at IS NULL
        WHERE k.fabricante_id = $1 AND k.deleted_at IS NULL ORDER BY k.id DESC LIMIT 10`, [f.id]), base.filas(`${PRODUCTOS} AND ${VISIBLE} AND p.fabricante_id = $1 ORDER BY p.id`, [f.id])])
    return { id: f.id, razon_social: f.razon_social, rubro: f.rubro, plan: f.plan, miembro_desde: f.fecha_alta, calificacion, opiniones, productos: productos.map((p) => tarjeta(c.r, p, tasa, favoritos)) }
  })

  /** Fotos, videos y evidencias: solo con el enlace firmado y temporal que entrega la API a quien puede verlos. */
  const media = (nombre: string, consulta: string) => publica(nombre, async ({ r, respuesta, id }: Publico) => {
    exigirFirma(r)
    const a = await base.una(`${consulta} WHERE id = $1 AND deleted_at IS NULL`, [id])
    if (!a) throw new ErrorApi(404, 'El registro no existe.')
    return entregar(r, respuesta, a.ruta, a.mime, { cache: 'private, max-age=3600' })
  })
  media('media.imagen', 'SELECT ruta, mime FROM producto_imagenes')
  media('media.video', 'SELECT video_ruta AS ruta, video_mime AS mime FROM productos')
  media('media.evidencia', 'SELECT ruta, mime FROM orden_evidencias')
}
