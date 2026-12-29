import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { buscarRespuesta, palabras, raiz } from '../src/soporte.ts'
import { base, cerrarTodo, crearComprador, crearOrden, crearUsuario, escenario, limpiar, pedir, sesion, type Escenario } from './entorno.ts'

let e: Escenario
let hilo: number
beforeEach(async () => { await limpiar(); e = await escenario(); hilo = (await post(e.comprador, 'chat/hilos', { fabricante_id: e.fab })).datos.id })
after(cerrarTodo)

const post = (token: string, ruta: string, cuerpo: object = {}) => pedir('POST', ruta, { token, cuerpo })
const ver = async (token: string, ruta: string) => (await pedir('GET', ruta, { token })).datos
const bien = (r: { estado: number; datos: any }) => assert.ok(r.estado < 300, `${r.estado} ${JSON.stringify(r.datos)}`)
const n = async (tabla: string, donde = 'true') => (await base.una(`SELECT count(*) AS n FROM ${tabla} WHERE ${donde}`))!.n
const enviar = (token: string, texto: string) => post(token, `chat/hilos/${hilo}/mensajes`, { texto })

test('abrir dos veces a la vez la misma consulta deja una sola conversación', async () => {
  const otra = await sesion('comprador', await crearComprador())
  const r = await Promise.all([1, 2, 3].map(() => post(otra, 'chat/hilos', { fabricante_id: e.fab })))
  assert.equal(new Set(r.map((x) => x.datos.id)).size, 1)
  assert.equal((await pedir('GET', `chat/hilos/${hilo}`, { token: otra })).estado, 404)
})

test('un mensaje con datos de contacto queda retenido y la otra parte no lo ve', async () => {
  bien(await enviar(e.comprador, '¿Tienen stock?'))
  const r = await enviar(e.comprador, 'Escríbeme a ana@gmail.com')
  assert.equal(r.datos.retenido, true)
  const suyo = (await ver(e.fabricante, `chat/hilos/${hilo}`)).mensajes
  assert.deepEqual(suyo.map((m: any) => m.texto), ['¿Tienen stock?'])
  assert.ok(!JSON.stringify(await ver(e.fabricante, 'chat/hilos')).includes('gmail'))
  assert.equal(await n('bitacora', "modulo = 'Chat protegido'"), 1)
})

test('al aprobar se publica con los datos ocultos; un mensaje se revisa una sola vez', async () => {
  await enviar(e.comprador, 'Escríbeme a ana@gmail.com')
  const id = (await base.una('SELECT id FROM chat_mensajes'))!.id
  assert.equal((await post(e.comprador, `chat-revision/mensajes/${id}/revisar`, { aprobar: true })).estado, 403)
  const r = await Promise.all([true, false].map((aprobar) => post(e.admin, `chat-revision/mensajes/${id}/revisar`, { aprobar })))
  assert.deepEqual(r.map((x) => x.estado).sort(), [200, 422])
  assert.ok(!JSON.stringify(await ver(e.fabricante, `chat/hilos/${hilo}`)).includes('ana@gmail.com'))
})

test('solo el autor apela, una vez, y aceptar la apelación publica el mensaje', async () => {
  await enviar(e.comprador, 'Llama al 987654321')
  const id = (await base.una('SELECT id FROM chat_mensajes'))!.id
  assert.equal((await post(e.fabricante, `chat/mensajes/${id}/apelar`, { motivo: 'x' })).estado, 404)
  bien(await post(e.comprador, `chat/mensajes/${id}/apelar`, { motivo: 'Es un código' }))
  assert.equal((await post(e.comprador, `chat/mensajes/${id}/apelar`, { motivo: 'Otra vez' })).estado, 422)
  bien(await post(e.admin, `chat-revision/apelaciones/${(await base.una('SELECT id FROM chat_apelaciones'))!.id}`, { aceptar: true }))
  assert.equal((await ver(e.fabricante, `chat/hilos/${hilo}`)).mensajes.length, 1)
})

test('JCB no escribe en el chat y su lectura queda en la bitácora', async () => {
  assert.equal((await enviar(e.admin, 'Hola')).estado >= 400, true)
  bien(await pedir('GET', `chat-revision/hilos/${hilo}`, { token: e.admin }))
  assert.equal(await n('bitacora', "modulo = 'Chat' AND accion LIKE 'Revisó la conversación%'"), 1)
})

test('WhatsApp: la prueba queda simulada y la plantilla debe llevar {aviso}', async () => {
  const p = (await base.una("INSERT INTO plantillas_whatsapp (evento, nombre_meta, texto, activo) VALUES ('orden_hito', 'aviso_orden', 'Hola: {aviso}', true) RETURNING id"))!
  assert.equal((await pedir('PUT', `whatsapp/plantillas/${p.id}`, { token: e.admin, cuerpo: { nombre_meta: 'x', idioma: 'es', texto: 'Sin dato', activo: true } })).estado, 422)
  assert.equal((await post(e.admin, 'whatsapp/prueba', { telefono: '987654321', plantilla_id: p.id })).estado, 422)
  bien(await post(e.admin, 'whatsapp/prueba', { telefono: '0051 987 654 321', plantilla_id: p.id }))
  const m = (await base.una('SELECT * FROM mensajes_whatsapp ORDER BY id DESC LIMIT 1'))!
  assert.deepEqual([m.telefono, m.estado, m.prueba], ['+51987654321', 'Simulado', true])
})

test('los tickets son de la empresa: otra no los ve ni usa sus órdenes', async () => {
  const o = await crearOrden(e)
  const otra = await sesion('comprador', await crearComprador())
  const T = { asunto: 'Duda', mensaje: 'No carga', orden_id: o.id }
  assert.equal((await post(otra, 'ayuda/tickets', T)).estado, 422)
  const { id } = (await post(e.comprador, 'ayuda/tickets', T)).datos
  assert.equal((await post(otra, `ayuda/tickets/${id}/mensajes`, { mensaje: 'x' })).estado, 404)
  assert.equal((await ver(otra, 'ayuda')).tickets.length, 0)
  bien(await post(e.admin, `ayuda/tickets/${id}/mensajes`, { mensaje: 'Listo' }))
  assert.equal((await ver(e.comprador, 'ayuda')).tickets[0].estado, 'Respondido')
  assert.equal((await post(e.comprador, `ayuda/tickets/${id}/cerrar`)).estado, 422)
  bien(await post(e.admin, `ayuda/tickets/${id}/cerrar`))
  assert.equal((await post(e.comprador, `ayuda/tickets/${id}/mensajes`, { mensaje: 'x' })).estado, 422)
})

test('un comunicado llega solo a cuentas activas de su audiencia', async () => {
  await crearUsuario('comprador', { empresa: e.com, activo: false })
  await base.ejecutar('DELETE FROM notificaciones')
  const r = await post(e.admin, 'comunicados', { audiencia: 'Compradores', titulo: 'Aviso', mensaje: 'x'.repeat(900) })
  assert.equal(r.datos.message, 'Comunicado enviado a 1 cuentas.')
  const avisos = await base.filas('SELECT texto FROM notificaciones')
  assert.deepEqual(avisos.map((a) => a.texto.length), [500])
})

test('el asistente entiende variantes de una palabra y deriva a un ticket una sola vez', async () => {
  assert.deepEqual(palabras('¿Cómo cancelo mi pedido?'), ['cancelo', 'pedido'])
  assert.deepEqual(['cancelo', 'cancelar', 'cancelaciones'].map(raiz), ['cancel', 'cancel', 'cancel'])
  assert.equal(await buscarRespuesta('xyzzy', 'comprador'), null)
  const q = (await post(e.comprador, 'asistente/preguntar', { pregunta: 'xyzzy' })).datos
  assert.equal(q.encontrada, false)
  assert.equal((await post(e.fabricante, `asistente/consultas/${q.consulta_id}/derivar`)).estado, 403)
  const r = await Promise.all([1, 2].map(() => post(e.comprador, `asistente/consultas/${q.consulta_id}/derivar`)))
  assert.deepEqual(r.map((x) => x.estado).sort(), [201, 422])
  assert.equal(await n('tickets'), 1)
})

test('el chat avisa antes de enviar con el mismo filtro que retiene, y no guarda nada', async () => {
  const revisar = async (texto: string) => (await post(e.comprador, 'chat/revisar', { texto })).datos
  assert.deepEqual(await revisar('¿Tienen stock?'), { motivo: null, limpio: '¿Tienen stock?' })
  assert.deepEqual(await revisar('Hola, mi correo es ana@gmail.com gracias'), { motivo: 'Correo electrónico', limpio: 'Hola, mi correo es gracias' })
  assert.equal(await n('chat_mensajes'), 0)
  assert.equal((await post(e.admin, 'chat/revisar', { texto: 'x' })).estado < 500, true)
})

test('la conversación de una cotización dice de qué trata y a quién le toca; JCB ve lo que se entregaría', async () => {
  bien(await post(e.comprador, 'cotizaciones', { producto_id: e.producto, cantidad: 200 }))
  const q = (await base.una('SELECT max(id) AS id FROM cotizaciones'))!.id
  hilo = (await post(e.comprador, 'chat/hilos', { cotizacion_id: q })).datos.id
  bien(await enviar(e.comprador, '¿Pueden poner mi etiqueta?'))
  const de = async (t: string) => (await ver(t, 'chat/hilos')).find((h: any) => h.id === hilo)
  const [f, c] = [await de(e.fabricante), await de(e.comprador)]
  assert.deepEqual([f.te_toca, c.te_toca, f.cotizacion.id, f.cotizacion.cantidad, f.cotizacion.estado], [true, false, q, 200, 'Solicitada'])
  assert.equal((await ver(e.fabricante, `chat/hilos/${hilo}`)).cotizacion.producto, 'Polo piqué')
  assert.equal((await base.una("SELECT enlace FROM notificaciones WHERE texto LIKE 'Nuevo mensaje%' ORDER BY id DESC LIMIT 1"))!.enlace, `/chat?hilo=${hilo}`)
  await enviar(e.fabricante, 'Sí. Escríbeme a taller@gmail.com')
  const r = (await ver(e.admin, 'chat-revision')).retenidos[0]
  assert.ok(r.texto_oculto.includes('[dato oculto]') && !r.texto_oculto.includes('gmail'))
  assert.deepEqual([r.empresa, r.para, r.hilo_id], ['Textiles Uno', 'Compradora', hilo])
  assert.equal((await de(e.comprador)).te_toca, false, 'lo retenido no se nota')
})
