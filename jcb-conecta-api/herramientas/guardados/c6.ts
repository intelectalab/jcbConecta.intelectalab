import { dato, hacer, sql } from './nucleo.ts'

const varios = (quien: string, metodo: string, ruta: string, cuerpos: (object | undefined)[]) => cuerpos.reduce((p: Promise<unknown>, c) => p.then(() => hacer(quien, metodo, ruta, c)), Promise.resolve())
const post = (quien: string, ruta: string, ...cuerpos: (object | undefined)[]) => varios(quien, 'POST', ruta, cuerpos.length ? cuerpos : [undefined])
const ver = (quien: string, ...rutas: string[]) => rutas.reduce((p: Promise<unknown>, r) => p.then(() => hacer(quien, 'GET', r)), Promise.resolve())
const TODOS = ['admin', 'finanzas', 'comprador', 'fabricante']

// --- Chat protegido ---
for (const q of TODOS) await ver(q, 'chat/hilos', 'chat-revision')
await post('comprador', 'chat/hilos', {}, { fabricante_id: 'x' }, { fabricante_id: 99999 }, { fabricante_id: 1 }, { fabricante_id: 1 }, { cotizacion_id: 99999 }, { cotizacion_id: 1 }, { cotizacion_id: 5, fabricante_id: 7 })
await post('fabricante', 'chat/hilos', { fabricante_id: 1 }, { cotizacion_id: 1 }); await post('admin', 'chat/hilos', { fabricante_id: 1 })
const h = await dato("SELECT id FROM chat_hilos WHERE referencia_tipo = 'consulta' ORDER BY id DESC LIMIT 1")
await post('comprador', `chat/hilos/${h}/mensajes`, {}, { texto: '   ' }, { texto: 'a'.repeat(2001) }, { texto: ' ¿Tienen tela disponible? ' }, { texto: 'Llámame al 987 654 321 o ana@x.com' }, { texto: 'Mi correo es ana@gmail.com, entrega 25/12/2026' }, { texto: 'Mira www.x.com' })
await post('fabricante', `chat/hilos/${h}/mensajes`, { texto: 'Sí, hay 500 m' }, { texto: 'Mi whatsapp es 987654321' }); await post('fabricante', 'chat/hilos/99999/mensajes', { texto: 'Hola' })
const m = await dato("SELECT max(id) - 3 FROM chat_mensajes WHERE hilo_id = " + h)
const [m1, m2, m3, m4] = await Promise.all([3, 2, 1, 0].map((i) => dato(`SELECT id FROM chat_mensajes WHERE estado = 'Pendiente' ORDER BY id DESC LIMIT 1 OFFSET ${i}`))) as [number, number, number, number]
for (const q of TODOS) await ver(q, 'chat/hilos', `chat/hilos/${h}`)
await post('comprador', `chat/mensajes/${m1}/apelar`, {}, { motivo: 'Es el teléfono de la empresa' }, { motivo: 'Otra vez' }); await post('comprador', `chat/mensajes/${m2}/apelar`, { motivo: 'Es mi correo' }); await post('comprador', `chat/mensajes/${m4}/apelar`, { motivo: 'x' }); await post('comprador', `chat/mensajes/${m}/apelar`, { motivo: 'x' }); await post('comprador', 'chat/mensajes/99999/apelar', { motivo: 'x' })
await ver('admin', 'chat-revision', `chat-revision/hilos/${h}`, 'chat-revision/hilos/99999')
const a = await dato('SELECT max(id) - 1 FROM chat_apelaciones')
await post('admin', `chat-revision/apelaciones/${a}`, {}, { aceptar: true }, { aceptar: true }); await post('admin', 'chat-revision/apelaciones/99999', { aceptar: true })
await post('admin', `chat-revision/mensajes/${m2}/revisar`, {}, { aprobar: false }, { aprobar: true }); await post('admin', `chat-revision/mensajes/${m3}/revisar`, { aprobar: 1 }); await post('admin', 'chat-revision/mensajes/99999/revisar', { aprobar: 1 }); await post('comprador', `chat-revision/mensajes/${m4}/revisar`, { aprobar: 1 })
await post('fabricante', `chat/mensajes/${m4}/apelar`, { motivo: 'Es para coordinar' }); await post('admin', `chat-revision/apelaciones/${a + 2}`, { aceptar: '0' })
for (const q of TODOS) await ver(q, 'chat/hilos', `chat/hilos/${h}`, 'notificaciones', 'menu/contadores'); await ver('admin', 'chat-revision')

// --- WhatsApp ---
await ver('admin', 'whatsapp'); await ver('comprador', 'whatsapp')
const p = await dato('SELECT min(id) FROM plantillas_whatsapp')
const P = { nombre_meta: 'aviso_jcb', idioma: 'es_PE', texto: 'Hola {nombre}: {aviso}', activo: true }
await varios('admin', 'PUT', `whatsapp/plantillas/${p}`, [{}, { ...P, nombre_meta: 'Con Espacio' }, { ...P, texto: 'Sin dato' }, P, { ...P, activo: 0 }, P]); await varios('admin', 'PUT', 'whatsapp/plantillas/99999', [P])
await post('admin', 'whatsapp/prueba', {}, { telefono: '123', plantilla_id: p }, { telefono: '0051 987-654-321', plantilla_id: 99999 }, { telefono: '0051 987-654-321', plantilla_id: p }); await ver('admin', 'whatsapp')

// --- Ayuda, tickets y comunicados ---
for (const q of TODOS) await ver(q, 'ayuda', 'comunicados')
const T = { asunto: 'No puedo pagar', mensaje: 'La página no carga' }
await post('comprador', 'ayuda/tickets', {}, { ...T, area: 'x', prioridad: 'x' }, { ...T, orden_id: 99999 }, T, { ...T, area: 'Pagos y membresía', prioridad: 'Alta', orden_id: 1 }); await post('fabricante', 'ayuda/tickets', { ...T, prioridad: 'Baja' }); await post('admin', 'ayuda/tickets', T, { ...T, orden_id: 1 })
const t = await dato('SELECT max(id) - 3 FROM tickets')
await post('admin', `ayuda/tickets/${t}/mensajes`, {}, { mensaje: 'Prueba de nuevo' }); await post('comprador', `ayuda/tickets/${t}/mensajes`, { mensaje: 'Ya funciona' }); await post('fabricante', `ayuda/tickets/${t}/mensajes`, { mensaje: 'Hola' }); await post('comprador', `ayuda/tickets/${t}/cerrar`); await post('admin', `ayuda/tickets/${t}/cerrar`, undefined, undefined); await post('comprador', `ayuda/tickets/${t}/mensajes`, { mensaje: 'Otra' }); await post('admin', 'ayuda/tickets/99999/cerrar')
for (const n of [1, 1, 3, 5, 6, 0]) await post('comprador', `ayuda/pasos/${n}`)
await post('admin', 'comunicados', {}, { audiencia: 'x', titulo: 'A', mensaje: 'B' }, { audiencia: 'Todos', titulo: 'Feriado', mensaje: 'No atendemos el 1 de enero. '.repeat(30) }, { audiencia: 'Compradores', titulo: 'Tarifas', mensaje: 'Nuevas tarifas' }, { audiencia: 'Fabricantes', titulo: 'Ferias', mensaje: 'Feria en Gamarra' }); await post('comprador', 'comunicados', T)
for (const q of TODOS) await ver(q, 'ayuda', 'comunicados', 'notificaciones')

// --- Asistente ---
for (const q of TODOS) await ver(q, 'asistente/temas', 'asistente/base', 'asistente/consultas')
const PREGUNTAS = ['¿Cómo cancelo mi pedido?', 'quiero cancelar', 'cancelaciones', '¿Cuánto dura el video?', 'videos', 'reclamo por tela manchada', 'anticipos', 'pagar mi membresía', '¿Cuándo llega mi envío?', 'xyzzy', 'hola', 'el la los', 'impuestos', 'cambiar contraseña', 'comisión modalidad', 'documentos de verificación', 'publicidad banner', 'muestras', 'premios por recomendar']
for (const q of ['comprador', 'fabricante']) await post(q, 'asistente/preguntar', {}, ...PREGUNTAS.map((pregunta) => ({ pregunta })))
await post('admin', 'asistente/probar', {}, { pregunta: 'cancelar', aplica_a: 'x' }, ...PREGUNTAS.map((pregunta) => ({ pregunta })), { pregunta: 'subir video', aplica_a: 'fabricante' }, { pregunta: 'subir video', aplica_a: 'comprador' })
await post('comprador', 'asistente/preguntar', { conocimiento_id: 99999 }, { conocimiento_id: 1 }, { conocimiento_id: 2, pregunta: 'Otra cosa' }, { pregunta: `${'larga pregunta sobre cancelar '.repeat(6)}` })
const c = await dato('SELECT max(id) FROM consultas_asistente')
await post('comprador', `asistente/consultas/${c}/valorar`, {}, { util: false }, { util: 1 }); await post('fabricante', `asistente/consultas/${c}/valorar`, { util: 1 }); await post('comprador', 'asistente/consultas/99999/valorar', { util: 1 })
await post('fabricante', `asistente/consultas/${c}/derivar`, {}); await post('comprador', `asistente/consultas/${c}/derivar`, { detalle: 'Es urgente' }, {}); await post('comprador', `asistente/consultas/${c - 3}/derivar`, {}); await post('comprador', 'asistente/consultas/99999/derivar', {})
const K = { pregunta: '¿Hay descuentos?', palabras_clave: 'descuento rebaja', respuesta: 'Sí, por volumen. Reclamos en {horas_reclamo} h. {videos}', aplica_a: 'ambos', activo: true }
await post('admin', 'asistente/base', {}, { ...K, palabras_clave: 'el la los' }, { ...K, aplica_a: 'x', orden: 1000 }, K); const k = await dato('SELECT max(id) FROM conocimiento')
await post('comprador', 'asistente/preguntar', { pregunta: 'rebajas' }); await varios('admin', 'PUT', `asistente/base/${k}`, [{}, { ...K, orden: 5, activo: 0 }, { ...K, aplica_a: 'fabricante' }]); await post('comprador', 'asistente/preguntar', { pregunta: 'rebajas' }); await varios('admin', 'DELETE', `asistente/base/${k}`, [undefined, undefined]); await varios('admin', 'PUT', 'asistente/base/99999', [K]); await ver('admin', 'asistente/base', 'asistente/consultas', 'ayuda')
