import { abrirHilo, apelar, enviarMensaje, hiloPropio, leerHilo, listarHilos, pantallaRevision, presentarHilo, resolverApelacion, revisarMensaje, revisarTexto } from '../chat.ts'
import { actualizar, base, transaccion } from '../base.ts'
import { anotar } from '../bitacora.ts'
import { config } from '../config.ts'
import contrato from '../contrato.json' with { type: 'json' }
import { ErrorApi, errorValidacion } from '../errores.ts'
import { componer, enviarWhatsapp, FORMATO_WHATSAPP, normalizarNumero } from '../externos.ts'
import { paraBase } from '../fechas.ts'
import { contar } from '../limites.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { abrirTicket, alternarPaso, AREAS, AUDIENCIAS, buscarRespuesta, cerrarTicket, comunicar, conocimiento, consulta, derivar, guardarConocimiento, palabras, pantallaAyuda, preguntar, PRIORIDADES, responderTicket, temas, textoRespuesta, ticket, valorar } from '../soporte.ts'
import { booleano, desde, entero, existe, formato, hasta, maximo, obligatorio, obligatorioSin, si, texto, uno, validar, type Regla } from '../validar.ts'

const EVENTOS: Record<string, string> = contrato.eventos
const numero = (v: unknown) => (v == null ? null : Number(v))

/** Chat protegido, WhatsApp, ayuda y soporte, asistente y comunicados. */
export function rutasComunicacion({ privada }: ReturnType<typeof creadorDeRutas>): void {
  // --- Chat protegido y su revisión
  privada('chat.index', ({ r, usuario }) => listarHilos(r, usuario))
  privada('chat.abrir', async ({ r, usuario }) => {
    const d = await validar(r.body, { fabricante_id: [obligatorioSin('cotizacion_id'), entero], cotizacion_id: [entero] })
    return { id: await abrirHilo(usuario, numero(d.fabricante_id), numero(d.cotizacion_id)) }
  })
  privada('chat.show', async ({ r, usuario, id }) => presentarHilo(r, await hiloPropio(usuario, id), usuario))
  privada('chat.revisar', async (c) => {
    if (await contar(`chat-revisar:${c.usuario.id}`, 60) > 90) throw new ErrorApi(429, 'Espera un momento.')
    return revisarTexto((await validar(c.r.body, { texto: [obligatorio, texto, maximo(2000)] }, { nombres: { texto: 'mensaje' } })).texto)
  })
  privada('chat.enviar', async (c) => {
    const h = await hiloPropio(c.usuario, c.id)
    if (await contar(`chat:${c.usuario.id}`, 60) > 30) throw new ErrorApi(429, 'Enviaste muchos mensajes seguidos. Espera un minuto.')
    const d = await validar(c.r.body, { texto: [obligatorio, texto, maximo(2000)] }, { nombres: { texto: 'mensaje' } })
    const motivo = await enviarMensaje(c, h, d.texto.trim())
    c.respuesta.code(201)
    return motivo ? { retenido: true, message: `Mensaje retenido: contiene ${motivo.toLowerCase()}. Está en revisión y no fue enviado.` } : { retenido: false }
  })
  privada('chat.apelar', async (c) => {
    await apelar(c, c.id, async () => (await validar(c.r.body, { motivo: [obligatorio, texto, maximo(500)] }, { nombres: { motivo: 'motivo de la apelación' } })).motivo)
    return { message: 'Apelación enviada. JCB la revisará.' }
  })
  privada('chat-revision.index', () => pantallaRevision())
  privada('chat-revision.hilo', (c) => leerHilo(c, c.id))
  privada('chat-revision.revisar', async (c) => {
    const aprobar = si((await validar(c.r.body, { aprobar: [obligatorio, booleano] })).aprobar)
    await revisarMensaje(c, c.id, aprobar)
    return { message: aprobar ? 'Mensaje publicado con datos ocultos.' : 'Mensaje bloqueado.' }
  })
  privada('chat-revision.apelacion', async (c) => {
    const aceptar = si((await validar(c.r.body, { aceptar: [obligatorio, booleano] })).aceptar)
    await resolverApelacion(c, c.id, aceptar)
    return { message: aceptar ? 'Apelación aceptada: el mensaje se publica con los datos ocultos.' : 'Apelación rechazada.' }
  })

  // --- WhatsApp Business
  privada('whatsapp.index', async () => {
    const [n, plantillas, mensajes] = await Promise.all([base.una('SELECT count(*) AS n FROM users WHERE whatsapp_aceptado_at IS NOT NULL AND activo AND deleted_at IS NULL'),
      base.filas('SELECT id, evento, nombre_meta, idioma, texto, activo FROM plantillas_whatsapp ORDER BY id'),
      base.filas(`SELECT m.id, m.created_at AS fecha, u.name AS usuario, m.telefono, m.evento, m.texto, m.estado, m.error, m.prueba, e.name AS enviado_por FROM mensajes_whatsapp m
        LEFT JOIN users u ON u.id = m.user_id AND u.deleted_at IS NULL LEFT JOIN users e ON e.id = m.enviado_por AND e.deleted_at IS NULL ORDER BY m.id DESC LIMIT 300`)])
    return { canal: { modo: config.whatsappModo, configurado: Boolean(config.whatsapp.token && config.whatsapp.numeroId), usuarios_con_whatsapp: n!.n },
      plantillas: plantillas.map((p) => ({ ...p, etiqueta: EVENTOS[p.evento] ?? p.evento, vista_previa: componer(p.texto, 'Ana', 'Tu cotización CT-0004 fue respondida.') })),
      mensajes: mensajes.map((m) => ({ ...m, evento: EVENTOS[m.evento] ?? m.evento })) }
  })
  privada('whatsapp.plantillas.update', async (c) => {
    const p = await base.una('SELECT id, evento FROM plantillas_whatsapp WHERE id = $1', [c.id])
    if (!p) throw new ErrorApi(404, 'El registro no existe.')
    const d = await validar(c.r.body, { nombre_meta: [obligatorio, texto, maximo(100), formato(/^[a-z0-9_]+$/)], idioma: [obligatorio, texto, maximo(10)], texto: [obligatorio, texto, maximo(1000)], activo: [obligatorio, booleano] },
      { mensajes: { 'nombre_meta.regex': 'El nombre en Meta lleva solo minúsculas, números y guion bajo.' }, nombres: { nombre_meta: 'nombre en Meta' } })
    if (!d.texto.includes('{aviso}')) throw errorValidacion({ texto: 'El texto debe incluir {aviso}: es el contenido del aviso.' })
    await transaccion(async (tx) => {
      await actualizar(tx, 'plantillas_whatsapp', p.id, { ...d, activo: si(d.activo), updated_by: c.usuario.id })
      await anotar(tx, c, `Actualizó la plantilla de WhatsApp «${p.evento}»`, 'WhatsApp Business', ['PlantillaWhatsapp', p.id])
    })
    return { message: `Plantilla guardada.${config.whatsappModo === 'meta' ? ' Si cambiaste el texto, Meta debe aprobarlo antes de usarlo.' : ''}` }
  })
  privada('whatsapp.prueba', async (c) => {
    const plantilla = (id: unknown) => (/^\d{1,15}$/.test(String(id)) ? base.una('SELECT evento, nombre_meta, idioma, texto FROM plantillas_whatsapp WHERE id = $1', [id]) : Promise.resolve(undefined))
    const d = await validar(c.r.body, { telefono: [obligatorio, texto, maximo(25)], plantilla_id: [obligatorio, entero, existe(plantilla)] }, { nombres: { telefono: 'número' } })
    const telefono = normalizarNumero(d.telefono)
    if (!FORMATO_WHATSAPP.test(telefono)) throw errorValidacion({ telefono: 'Escribe el número con el código de país, por ejemplo +51 987 654 321.' })
    if (config.whatsappModo === 'apagado') throw errorValidacion({ telefono: 'WhatsApp está apagado en el servidor (WHATSAPP_MODO=apagado).' })
    const m = await enviarWhatsapp({ telefono, nombre: c.usuario.name, aviso: 'Este es un mensaje de prueba de JCB CONECTA.', plantilla: (await plantilla(d.plantilla_id))!, prueba: true, enviado_por: c.usuario.id })
    await anotar(base, c, `Envió un WhatsApp de prueba a ${telefono}`, 'WhatsApp Business', ['MensajeWhatsapp', m.id])
    return { message: m.estado === 'Simulado' ? 'Mensaje registrado en modo prueba: no se envió porque falta la cuenta de Meta.' : 'Mensaje enviado. Revisa el historial en unos segundos.' }
  })

  // --- Ayuda y soporte
  privada('ayuda.index', ({ usuario }) => pantallaAyuda(usuario))
  privada('ayuda.tickets.abrir', async (c) => {
    const d = await validar(c.r.body, { asunto: [obligatorio, texto, maximo(160)], mensaje: [obligatorio, texto, maximo(2000)], area: [uno(AREAS)], prioridad: [uno(PRIORIDADES)], orden_id: [entero] }, { nombres: { area: 'área', orden_id: 'orden' } })
    const t = await abrirTicket(c, { asunto: d.asunto, mensaje: d.mensaje, area: d.area, prioridad: d.prioridad, orden: numero(d.orden_id) })
    c.respuesta.code(201)
    return { message: `Ticket ${t.codigo} creado. Te avisaremos cuando soporte responda.`, id: t.id }
  })
  privada('ayuda.tickets.responder', async (c) => {
    const t = await ticket(c.usuario, c.id)
    await responderTicket(c, t, (await validar(c.r.body, { mensaje: [obligatorio, texto, maximo(2000)] })).mensaje)
    return { message: 'Respuesta enviada.' }
  })
  privada('ayuda.tickets.cerrar', async (c) => { await cerrarTicket(c, await ticket(c.usuario, c.id)); return { message: 'Ticket cerrado.' } })
  privada('ayuda.paso', async ({ usuario, id }) => {
    if (id < 1 || id > 5) throw new ErrorApi(404, 'La dirección no existe o está incompleta.')
    await alternarPaso(usuario, id)
    return { message: 'Primeros pasos actualizados.' }
  })
  privada('comunicados.index', async () => ({ audiencias: AUDIENCIAS, comunicados: await base.filas(`SELECT c.id, c.audiencia, c.titulo, c.mensaje, c.cuentas, c.created_at AS fecha, u.name AS autor
    FROM comunicados c LEFT JOIN users u ON u.id = c.user_id AND u.deleted_at IS NULL WHERE c.deleted_at IS NULL ORDER BY c.id DESC`) }))
  privada('comunicados.store', async (c) => {
    const d = await validar(c.r.body, { audiencia: [obligatorio, uno(AUDIENCIAS)], titulo: [obligatorio, texto, maximo(160)], mensaje: [obligatorio, texto, maximo(2000)] }, { nombres: { titulo: 'título' } })
    const cuentas = await comunicar(c, { audiencia: d.audiencia, titulo: d.titulo, mensaje: d.mensaje })
    c.respuesta.code(201)
    return { message: `Comunicado enviado a ${cuentas} cuentas.` }
  })

  // --- Asistente: preguntas de las empresas
  privada('asistente.temas', async ({ usuario }) => ({ temas: await temas(usuario) }))
  privada('asistente.preguntar', async ({ r, usuario }) => {
    const d = await validar(r.body, { pregunta: [obligatorioSin('conocimiento_id'), texto, maximo(500)], conocimiento_id: [entero] }, { nombres: { pregunta: 'pregunta' } })
    return preguntar(usuario, d.pregunta ?? null, numero(d.conocimiento_id))
  })
  privada('asistente.valorar', async ({ r, usuario, id }) => {
    const q = await consulta(id)
    const util = si((await validar(r.body, { util: [obligatorio, booleano] })).util)
    await valorar(usuario, q, util)
    return { message: util ? 'Gracias por tu respuesta.' : 'Gracias. Si quieres, habla con un asesor.' }
  })
  privada('asistente.derivar', async (c) => {
    await consulta(c.id)
    const d = await validar(c.r.body, { detalle: [texto, maximo(2000)] })
    const t = await derivar(c, c.id, d.detalle ?? null)
    c.respuesta.code(201)
    return { message: `Listo: abrimos el ticket ${t.codigo}. Un asesor de JCB te responderá en «Ayuda y soporte».`, ticket_id: t.id }
  })

  // --- Asistente: base de conocimiento y consultas, para JCB
  privada('asistente.base', () => base.filas(`SELECT k.id, k.pregunta, k.palabras_clave, k.respuesta, k.aplica_a, k.activo, k.orden, count(q.id) AS consultas, count(*) FILTER (WHERE q.util) AS utiles, count(*) FILTER (WHERE NOT q.util) AS no_utiles
    FROM conocimiento k LEFT JOIN consultas_asistente q ON q.conocimiento_id = k.id WHERE k.deleted_at IS NULL GROUP BY k.id ORDER BY k.orden, k.id`))
  privada('asistente.consultas', () => base.filas(`SELECT q.id, q.pregunta, q.created_at AS fecha, u.name AS usuario, COALESCE(c.razon_social, f.razon_social) AS empresa, CASE q.empresa_type WHEN 'comprador' THEN 'Comprador' WHEN 'fabricante' THEN 'Fabricante' ELSE 'JCB' END AS tipo,
      k.pregunta AS respuesta, q.util, t.codigo AS ticket, q.ticket_id, t.estado AS ticket_estado
    FROM consultas_asistente q LEFT JOIN users u ON u.id = q.user_id AND u.deleted_at IS NULL LEFT JOIN conocimiento k ON k.id = q.conocimiento_id LEFT JOIN tickets t ON t.id = q.ticket_id AND t.deleted_at IS NULL
    LEFT JOIN compradores c ON q.empresa_type = 'comprador' AND c.id = q.empresa_id AND c.deleted_at IS NULL LEFT JOIN fabricantes f ON q.empresa_type = 'fabricante' AND f.id = q.empresa_id AND f.deleted_at IS NULL ORDER BY q.id DESC LIMIT 300`))
  privada('asistente.probar', async ({ r }) => {
    const d = await validar(r.body, { pregunta: [obligatorio, texto, maximo(500)], aplica_a: [uno(['comprador', 'fabricante'])] })
    const k = await buscarRespuesta(d.pregunta, d.aplica_a ?? null)
    return { encontrada: k !== null, id: k?.id ?? null, pregunta: k?.pregunta ?? null, respuesta: k ? await textoRespuesta(k) : null }
  })
  const conPalabras: Regla = (v) => (typeof v === 'string' && !palabras(v).length ? { clave: 'palabras' } : null)
  const datos = async ({ r }: Contexto) => {
    const d = await validar(r.body, { pregunta: [obligatorio, texto, maximo(200)], palabras_clave: [obligatorio, texto, maximo(500), conPalabras], respuesta: [obligatorio, texto, maximo(3000)], aplica_a: [obligatorio, uno(['comprador', 'fabricante', 'ambos'])], activo: [obligatorio, booleano], orden: [entero, desde(0), hasta(999)] },
      { mensajes: { 'palabras_clave.palabras': 'Escribe al menos una palabra clave que no sea un artículo o una preposición.' }, nombres: { palabras_clave: 'palabras clave', aplica_a: 'a quién aplica' } })
    return { ...d, activo: si(d.activo), orden: Number(d.orden ?? 0) } as Record<string, unknown>
  }
  privada('asistente.base.store', async (c) => {
    await guardarConocimiento(c, await datos(c))
    c.respuesta.code(201)
    return { message: 'Respuesta agregada.' }
  })
  privada('asistente.base.update', async (c) => {
    await conocimiento(c.id)
    await guardarConocimiento(c, await datos(c), c.id)
    return { message: 'Respuesta guardada.' }
  })
  privada('asistente.base.destroy', async (c) => {
    const k = await conocimiento(c.id)
    await transaccion(async (tx) => {
      await actualizar(tx, 'conocimiento', k.id, { deleted_at: paraBase() })
      await anotar(tx, c, `Eliminó de la base del asistente: ${k.pregunta}`, 'Asistente de ayuda', ['Conocimiento', k.id])
    })
    return { message: 'Respuesta eliminada. La puedes recuperar desde la Papelera.' }
  })
}
