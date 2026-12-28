import { enlaceFirmado, FORMULARIO_PRODUCTO, reglasImagen, reglasVideo } from '../archivos.ts'
import { base, type Fila } from '../base.ts'
import { ficha, imagenDe, precioDe, PRODUCTOS, tasaImpuesto } from '../catalogo.ts'
import { miEmpresa, solo } from '../empresas.ts'
import { ErrorApi } from '../errores.ts'
import { conFormulario } from '../formulario.ts'
import { alternarPausa, crearProducto, editarProducto, eliminarProducto, MAX_IMAGENES, moderar, propio, usoPlan } from '../productos.ts'
import { paginaDe, paginaPedida, type Definicion } from '../paginas.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { booleano, desde, entero, existe, hasta, lista, maximo, montoMinimo, numerico, obligatorio, prohibido, texto, uno, validar, type Regla } from '../validar.ts'

const categoriaActiva = existe((v) => (/^\d{1,15}$/.test(String(v)) ? base.una('SELECT 1 FROM categorias WHERE id = $1 AND activa', [v]) : Promise.resolve(null)))
const enEstado = (estado: string) => ({ prueba: (p: Fila) => p.estado === estado })
const MODERACION: Definicion<Fila> = {
  filtros: { estado: (p) => p.estado, fabricante: (p) => p.razon_social, categoria: (p) => p.categoria },
  tarjetas: { en_revision: enEstado('En revisión'), publicados: enEstado('Publicado'), rechazados: enEstado('Rechazado'), pausados: enEstado('Pausado') },
  texto: (p) => [p.nombre, p.categoria, p.razon_social],
}
const reglas = (nuevo: boolean): Record<string, Regla[]> => ({
  nombre: [obligatorio, texto, maximo(160)], categoria_id: [obligatorio, categoriaActiva], precio_unitario: [obligatorio, numerico, montoMinimo, hasta(100000)], precio_incluye_impuesto: [obligatorio, booleano],
  pedido_minimo: [obligatorio, entero, desde(1), hasta(1000000)], tallas: [texto, maximo(60)], composicion: [texto, maximo(160)], gramaje: [texto, maximo(60)], tejido: [texto, maximo(80)], cuidado: [texto, maximo(160)],
  capacidad_mensual: [entero, desde(1), hasta(10000000)], dias_produccion: [entero, desde(1), hasta(365)],
  imagenes: [lista, maximo(MAX_IMAGENES)], 'imagenes.*': reglasImagen, quitar_imagenes: nuevo ? [prohibido, lista] : [lista], 'quitar_imagenes.*': [entero],
  video: reglasVideo, video_duracion_segundos: [entero, desde(0), hasta(86400)], quitar_video: nuevo ? [prohibido, booleano] : [booleano],
  variantes: [lista, maximo(200)], 'variantes.*.color': [obligatorio, texto, maximo(40)], 'variantes.*.talla': [obligatorio, texto, maximo(20)], 'variantes.*.stock': [obligatorio, entero, desde(0), hasta(10000000)],
})
const TEXTOS = {
  mensajes: { 'precio_unitario.gt': 'El precio debe ser mayor que cero.', 'imagenes.max': `Puedes subir hasta ${MAX_IMAGENES} fotos.` },
  nombres: { categoria_id: 'categoría', precio_unitario: 'precio por unidad', pedido_minimo: 'pedido mínimo', 'imagenes.*': 'foto', video_duracion_segundos: 'duración del video', capacidad_mensual: 'capacidad mensual',
    dias_produccion: 'días de producción', 'variantes.*.stock': 'stock', composicion: 'composición' },
}

/** Mis productos (fabricante) y moderación del catálogo (JCB). */
export function rutasProductos({ privada }: ReturnType<typeof creadorDeRutas>): void {
  const mio = async (c: Contexto) => (await miEmpresa(c, 'fabricante')).id as number

  privada('mis-productos.index', async (c) => {
    const f = await mio(c)
    const [uso, tasa, categorias, productos] = await Promise.all([usoPlan(f), tasaImpuesto(), base.filas('SELECT id, nombre FROM categorias WHERE activa ORDER BY orden, id'),
      base.filas(`${PRODUCTOS} AND p.fabricante_id = $1 ORDER BY p.id DESC`, [f])])
    return { uso, categorias, productos: productos.map((p) => ({ ...solo(p, ['id', 'nombre', 'categoria', 'pedido_minimo', 'estado', 'motivo_rechazo']), precio: precioDe(p, tasa), video_segundos: p.video_duracion_segundos, imagen: imagenDe(c.r, p.imagen_id) })) }
  })
  privada('mis-productos.show', async (c) => {
    const p = await propio(await mio(c), c.id)
    const [imagenes, variantes] = await Promise.all([base.filas('SELECT id FROM producto_imagenes WHERE producto_id = $1 AND deleted_at IS NULL ORDER BY orden, id', [p.id]),
      base.filas('SELECT color, talla, stock FROM producto_variantes WHERE producto_id = $1 AND deleted_at IS NULL ORDER BY id', [p.id])])
    return { ...solo(p, ['id', 'nombre', 'categoria_id', 'precio_unitario', 'precio_incluye_impuesto', 'pedido_minimo', 'tallas', 'composicion', 'gramaje', 'tejido', 'cuidado', 'capacidad_mensual', 'dias_produccion', 'estado',
      'motivo_rechazo', 'video_duracion_segundos']), imagenes: imagenes.map((i) => ({ id: i.id, url: imagenDe(c.r, i.id) })), video: p.video_ruta ? enlaceFirmado(c.r, 'videos', p.id) : null, variantes }
  })
  privada('mis-productos.store', async (c) => {
    const f = await mio(c)
    await conFormulario(c.r, FORMULARIO_PRODUCTO, async (cuerpo) => crearProducto(c, f, await validar(cuerpo, reglas(true), TEXTOS)))
    c.respuesta.code(201)
    return { message: 'Producto enviado a revisión de JCB.' }
  })
  privada('mis-productos.update', async (c) => {
    const f = await mio(c)
    await propio(f, c.id)
    const estado = await conFormulario(c.r, FORMULARIO_PRODUCTO, async (cuerpo) => editarProducto(c, f, c.id, await validar(cuerpo, reglas(false), TEXTOS)))
    return { message: estado === 'En revisión' ? 'Producto actualizado y enviado a revisión.' : 'Producto actualizado.' }
  })
  privada('mis-productos.pausa', async (c) => {
    const estado = await alternarPausa(c, await mio(c), c.id)
    return { message: estado === 'Pausado' ? 'Producto pausado.' : 'Producto reactivado: vuelve a revisión de JCB.', estado }
  })
  privada('mis-productos.destroy', async (c) => {
    await eliminarProducto(c, await mio(c), c.id)
    return { message: 'Producto eliminado. Puede restaurarse desde la papelera de JCB.' }
  })

  privada('catalogo-admin.index', async ({ r }) => {
    const [tasa, todos] = await Promise.all([tasaImpuesto(), base.filas(`${PRODUCTOS} ORDER BY p.id DESC`)])
    const pedido = await paginaPedida(r, MODERACION)
    const pagina = pedido && paginaDe(pedido, todos, MODERACION)
    const fila = (p: Fila) => ({ ...solo(p, ['id', 'nombre', 'categoria', 'fabricante_id', 'pedido_minimo', 'estado']), fabricante: p.razon_social, precio: precioDe(p, tasa), video_segundos: p.video_duracion_segundos, imagen: imagenDe(r, p.imagen_id) })
    return { pendientes: todos.filter((p) => p.estado === 'En revisión').map(fila), productos: (pagina ? pagina.filas : todos).map(fila), ...(pagina && { lista: pagina.lista }) }
  })
  const exigirProducto = async (id: number) => { if (!(await base.una('SELECT 1 FROM productos WHERE id = $1 AND deleted_at IS NULL', [id]))) throw new ErrorApi(404, 'El registro no existe.') }
  privada('catalogo-admin.show', async ({ r, id }) => { await exigirProducto(id); return ficha(r, id) })
  privada('catalogo-admin.moderar', async (c) => {
    await exigirProducto(c.id)
    const d = await validar(c.r.body, { decision: [obligatorio, uno(['publicar', 'rechazar'])], motivo: [texto, maximo(255)] })
    await moderar(c, c.id, d.decision === 'publicar', d.motivo ?? null)
    return { message: d.decision === 'publicar' ? 'Producto publicado.' : 'Producto rechazado.' }
  })
}
