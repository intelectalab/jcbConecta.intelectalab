import './variables.ts'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { conDescuento, sinImpuesto } from '../src/dinero.ts'
import { disposicion } from '../src/archivos.ts'
import { revisar } from '../src/filtro.ts'
import { duracionVideo } from '../src/video.ts'
import { app, base, cerrarTodo, crearComprador, crearFabricante, DISCO, formulario, limpiar, mp4, pdf, pedir, png, sesion } from './entorno.ts'

let fab: number
let token: string
let categoria: string
beforeEach(async () => {
  await limpiar()
  fab = await crearFabricante()
  token = await sesion('fabricante', fab)
  categoria = String((await base.una("SELECT id FROM categorias WHERE activa ORDER BY id LIMIT 1"))!.id)
})
after(cerrarTodo)

type Campos = Parameters<typeof formulario>[0]
const datos = (extra: Campos = {}): Campos => ({ nombre: 'Polo piqué', categoria_id: categoria, precio_unitario: '4.80', precio_incluye_impuesto: '0', pedido_minimo: '120', tallas: 'S–XXL', ...extra })
const subir = (extra: Campos = {}, t = token) => pedir('POST', 'mis-productos', { token: t, formulario: formulario(datos(extra)) })
async function publicado(nombre = 'Polo piqué', precio = '4.80', fabricante = fab, incluye = false): Promise<number> {
  return (await base.una("INSERT INTO productos (fabricante_id, categoria_id, nombre, precio_unitario, precio_incluye_impuesto, pedido_minimo, estado) VALUES ($1, $2, $3, $4, $5, 120, 'Publicado') RETURNING id", [fabricante, categoria, nombre, precio, incluye]))!.id
}
const variante = (i: number, color: string, talla: string, stock: string): Campos => ({ [`variantes[${i}][color]`]: color, [`variantes[${i}][talla]`]: talla, [`variantes[${i}][stock]`]: stock })

test('subir un producto: queda en revisión con fotos, video, variantes y aviso', async () => {
  const admin = await sesion('administrador')
  const r = await subir({ 'imagenes[]': [png('a.png'), png('b.png')], video: mp4(45), ...variante(0, 'Negro', 'M', '100'), ...variante(1, 'Blanco', 'M', '0') })
  assert.deepEqual([r.estado, r.datos.message], [201, 'Producto enviado a revisión de JCB.'], JSON.stringify(r.datos))
  const { productos, uso } = (await pedir('GET', 'mis-productos', { token })).datos
  assert.deepEqual([productos[0].estado, productos[0].precio, productos[0].video_segundos, uso.productos], ['En revisión', 4.8, 45, 1])
  const p = (await pedir('GET', `mis-productos/${productos[0].id}`, { token })).datos
  assert.deepEqual(p.variantes, [{ color: 'Negro', talla: 'M', stock: 100 }, { color: 'Blanco', talla: 'M', stock: 0 }])
  assert.deepEqual([p.precio_unitario, p.precio_incluye_impuesto, p.imagenes.length], ['4.80', false, 2])
  const f = (await base.una('SELECT ruta FROM producto_imagenes ORDER BY id LIMIT 1'))!
  assert.ok(existsSync(join(DISCO, f.ruta)))
  assert.ok((await pedir('GET', 'notificaciones', { token: admin })).datos.items.some((n: { texto: string }) => n.texto === 'Producto «Polo piqué» por moderar'))
})

test('subir un producto: precio, fotos, video, contacto y límite del plan', async () => {
  const error = async (extra: Campos, campo: string) => (await subir(extra)).datos.errors?.[campo]?.[0]
  assert.equal(await error({ precio_unitario: '0' }, 'precio_unitario'), 'El precio debe ser mayor que cero.')
  assert.equal(await error({ precio_unitario: 'abc' }, 'precio_unitario'), 'El campo precio por unidad debe ser un número.')
  assert.equal(await error({ 'imagenes[]': [1, 2, 3, 4, 5].map((i) => png(`${i}.png`)) }, 'imagenes'), 'Puedes subir hasta 4 fotos.')
  assert.equal(await error({ 'imagenes[]': [png(), pdf('foto.png')] }, 'imagenes.1'), 'El archivo foto debe ser una imagen.')
  assert.equal(await error({ 'imagenes[]': [png('g.png', 5 * 1024 * 1024 + 1)] }, 'imagenes.0'), 'El archivo foto no debe pesar más de 5120 kilobytes.')
  assert.equal(await error({ 'quitar_imagenes[]': ['1'] }, 'quitar_imagenes'), 'El campo quitar imagenes no está permitido.')
  assert.equal(await error(variante(0, 'Rojo', 'M', '-1'), 'variantes.0.stock'), 'El campo stock debe ser al menos 0.')
  // Plan Básico: video hasta 60 s. La duración la mide el servidor aunque el navegador informe otra.
  assert.equal(await error({ video: mp4(90), video_duracion_segundos: '30' }, 'video'), 'Tu plan Básico permite videos de hasta 1:00 min. Tu video dura 1:30 min.')
  assert.equal(await error({ video: mp4(0) }, 'video'), 'No se pudo leer la duración del video. Exporta el archivo como MP4 e inténtalo de nuevo.')
  assert.match((await error({ composicion: 'escríbeme al 987 654 321' }, 'composicion'))!, /^No incluyas datos de contacto directo/)
  assert.match((await error(variante(0, 'ventas@taller.com', 'M', '1'), 'variantes.0.color'))!, /Correo electrónico/)
  for (let i = 0; i < 10; i++) await publicado(`P${i}`)
  assert.equal(await error({}, 'nombre'), 'Llegaste al límite de 10 productos del plan Básico.')
  assert.equal((await base.una("SELECT count(*) AS n FROM productos WHERE nombre = 'Polo piqué'"))!.n, 0)
})

test('dos envíos a la vez no pasan el límite del plan', async () => {
  for (let i = 0; i < 9; i++) await publicado(`P${i}`)
  const r = await Promise.all([subir(), subir()])
  assert.deepEqual(r.map((x) => x.estado).sort(), [201, 422])
})

test('moderar publica y el comprador lo ve; la visita se cuenta una vez por apertura', async () => {
  await subir()
  const id = (await base.una('SELECT id FROM productos'))!.id
  const comprador = await sesion('comprador', await crearComprador())
  assert.equal((await pedir('GET', 'catalogo', { token: comprador })).datos.productos.length, 0)
  assert.equal((await pedir('GET', `catalogo/${id}`, { token: comprador })).estado, 404)
  const admin = await sesion('administrador')
  assert.equal((await pedir('GET', 'catalogo-admin', { token: admin })).datos.pendientes.length, 1)
  const decidir = (cuerpo: object) => pedir('PATCH', `catalogo-admin/${id}/moderar`, { token: admin, cuerpo })
  assert.equal((await decidir({ decision: 'publicar' })).datos.message, 'Producto publicado.')
  assert.equal((await decidir({ decision: 'publicar' })).datos.errors.decision[0], 'Solo se moderan productos en revisión.')
  const c = (await pedir('GET', 'catalogo', { token: comprador })).datos
  assert.deepEqual([c.productos.length, c.productos[0].publicidad, c.categorias.length, c.fabricantes.length, c.publicidad.banner.length], [1, false, 1, 1, 0])
  const f = (await pedir('GET', `catalogo/${id}`, { token: comprador })).datos
  assert.deepEqual(f.escalas.map((e: { desde: number; precio: number }) => [e.desde, e.precio]), [[120, 4.8], [360, 4.61], [960, 4.42]])
  assert.deepEqual([f.es_propio, f.variantes, f.especificaciones, f.similares], [false, null, [], []])
  assert.equal((await base.una('SELECT count(*) AS n FROM producto_vistas'))!.n, 1)
})

test('un fabricante suspendido oculta sus productos', async () => {
  const id = await publicado()
  const comprador = await sesion('comprador', await crearComprador())
  assert.equal((await pedir('GET', `catalogo/${id}`, { token: comprador })).estado, 200)
  await base.ejecutar("UPDATE fabricantes SET estado = 'Suspendido' WHERE id = $1", [fab])
  assert.equal((await pedir('GET', `catalogo/${id}`, { token: comprador })).estado, 404)
  assert.equal((await pedir('POST', `favoritos/${id}`, { token: comprador })).estado, 404)
  assert.equal((await pedir('GET', `fabricantes-verificados/${fab}`, { token: comprador })).datos.message, 'El fabricante no existe.')
})

test('filtros, orden y favoritos; la búsqueda no distingue tildes ni mayúsculas', async () => {
  const polo = await publicado('Polo Piqué', '10.00')
  const casaca = await publicado('Casaca', '3.50')
  const comprador = await sesion('comprador', await crearComprador())
  const nombres = async (consulta: string) => (await pedir('GET', `catalogo?${consulta}`, { token: comprador })).datos.productos.map((p: { nombre: string }) => p.nombre)
  assert.deepEqual(await nombres('q=pique'), ['Polo Piqué'])
  assert.deepEqual(await nombres('q=TEXTILES&orden=precio_asc'), ['Casaca', 'Polo Piqué'])
  assert.deepEqual(await nombres('orden=precio_desc'), ['Polo Piqué', 'Casaca'])
  assert.deepEqual(await nombres('precio_max=5'), ['Casaca'])
  assert.deepEqual(await nombres(`categoria_id=${categoria}&fabricante_id=99999`), [])
  assert.equal((await pedir('GET', 'catalogo?orden=raro', { token: comprador })).estado, 422)
  assert.deepEqual((await pedir('POST', `favoritos/${polo}`, { token: comprador })).datos, { favorito: true, message: 'Añadido a favoritos' })
  assert.deepEqual(await nombres('solo_favoritos=1'), ['Polo Piqué'])
  assert.equal((await pedir('GET', 'favoritos', { token: comprador })).datos[0].favorito, true)
  assert.equal((await pedir('POST', `favoritos/${polo}`, { token: comprador })).datos.favorito, false)
  assert.equal((await pedir('GET', 'recomendados', { token: comprador })).datos.length, 2)
  assert.equal((await pedir('GET', 'favoritos', { token })).estado, 403)
  assert.ok(casaca)
})

test('publicidad: la marca que contrató la búsqueda va primero y rotulada', async () => {
  await publicado('Polo barato', '1.00')
  const otro = await crearFabricante()
  await publicado('Polo caro', '9.00', otro)
  await base.ejecutar("INSERT INTO espacios_publicidad (ubicacion, nombre, cupos, precio_dia, activo) VALUES ('banner', 'Banner', 3, 5, true), ('busqueda', 'Búsqueda', 3, 5, true) ON CONFLICT DO NOTHING")
  await base.ejecutar("INSERT INTO contrataciones_publicidad (codigo, espacio_id, fabricante_id, desde, hasta, dias, precio_dia, estado) SELECT 'PUB-' || id, id, $1, now() - interval '2 days', now() + interval '2 days', 7, 1, 'Activo' FROM espacios_publicidad WHERE ubicacion IN ('busqueda', 'banner')", [otro])
  const comprador = await sesion('comprador', await crearComprador())
  const r = (await pedir('GET', 'catalogo?q=polo', { token: comprador })).datos
  assert.deepEqual(r.productos.map((p: { nombre: string; publicidad: boolean }) => [p.nombre, p.publicidad]), [['Polo caro', true], ['Polo barato', false]])
  assert.deepEqual([r.publicidad.banner[0].id, r.publicidad.banner[0].productos], [otro, 1])
})

test('editar: los datos se publican al momento; fotos o video vuelven a revisión', async () => {
  const id = await publicado()
  const editar = (extra: Campos = {}) => pedir('POST', `mis-productos/${id}`, { token, formulario: formulario(datos(extra)) })
  const estado = async () => (await base.una('SELECT estado, precio_unitario, tallas FROM productos WHERE id = $1', [id]))!
  assert.equal((await editar({ precio_unitario: '5.25', tallas: '' })).datos.message, 'Producto actualizado.')
  assert.deepEqual(await estado(), { estado: 'Publicado', precio_unitario: '5.25', tallas: null })
  assert.equal((await editar({ 'imagenes[]': [png(), png()] })).datos.message, 'Producto actualizado y enviado a revisión.')
  const fotos = await base.filas('SELECT id, orden FROM producto_imagenes ORDER BY id')
  assert.deepEqual(fotos.map((f) => f.orden), [1, 2])
  assert.equal((await editar({ 'imagenes[]': [png(), png(), png()] })).datos.errors.imagenes[0], 'Un producto puede tener hasta 4 fotos.')
  assert.equal((await editar({ 'imagenes[]': [png(), png(), png()], 'quitar_imagenes[]': [String(fotos[0]!.id)] })).estado, 200)
  assert.equal((await base.una('SELECT count(*) AS n FROM producto_imagenes WHERE deleted_at IS NULL'))!.n, 4)
  // Un rechazado vuelve a revisión al editarlo.
  await base.ejecutar("UPDATE productos SET estado = 'Rechazado', motivo_rechazo = 'x' WHERE id = $1", [id])
  await editar()
  assert.equal((await estado()).estado, 'En revisión')
})

test('pausar, reactivar y eliminar', async () => {
  const id = await publicado()
  await base.ejecutar("INSERT INTO producto_variantes (producto_id, color, talla, stock) VALUES ($1, 'Rojo', 'M', 1)", [id])
  assert.equal((await pedir('PATCH', `mis-productos/${id}/pausa`, { token })).datos.estado, 'Pausado')
  assert.equal((await pedir('PATCH', `mis-productos/${id}/pausa`, { token })).datos.estado, 'En revisión')
  assert.equal((await pedir('DELETE', `mis-productos/${id}`, { token })).estado, 200)
  const b = (await base.una('SELECT p.deleted_at = v.deleted_at AS junto FROM productos p JOIN producto_variantes v ON v.producto_id = p.id'))!
  assert.equal(b.junto, true)
  assert.equal((await pedir('GET', `mis-productos/${id}`, { token })).estado, 404)
})

test('un fabricante no toca productos ajenos', async () => {
  const id = await publicado('Ajeno', '1.00', await crearFabricante())
  for (const [m, r] of [['GET', ''], ['PATCH', '/pausa'], ['DELETE', '']] as const) assert.equal((await pedir(m, `mis-productos/${id}${r}`, { token })).estado, 404)
  assert.equal((await pedir('POST', `mis-productos/${id}`, { token, formulario: formulario(datos()) })).estado, 404)
})

test('fotos y videos: solo con enlace firmado, y el video se entrega por partes', async () => {
  await subir({ 'imagenes[]': [png()], video: mp4(30) })
  const id = (await base.una('SELECT id FROM productos'))!.id
  const p = (await pedir('GET', `mis-productos/${id}`, { token })).datos
  const ver = (url: string, headers = {}) => { const u = new URL(url); return app.inject({ url: u.pathname + u.search, headers: { host: u.host, ...headers } }) }
  const foto = await ver(p.imagenes[0].url)
  assert.deepEqual([foto.statusCode, foto.headers['content-type'], foto.headers['cache-control']], [200, 'image/png', 'private, max-age=3600'])
  const parte = await ver(p.video, { range: 'bytes=4-7' })
  assert.deepEqual([parte.statusCode, parte.body, parte.headers['content-type']], [206, 'ftyp', 'video/mp4'])
  const malo = await ver(p.video.replace(/expires=\d+/, 'expires=9999999999'))
  assert.deepEqual([malo.statusCode, malo.json().message], [403, 'El enlace del archivo venció. Actualiza la página para verlo.'])
  assert.equal((await ver(p.video.split('?')[0])).statusCode, 403)
  assert.equal((await ver(p.video.replace('/videos/', '/imagenes/'))).statusCode, 403)
  await base.ejecutar("UPDATE producto_imagenes SET ruta = '../../../.env'")
  assert.equal((await ver(p.imagenes[0].url)).statusCode, 404)
})

test('un formulario no puede ensuciar los objetos del servidor ni pasar el tamaño', async () => {
  const r = await subir({ '__proto__[malo]': 'x', 'variantes[__proto__][malo]': 'x', 'constructor[prototype][malo]': 'x' })
  assert.equal(r.estado, 201, JSON.stringify(r.datos))
  assert.equal(({} as Record<string, unknown>).malo, undefined)
  const antes = readdirSync(DISCO).length
  const grande = await pedir('POST', 'mi-empresa/documentos', { token, formulario: formulario({ tipo: 'ficha_ruc', archivo: pdf('g.pdf', 12 * 1024 * 1024) }) })
  assert.deepEqual([grande.estado, grande.datos.message], [413, 'El archivo es demasiado grande.'])
  assert.equal(readdirSync(DISCO).length, antes)
})

test('E79: los textos de un formulario tienen un tope, y uno normal pasa', async () => {
  const textos = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${i}`, 'a'.repeat(60_000)]))
  assert.equal((await subir(textos(10))).estado, 201)
  const r = await pedir('POST', 'registro', { formulario: formulario(textos(40)) })
  assert.deepEqual([r.estado, r.datos.message], [413, 'El formulario tiene demasiado texto.'])
})

test('E80: un video con cajas anidadas se rechaza enseguida y los reales se siguen midiendo', async () => {
  const ruta = join(DISCO, 'v')
  const medir = async (b: Buffer, mime: string) => { writeFileSync(ruta, b); return duracionVideo(ruta, mime) }
  const cabecera = Buffer.from('\0\0\0\x10ftypisom\0\0\0\0', 'latin1')
  const t = Date.now()
  assert.equal(await medir(Buffer.concat([cabecera, Buffer.alloc(8_000_000, Buffer.from('000000006d6f6f76', 'hex'))]), 'video/mp4'), null)
  assert.equal(await medir(Buffer.alloc(8_000_000, Buffer.from('1853806701ffffffffffffff', 'hex')), 'video/webm'), null)
  // Un dato que dice medir 100 MB no reserva esa memoria.
  assert.equal(await medir(Buffer.from('1853806701ffffffffffffff1549a96601ffffffffffffff448916400000', 'hex'), 'video/webm'), null)
  assert.ok(Date.now() - t < 3000, `${Date.now() - t} ms`)
  assert.equal(await medir(Buffer.from(await mp4(45).arrayBuffer()), 'video/mp4'), 45)
  // WebM: Segment sin tamaño, Info con TimecodeScale (1 ms) y Duration (12 500).
  const duracion = Buffer.alloc(4); duracion.writeFloatBE(12_500)
  const info = Buffer.concat([Buffer.from('2ad7b1830f4240448984', 'hex'), duracion])
  assert.equal(await medir(Buffer.concat([Buffer.from('1a45dfa384', 'hex'), Buffer.from('webm'), Buffer.from('1853806701ffffffffffffff1549a966', 'hex'), Buffer.from([0x80 | info.length]), info]), 'video/webm'), 13)
})

test('dinero: sin impuesto y descuentos exactos', () => {
  assert.equal(sinImpuesto('118.00', true, '18'), 100)
  assert.equal(sinImpuesto('4.80', true, '18.0000'), 4.07)
  assert.equal(sinImpuesto('4.80', false, '18'), 4.8)
  assert.equal(sinImpuesto('99999.99', true, '16'), 86206.89)
  assert.equal(conDescuento(4.8, '4'), 4.61)
  assert.equal(conDescuento(1.005, '0'), 1)
})

test('filtro de contacto y nombres de archivo', () => {
  for (const t of ['Mi correo es ana@taller.com', 'ana arroba gmail punto com', 'ana (at) taller (punto) pe', 'llámame', 'whatsap', '987 654 321', 'nueve ocho siete seis cinco cuatro tres', 'www.taller.com', 'visita taller.me/tienda']) {
    assert.ok(revisar(t).motivo, t)
  }
  for (const t of ['una arroba de algodón', 'la tela.me gusta', 'Entrega 2026-12-25 y 28/12/2026', '10,000 u. a US$ 12,500.00', 'Algodón 95% elastano 5%', 'instalación']) assert.equal(revisar(t).motivo, null, t)
  assert.equal(revisar('Escríbeme al 987654321 el 2026-12-25').texto, '[dato oculto] el 2026-12-25')
  assert.equal(disposicion('a/b"c.pdf'), 'inline; filename=a-bc.pdf; filename*=utf-8\'\'a-b%22c.pdf')
})

test('E101: la edición en la ficha cambia precio y stock sin borrar lo demás, y los avisos abren el producto', async () => {
  const admin = await sesion('administrador')
  await subir({ composicion: 'Algodón 100 %', gramaje: '180 g/m²', dias_produccion: '20', ...variante(0, 'Negro', 'M', '100') })
  const id = (await base.una('SELECT id FROM productos'))!.id
  const enlaces = async (t: string) => (await pedir('GET', 'notificaciones', { token: t })).datos.items.map((n: { enlace: string }) => n.enlace)
  assert.ok((await enlaces(admin)).includes(`/catalogo-videos?abrir=${id}`))
  await pedir('PATCH', `catalogo-admin/${id}/moderar`, { token: admin, cuerpo: { decision: 'publicar' } })
  assert.ok((await enlaces(token)).includes(`/mis-productos?abrir=${id}`))
  // La ficha reenvía el producto completo con lo que cambió, como hace la web (campos vacíos incluidos).
  const p = (await pedir('GET', `mis-productos/${id}`, { token })).datos
  const completo = Object.fromEntries(['nombre', 'categoria_id', 'tallas', 'composicion', 'gramaje', 'tejido', 'cuidado', 'capacidad_mensual', 'dias_produccion'].map((k) => [k, String(p[k] ?? '')]))
  const r = await pedir('POST', `mis-productos/${id}`, { token, formulario: formulario({ ...completo, precio_incluye_impuesto: '0', precio_unitario: '5.10', pedido_minimo: '150', ...variante(0, 'Negro', 'M', '90'), ...variante(1, 'Rojo', 'M', '30') }) })
  assert.deepEqual([r.estado, r.datos.message], [200, 'Producto actualizado.'], JSON.stringify(r.datos))
  const q = (await pedir('GET', `mis-productos/${id}`, { token })).datos
  assert.deepEqual([q.precio_unitario, q.pedido_minimo, q.composicion, q.gramaje, q.dias_produccion, q.estado], ['5.10', 150, 'Algodón 100 %', '180 g/m²', 20, 'Publicado'])
  assert.deepEqual(q.variantes, [{ color: 'Negro', talla: 'M', stock: 90 }, { color: 'Rojo', talla: 'M', stock: 30 }])
  assert.equal((await pedir('GET', `catalogo/${id}`, { token })).datos.es_propio, true)
})

test('D-56: abrir una cotización no suma visitas al producto', async () => {
  const id = await publicado()
  const comprador = await sesion('comprador', await crearComprador())
  const vistas = async () => (await base.una('SELECT count(*) AS n FROM producto_vistas'))!.n
  assert.equal((await pedir('GET', `catalogo/${id}?origen=cotizacion`, { token: comprador })).estado, 200)
  assert.equal(await vistas(), 0)
  await pedir('GET', `catalogo/${id}`, { token: comprador })
  assert.equal(await vistas(), 1)
  assert.equal((await pedir('GET', `catalogo/${id}?origen=otro`, { token: comprador })).estado, 422)
})
