import { ajustes } from './ajustes.ts'
import { avisarCuentas, avisarModulo, avisarUsuario } from './avisos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { paraBase } from './fechas.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { codigo } from './secuencias.ts'
import type { Usuario } from './usuario.ts'

/** Ayuda y soporte (tickets, preguntas frecuentes y primeros pasos), comunicados y asistente de ayuda. */
export const AREAS = ['Soporte técnico', 'Órdenes y envíos', 'Pagos y membresía', 'Mi cuenta', 'Otra consulta']
export const PRIORIDADES = ['Baja', 'Media', 'Alta']
export const AUDIENCIAS = ['Todos', 'Compradores', 'Fabricantes']
const FAQ = [
  ['¿Cómo funciona el anticipo?', 'Registras el anticipo con su comprobante; JCB lo verifica y lo vincula a una sola orden. Con el anticipo confirmado se inicia la producción.'],
  ['¿Puedo contactar al fabricante por fuera de la plataforma?', 'No durante la operación. El chat protegido retiene teléfonos, correos y enlaces para proteger a ambas partes.'],
  ['¿Qué es la modalidad A y B?', 'A: JCB intermedia y cobra una comisión. B: JCB compra al fabricante y revende, con un margen. Se elige al aceptar la cotización y no puede cambiarse.'],
  ['¿Cómo sé qué pasa con mi pedido?', 'Cada orden muestra seis hitos TRADE PROTECT con fechas y evidencias, y recibes una notificación en cada avance.'],
  ['¿Qué hago si hay un problema con la mercadería?', 'Abre un reclamo desde la orden o en «Reclamos y devoluciones» dentro de las :horas horas de la entrega. Cada caso tiene un responsable y un plazo de respuesta en días hábiles.'],
  ['¿Puedo cancelar una orden?', 'Sí, antes del despacho: solicítalo en «Reclamos y devoluciones». Si la producción ya empezó, el fabricante debe aceptar y se descuenta lo ya pagado al taller. Después del despacho corresponde una devolución.'],
] as const
const PRIMEROS_PASOS = {
  comprador: ['Completa los datos de tu empresa', 'Explora el catálogo y guarda favoritos', 'Solicita tu primera cotización', 'Registra un anticipo', 'Recomienda a una empresa y gana premios'],
  fabricante: ['Completa tu verificación', 'Sube tu primer producto con fotos y video', 'Responde una solicitud de cotización', 'Actualiza un hito de producción', 'Recomienda a una empresa y gana premios'],
  interno: ['Revisa el centro de control', 'Evalúa un fabricante en revisión', 'Verifica un anticipo', 'Resuelve un mensaje retenido del chat', 'Publica un comunicado'],
}
export const horasReclamo = async () => String(Math.trunc((await ajustes()).numero('incidencia_horas', 72)))
const cortar = (t: string, n: number) => [...t].slice(0, n).join('')

// --- Tickets ----------------------------------------------------------------------------------------------------

const esSoporte = (u: Usuario) => !u.empresa && puede(u, 'ayuda')
/** JCB ve todos; cada usuario de empresa, los de su empresa. */
const suyos = (u: Usuario) => (esSoporte(u) ? 'true' : u.empresa ? `t.empresa_type = '${u.empresa.tipo}' AND t.empresa_id = ${Number(u.empresa.id)}` : `t.user_id = ${Number(u.id)}`)
export async function ticket(u: Usuario, id: number): Promise<Fila> {
  const t = await base.una(`SELECT t.* FROM tickets t WHERE t.deleted_at IS NULL AND ${suyos(u)} AND t.id = $1`, [id])
  if (!t) throw new ErrorApi(404, 'El ticket no existe.')
  return t
}
export async function pantallaAyuda(u: Usuario) {
  const [horas, pasos, ordenes, tickets] = await Promise.all([horasReclamo(), base.filas('SELECT paso FROM primeros_pasos WHERE user_id = $1 AND completado_at IS NOT NULL', [u.id]),
    u.empresa ? base.filas(`SELECT id, codigo FROM ordenes WHERE ${u.empresa.tipo}_id = $1 AND deleted_at IS NULL ORDER BY id DESC LIMIT 100`, [u.empresa.id]) : [],
    base.filas(`SELECT t.id, t.codigo, t.asunto, t.estado, t.created_at AS fecha, t.area, t.prioridad, CASE WHEN o.id IS NOT NULL THEN json_build_object('id', o.id, 'codigo', o.codigo) END AS orden, u.name AS autor, COALESCE(c.razon_social, f.razon_social) AS empresa
      FROM tickets t LEFT JOIN users u ON u.id = t.user_id AND u.deleted_at IS NULL LEFT JOIN ordenes o ON o.id = t.orden_id AND o.deleted_at IS NULL
      LEFT JOIN compradores c ON t.empresa_type = 'comprador' AND c.id = t.empresa_id AND c.deleted_at IS NULL LEFT JOIN fabricantes f ON t.empresa_type = 'fabricante' AND f.id = t.empresa_id AND f.deleted_at IS NULL
      WHERE t.deleted_at IS NULL AND ${suyos(u)} ORDER BY t.id DESC`)])
  const mensajes = Map.groupBy(await base.filas(`SELECT m.id, m.ticket_id, m.de_jcb, m.mensaje, CASE WHEN m.de_jcb THEN 'Soporte JCB' ELSE u.name END AS autor, m.created_at AS fecha
    FROM ticket_mensajes m LEFT JOIN users u ON u.id = m.user_id AND u.deleted_at IS NULL WHERE m.ticket_id = ANY($1) ORDER BY m.id`, [tickets.map((t) => t.id)]), (m) => m.ticket_id)
  return { soporte: esSoporte(u), faq: FAQ.map(([pregunta, respuesta]) => ({ pregunta, respuesta: respuesta.replace(':horas', horas) })),
    primeros_pasos: PRIMEROS_PASOS[u.empresa?.tipo ?? 'interno'].map((texto, i) => ({ paso: i + 1, texto, completado: pasos.some((p) => p.paso === i + 1) })),
    areas: AREAS, prioridades: PRIORIDADES, ordenes, tickets: tickets.map((t) => ({ ...t, mensajes: (mensajes.get(t.id) ?? []).map(({ ticket_id: _, ...m }) => m) })) }
}
interface Ticket { asunto: string; mensaje: string; area?: string | null; prioridad?: string | null; orden?: number | null }
async function insertarTicket(tx: Base, c: Contexto, d: Ticket): Promise<{ id: number; codigo: string; avisar: () => Promise<void> }> {
  const e = c.usuario.empresa
  // La orden se busca entre las de su empresa: el id del formulario nunca alcanza para señalar una ajena.
  if (d.orden && !(e && await tx.una(`SELECT 1 FROM ordenes WHERE id = $1 AND ${e.tipo}_id = $2 AND deleted_at IS NULL`, [d.orden, e.id]))) throw errorValidacion({ orden_id: 'Elige una de tus órdenes.' })
  const cod = await codigo(tx, 'TK')
  const id = await insertar(tx, 'tickets', { codigo: cod, user_id: c.usuario.id, empresa_type: e?.tipo, empresa_id: e?.id, asunto: d.asunto, estado: 'Abierto', area: d.area ?? undefined, prioridad: d.prioridad ?? undefined, orden_id: d.orden || undefined })
  await insertar(tx, 'ticket_mensajes', { ticket_id: id, user_id: c.usuario.id, de_jcb: false, mensaje: d.mensaje })
  await anotar(tx, c, `Abrió el ticket ${cod}: ${d.asunto}`, 'Soporte', ['Ticket', id])
  return { id, codigo: cod, avisar: () => avisarModulo('ayuda', `Nuevo ticket de soporte ${cod}${d.prioridad === 'Alta' ? ' (prioridad alta)' : ''}: ${d.asunto}`, '/ayuda') }
}
export async function abrirTicket(c: Contexto, d: Ticket): Promise<{ id: number; codigo: string }> {
  const t = await transaccion((tx) => insertarTicket(tx, c, d))
  await t.avisar()
  return t
}
/** Si responde JCB pasa a «Respondido» y se avisa al usuario; si responde el usuario, vuelve a «Abierto». */
export async function responderTicket(c: Contexto, t: Fila, mensaje: string): Promise<void> {
  const jcb = esSoporte(c.usuario)
  await transaccion(async (tx) => {
    if ((await tx.una('SELECT estado FROM tickets WHERE id = $1 FOR UPDATE', [t.id]))!.estado === 'Cerrado') throw errorValidacion({ mensaje: 'El ticket está cerrado.' })
    await insertar(tx, 'ticket_mensajes', { ticket_id: t.id, user_id: c.usuario.id, de_jcb: jcb, mensaje })
    await actualizar(tx, 'tickets', t.id, { estado: jcb ? 'Respondido' : 'Abierto' })
  })
  if (jcb) await avisarUsuario(t.user_id, 'novedades', `Soporte respondió tu ticket ${t.codigo}`, '/ayuda')
  else await avisarModulo('ayuda', `Nueva respuesta en el ticket ${t.codigo}`, '/ayuda')
}
export async function cerrarTicket(c: Contexto, t: Fila): Promise<void> {
  if (!esSoporte(c.usuario)) throw errorValidacion({ ticket: 'El ticket lo cierra el equipo de soporte.' })
  await transaccion(async (tx) => {
    await actualizar(tx, 'tickets', t.id, { estado: 'Cerrado' })
    await anotar(tx, c, `Cerró el ticket ${t.codigo}`, 'Soporte', ['Ticket', t.id])
  })
}
/** E33: se marca o desmarca con la fecha, sin borrar la fila. */
export const alternarPaso = (u: Usuario, paso: number) => base.ejecutar(`INSERT INTO primeros_pasos (user_id, paso, completado_at) VALUES ($1, $2, $3)
  ON CONFLICT (user_id, paso) DO UPDATE SET completado_at = CASE WHEN primeros_pasos.completado_at IS NULL THEN excluded.completado_at END`, [u.id, paso, paraBase()])

/** Comunicado a las cuentas activas: compradores «Activo» y fabricantes «Aprobado» (P-39). */
export async function comunicar(c: Contexto, d: { audiencia: string; titulo: string; mensaje: string }): Promise<number> {
  const empresas = [...(d.audiencia !== 'Fabricantes' ? (await base.filas("SELECT id FROM compradores WHERE estado = 'Activo' AND deleted_at IS NULL ORDER BY id")).map((e) => ({ tipo: 'comprador' as const, id: e.id as number })) : []),
    ...(d.audiencia !== 'Compradores' ? (await base.filas("SELECT id FROM fabricantes WHERE estado = 'Aprobado' AND deleted_at IS NULL ORDER BY id")).map((e) => ({ tipo: 'fabricante' as const, id: e.id as number })) : [])]
  await transaccion(async (tx) => {
    const id = await insertar(tx, 'comunicados', { ...d, cuentas: empresas.length, user_id: c.usuario.id })
    await anotar(tx, c, `Envió el comunicado «${d.titulo}» a ${empresas.length} cuentas (${d.audiencia})`, 'Comunicados', ['Comunicado', id])
  })
  // La campana muestra hasta 500 caracteres.
  const texto = `Comunicado de JCB: ${d.titulo}. ${d.mensaje}`
  for (const e of empresas) await avisarCuentas(e, 'novedades', [...texto].length > 500 ? `${cortar(texto, 499)}…` : texto)
  return empresas.length
}

// --- Asistente de ayuda (P-49, D-15 a D-17) ---------------------------------------------------------------------

/** Busca por palabras clave en la base de conocimiento, sin servicios externos. Si no encuentra, se ofrece hablar con un asesor. */
const VACIAS = new Set(('a al algo como con cual cuando cuanto de del donde el en es esta hay la las le lo los me mi mis necesito no o para por puedo que quiero se si sin '
  + 'su sus tengo tu un una uno y ya hola buenas buenos dias tardes gracias favor hacer hago').split(' '))
/** Se quitan para comparar raíces: «cancelo», «cancelar» y «cancelación» dan «cancel». La más larga primero. */
const TERMINACIONES = ('aciones iciones amientos imientos amiento imiento acion icion ando iendo aron ieron amos emos imos ados idos adas idas ada ado ida ido ar er ir as es os an en a e o s').split(' ')
export const palabras = (t: string): string[] => [...new Set(t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter((p) => p.length > 1 && !VACIAS.has(p)))]
/** Sin la terminación más larga que deje al menos 4 letras (D-23). */
export const raiz = (p: string): string => { const t = TERMINACIONES.find((x) => p.endsWith(x) && p.length - x.length >= 4); return t ? p.slice(0, -t.length) : p }
/** Iguales, una empieza por la otra (desde 4 letras) o misma raíz (desde 5). */
const coincide = (p: string, k: string) => k === p || (p.length >= 4 && k.length >= 4 && (p.startsWith(k) || k.startsWith(p))) || (p.length >= 5 && k.length >= 5 && raiz(p) === raiz(k))
const tipoDe = (u: Usuario) => u.empresa?.tipo ?? null
/** Entradas activas para un tipo de usuario; JCB las ve todas. */
const entradas = (tipo: string | null) => base.filas("SELECT * FROM conocimiento WHERE activo AND deleted_at IS NULL AND ($1::text IS NULL OR aplica_a IN ($1, 'ambos')) ORDER BY orden, id", [tipo])
export const temas = async (u: Usuario) => (await entradas(tipoDe(u))).map(({ id, pregunta }) => ({ id, pregunta }))

/** Cada palabra pesa menos cuantos más temas la tienen: una propia de un tema decide más que una común a varios. */
export async function buscarRespuesta(pregunta: string, tipo: string | null): Promise<Fila | null> {
  const suyas = palabras(pregunta)
  if (!suyas.length) return null
  const lista = (await entradas(tipo)).map((c) => ({ c, claves: palabras(c.palabras_clave) }))
  const tiene = (claves: string[], p: string) => claves.some((k) => coincide(p, k))
  const peso = new Map(suyas.map((p) => [p, 1 / Math.max(1, lista.filter((x) => tiene(x.claves, p)).length)]))
  let [mejor, puntaje] = [null as Fila | null, 0]
  for (const x of lista) {
    const n = suyas.filter((p) => tiene(x.claves, p)).reduce((t, p) => t + peso.get(p)!, 0)
    if (n > puntaje + 0.0001) [mejor, puntaje] = [x.c, n]
  }
  return mejor
}
/** Texto con los datos vigentes: {videos} (límites de los planes) y {horas_reclamo}. */
export async function textoRespuesta(c: Fila): Promise<string> {
  let t: string = c.respuesta
  if (t.includes('{videos}')) {
    const planes = await base.filas("SELECT nombre, video_max_segundos AS s FROM planes WHERE tipo = 'fabricante' ORDER BY orden, id")
    t = t.replaceAll('{videos}', planes.map((p) => `${p.nombre}: ${p.s ? `hasta ${Math.trunc(p.s / 60)}:${String(p.s % 60).padStart(2, '0')} min` : 'sin video'}`).join('; '))
  }
  return t.replaceAll('{horas_reclamo}', await horasReclamo())
}
/** Responde y registra la consulta (D-16). Con un tema elegido no se busca. */
export async function preguntar(u: Usuario, pregunta: string | null, tema: number | null) {
  const c = tema ? (await entradas(tipoDe(u))).find((x) => x.id === tema) ?? null : await buscarRespuesta(pregunta ?? '', tipoDe(u))
  const id = await insertar(base, 'consultas_asistente', { user_id: u.id, empresa_type: u.empresa?.tipo, empresa_id: u.empresa?.id, pregunta: cortar((pregunta || c?.pregunta || '').trim(), 500), conocimiento_id: c?.id })
  return { consulta_id: id, encontrada: c !== null, pregunta: c?.pregunta ?? null, respuesta: c ? await textoRespuesta(c) : 'No encontré una respuesta para eso. Prueba con otras palabras o habla con un asesor de JCB.' }
}
export async function consulta(id: number, tx: Base = base): Promise<Fila> {
  const c = await tx.una(`SELECT q.*, k.pregunta AS tema, t.codigo AS ticket FROM consultas_asistente q LEFT JOIN conocimiento k ON k.id = q.conocimiento_id LEFT JOIN tickets t ON t.id = q.ticket_id WHERE q.id = $1${tx === base ? '' : ' FOR UPDATE OF q'}`, [id])
  if (!c) throw new ErrorApi(404, 'El registro no existe.')
  return c
}
const exigirPropia = (c: Fila, u: Usuario) => { if (c.user_id !== u.id) throw new ErrorApi(403, 'Esa consulta no es tuya.') }
export async function valorar(u: Usuario, c: Fila, util: boolean): Promise<void> {
  exigirPropia(c, u)
  await actualizar(base, 'consultas_asistente', c.id, { util })
}
/** «Hablar con un asesor» (D-17): un ticket con la pregunta, enlazado a la consulta. */
export async function derivar(c: Contexto, id: number, detalle: string | null): Promise<{ id: number; codigo: string }> {
  const t = await transaccion(async (tx) => {
    const q = await consulta(id, tx)
    exigirPropia(q, c.usuario)
    if (q.ticket_id) throw errorValidacion({ consulta: `Esta consulta ya está en el ticket ${q.ticket}.` })
    const corta = [...q.pregunta].length > 120 ? `${cortar(q.pregunta, 120).trimEnd()}...` : q.pregunta
    const nuevo = await insertarTicket(tx, c, { asunto: `Consulta del asistente: ${corta}`,
      mensaje: `Pregunta al asistente: ${q.pregunta}\n${q.tema ? `El asistente respondió: «${q.tema}».` : 'El asistente no encontró respuesta.'}${detalle ? `\n\n${detalle}` : ''}` })
    await actualizar(tx, 'consultas_asistente', id, { ticket_id: nuevo.id })
    return nuevo
  })
  await t.avisar()
  return t
}
export async function guardarConocimiento(c: Contexto, d: Fila, id?: number): Promise<void> {
  await transaccion(async (tx) => {
    const autor = { updated_by: c.usuario.id }
    if (id) await actualizar(tx, 'conocimiento', id, { ...d, ...autor })
    const registro = id ?? await insertar(tx, 'conocimiento', { ...d, ...autor, created_by: c.usuario.id })
    await anotar(tx, c, `${id ? 'Editó en' : 'Agregó a'} la base del asistente: ${d.pregunta}`, 'Asistente de ayuda', ['Conocimiento', registro])
  })
}
export async function conocimiento(id: number): Promise<Fila> {
  const k = await base.una('SELECT * FROM conocimiento WHERE id = $1 AND deleted_at IS NULL', [id])
  if (!k) throw new ErrorApi(404, 'El registro no existe.')
  return k
}
