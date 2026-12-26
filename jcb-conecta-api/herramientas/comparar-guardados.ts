import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Redis } from 'ioredis'
import pg from 'pg'
import { config } from '../src/config.ts'

/**
 * Hace los mismos guardados en Laravel y en Node, cada uno con su copia de la base, y compara las respuestas y lo que quedó
 * en las tablas. Nunca corre sobre la base de trabajo: las dos bases deben llamarse «cmp_…».
 * No incluye los casos en que Laravel falla y Node no (E64 a E66): textos en campos de número, invitar sin «rubro» y repetir la
 * dirección principal.
 * Uso: TOKENS="admin=…,comprador=…,fabricante=…" ARCHIVOS="foto.jpg,video.mp4,video-largo.mp4" node --env-file=.env herramientas/comparar-guardados.ts <Laravel> <Node> cmp_l cmp_n
 */
const [a, b, baseA, baseB] = process.argv.slice(2) as [string, string, string, string]
if (![baseA, baseB].every((x) => /^cmp_/.test(x ?? ''))) throw new Error('Las bases a comparar deben ser copias llamadas «cmp_…».')
const tokens = Object.fromEntries((process.env.TOKENS ?? '').split(',').map((t) => [t.slice(0, t.indexOf('=')), t.slice(t.indexOf('=') + 1)]))
const [foto, video, largo] = (process.env.ARCHIVOS ?? '').split(',').map((r) => readFileSync(r))
const bases = [baseA, baseB].map((database) => new pg.Pool({ ...config.base, database, max: 2 }))
const redis = new Redis(process.env.REDIS_COMPARAR ?? 'redis://127.0.0.1:6390/14')

const CLAVE = 'clave-de-comparacion'
const normal = (v: unknown): unknown => typeof v === 'string'
  ? v.replace(/(expires|signature)=\w+/g, '$1=').replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22}/g, 'UUID').replace(/^(\d{4}-\d\d-\d\d)[T ]\d\d:\d\d:.*/, '$1').replace(/127\.0\.0\.1(:\d+)?/g, 'servidor')
  : Array.isArray(v) ? v.map(normal) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normal(x)])) : v
function diferencias(x: any, y: any, donde = ''): string[] {
  if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => diferencias(x[k], y[k], `${donde}.${k}`))
  return Object.is(x, y) ? [] : [`${donde || 'cuerpo'}: ${JSON.stringify(x)?.slice(0, 200)} | ${JSON.stringify(y)?.slice(0, 200)}`]
}
let iguales = 0
let distintas = 0
const informar = (que: string, d: string[]) => { if (d.length) { distintas++; console.log(`${que}\n    ${d.slice(0, 6).join('\n    ')}`) } else iguales++ }

type Campos = Record<string, string | Blob | Blob[] | string[]>
async function hacer(quien: string, metodo: string, ruta: string, cuerpo?: object | Campos, formulario = false) {
  const [x, y] = await Promise.all([a, b].map(async (servidor) => {
    let body: FormData | string | undefined
    if (formulario) {
      const f = new FormData()
      for (const [k, v] of Object.entries(cuerpo as Campos)) for (const e of Array.isArray(v) ? v : [v]) f.append(k, e as string)
      body = f
    } else if (cuerpo) body = JSON.stringify(cuerpo)
    const r = await fetch(`${servidor}/api/${ruta}`, { method: metodo, body, headers: { accept: 'application/json', ...(formulario ? {} : { 'content-type': 'application/json' }), ...(tokens[quien] ? { authorization: `Bearer ${tokens[quien]}` } : {}) } })
    const t = await r.text()
    return { estado: r.status, cuerpo: normal(r.headers.get('content-type')?.includes('json') ? JSON.parse(t) : `${t.length} letras`) }
  }))
  informar(`${quien} ${metodo} ${ruta} ${JSON.stringify(cuerpo)?.slice(0, 120) ?? ''}`, diferencias(x, y))
  await redis.flushdb()
}
const enviar = (quien: string, ruta: string, campos: Campos) => hacer(quien, 'POST', ruta, campos, true)
const sql = (consulta: string) => Promise.all(bases.map((p) => p.query(consulta)))
const archivo = (b: Buffer | undefined, nombre: string) => new File([new Uint8Array(b!)], nombre)
const pdf = (nombre = 'documento.pdf') => archivo(Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'), nombre)
const jpg = (nombre = 'foto.jpg') => archivo(foto, nombre)

// --- Productos -----------------------------------------------------------------------------------------------------
const P: Campos = { nombre: 'Casaca de comparación', categoria_id: '1', precio_unitario: '11.80', precio_incluye_impuesto: '1', pedido_minimo: '100', tallas: 'S-XL', composicion: 'Algodón ', gramaje: '', dias_produccion: '20', capacidad_mensual: '12000' }
const variante = (i: number, c: string, t: string, s: string) => ({ [`variantes[${i}][color]`]: c, [`variantes[${i}][talla]`]: t, [`variantes[${i}][stock]`]: s })
for (const mal of [{}, { nombre: 'x'.repeat(161), categoria_id: '', precio_unitario: '-1', precio_incluye_impuesto: 'quizá', pedido_minimo: '1.5' }, { ...P, categoria_id: '9999', precio_unitario: '100000.01', pedido_minimo: '0', dias_produccion: '366', capacidad_mensual: '-3' },
  { ...P, precio_unitario: '1e3', pedido_minimo: '+5' }, { ...P, precio_unitario: ' 12.5 ', pedido_minimo: '007' }, { ...P, precio_unitario: '1,5' }, { ...P, 'imagenes[]': [jpg(), jpg(), jpg(), jpg(), jpg()] }, { ...P, 'imagenes[]': [pdf('foto.jpg')] }, { ...P, 'imagenes[]': [archivo(foto, 'foto.exe')] },
  { ...P, imagenes: jpg() }, { ...P, imagenes: 'texto' }, { ...P, video: jpg('v.mp4') }, { ...P, video: 'texto' }, { ...P, video: archivo(largo, 'largo.mp4') }, { ...P, video_duracion_segundos: '99999999' }, { ...P, quitar_video: '1', 'quitar_imagenes[]': ['1'] },
  { ...P, ...variante(0, '', 'M', '-1') }, { ...P, 'variantes[0][color]': 'Rojo' }, { ...P, variantes: 'x' }, { ...P, nombre: 'Escríbeme al 987 654 321', tallas: 'www.x.com' }, { ...P, ...variante(0, 'ana@x.com', 'M', '1') }, { ...P, nombre: '   ' }, { ...P, 'nombre[a]': 'x' }] as Campos[]) await enviar('fabricante', 'mis-productos', mal)
await enviar('fabricante', 'mis-productos', { ...P, 'imagenes[]': [jpg('uno ñ.jpg'), jpg()], video: archivo(video, 'v.mp4'), ...variante(0, 'Rojo', 'M', '10'), ...variante(1, 'Azul', 'L', '0') })
await enviar('fabricante', 'mis-productos', { nombre: 'Mínimo', categoria_id: '2', precio_unitario: '0.5', precio_incluye_impuesto: '0', pedido_minimo: '1' })
const [nuevo] = (await sql("SELECT id FROM productos WHERE nombre = 'Casaca de comparación' ORDER BY id LIMIT 1")).map((r) => r.rows[0]?.id)
await hacer('fabricante', 'GET', 'mis-productos'); await hacer('fabricante', 'GET', `mis-productos/${nuevo}`)
for (const cuerpo of [{}, { decision: 'x' }, { decision: 'rechazar', motivo: 'x'.repeat(256) }, { decision: 'rechazar', motivo: 'Foto borrosa' }, { decision: 'publicar' }]) await hacer('admin', 'PATCH', `catalogo-admin/${nuevo}/moderar`, cuerpo)
await enviar('fabricante', `mis-productos/${nuevo}`, P)
await hacer('admin', 'PATCH', `catalogo-admin/${nuevo}/moderar`, { decision: 'publicar', motivo: 'no se usa' })
await enviar('fabricante', `mis-productos/${nuevo}`, { ...P, precio_unitario: '9.99', composicion: '' })
await enviar('fabricante', `mis-productos/${nuevo}`, { ...P, 'quitar_imagenes[]': ['1', '99999'] })
await enviar('fabricante', `mis-productos/${nuevo}`, { ...P, 'imagenes[]': [jpg(), jpg(), jpg()] })
await enviar('fabricante', `mis-productos/${nuevo}`, { ...P, quitar_video: '1', 'imagenes[]': [jpg()], ...variante(0, 'Verde', 'S', '5') })
await enviar('fabricante', 'mis-productos/1', { ...P, nombre: 'Polo con órdenes' }); await enviar('fabricante', 'mis-productos/99999', P); await enviar('comprador', 'mis-productos', P)
for (const [m, r] of [['PATCH', 'mis-productos/1/pausa'], ['PATCH', 'mis-productos/1/pausa'], ['DELETE', 'mis-productos/1'], ['DELETE', `mis-productos/${nuevo}`], ['DELETE', `mis-productos/${nuevo}`], ['PATCH', 'mis-productos/abc/pausa']] as const) await hacer('fabricante', m, r)
await hacer('admin', 'PATCH', 'catalogo-admin/1/moderar', { decision: 'publicar' })
await hacer('admin', 'PATCH', 'catalogo-admin/99999/moderar', { decision: 'publicar' })

// --- Catálogo ------------------------------------------------------------------------------------------------------
for (const q of ['', 'q=POLO', 'q=confección', 'q=%25', 'q=_', 'q=a%5Cb', 'categoria_id=1', 'categoria_id=abc', 'categoria_id=0', 'precio_max=5', 'precio_max=0', 'precio_max=x', 'solo_favoritos=true', 'solo_favoritos=1', 'solo_favoritos=0', 'orden=precio_asc', 'orden=precio_desc', 'orden=', 'orden=z', 'fabricante_id=1&q=polo']) await hacer('comprador', 'GET', `catalogo?${q}`)
for (const [m, r] of [['POST', 'favoritos/1'], ['GET', 'favoritos'], ['GET', 'catalogo?solo_favoritos=1'], ['GET', 'catalogo/1'], ['POST', 'favoritos/1'], ['POST', 'favoritos/2'], ['POST', 'favoritos/99999'], ['GET', 'recomendados'], ['GET', 'fabricantes-verificados/1']] as const) await hacer('comprador', m, r)
for (const r of ['recomendaciones', 'recomendaciones?comprador_id=2', 'recomendaciones?comprador_id=x', 'catalogo/1', 'catalogo/2']) await hacer('admin', 'GET', r)

// --- Mi empresa ----------------------------------------------------------------------------------------------------
const F = { contacto: 'Rosa', ciudad: 'Lima', punto_produccion: 'Jr. Uno 1' }
for (const c of [{}, F, { ...F, banco: 'BCP' }, { ...F, banco: 'BCP', cuenta_titular: 'Uno', cuenta_numero: '19', cuenta_moneda: 'EUR' }, { ...F, telefono: 'x', direccion: 'y'.repeat(300) }, { ...F, banco: 'BCP', cuenta_titular: 'Uno', cuenta_numero: '191-123456-0-11', cuenta_moneda: 'PEN' },
  { ...F, contacto: ['x'], ciudad: 5 }]) await hacer('fabricante', 'PUT', 'mi-empresa', c)
for (const c of [{}, { contacto: 'Ana', ciudad: 'Caracas' }, { contacto: 'Ana', ciudad: 'Caracas', punto_produccion: 'x', banco: 'y' }, { contacto: 'Ana', ciudad: 'Caracas', telefono: '+58 412 5551234', direccion: 'Av. Uno' }]) await hacer('comprador', 'PUT', 'mi-empresa', c)
for (const c of [{}, { nombre: 'Depósito' }, { nombre: 'Almacén', direccion: 'Calle 2, Valencia' }, { nombre: 'x'.repeat(200) }]) await hacer('comprador', 'POST', 'mi-empresa/direcciones', c)
await hacer('comprador', 'GET', 'mi-empresa/direcciones')
const [dir] = (await sql("SELECT id FROM direcciones_entrega WHERE nombre = 'Almacén' ORDER BY id DESC LIMIT 1")).map((r) => r.rows[0]?.id)
for (const id of [dir, 99999]) await hacer('comprador', 'PATCH', `mi-empresa/direcciones/${id}/principal`)
await hacer('comprador', 'GET', 'mi-empresa/direcciones')
for (const c of [{}, { tipo: 'ficha_ruc' }, { tipo: 'registro_mercantil', archivo: pdf() }, { tipo: 'ficha_ruc', archivo: 'x' }, { tipo: 'ficha_ruc', archivo: archivo(video, 'a.pdf') }, { tipo: 'ficha_ruc', archivo: pdf('a.txt') }, { tipo: 'ficha_ruc', archivo: pdf('ficha ñandú "1".pdf') }, { tipo: 'ficha_ruc', archivo: jpg('b.jpeg') }] as Campos[]) await enviar('fabricante', 'mi-empresa/documentos', c)
await hacer('fabricante', 'GET', 'mi-empresa/verificacion')

// --- Fabricantes, compradores y registro -----------------------------------------------------------------------------
for (const c of [{}, { nombre: 'Taller Comparado', correo: 'x' }, { nombre: 'Taller Comparado', correo: 'Taller@Comparado.test', rubro: '' }, { nombre: 'Taller Comparado', correo: 'taller@comparado.test', rubro: 'Polos' }, { nombre: 'Otro', correo: 'admin@jcbconecta.local', rubro: null }]) await hacer('admin', 'POST', 'fabricantes/invitar', c)
await sql(`UPDATE invitaciones SET token_hash = '${createHash('sha256').update(CLAVE).digest('hex')}' WHERE id = (SELECT max(id) FROM invitaciones)`)
await hacer('nadie', 'GET', `registro/invitacion/${CLAVE}`); await hacer('nadie', 'GET', 'registro/opciones')
const COMUN = { acepta_terminos: '1', acepta_datos: '1', acepta_veracidad: '1', contacto_nombres: ' Rosa  María ', contacto_apellidos: 'Pérez', contacto_cargo: 'Gerente', telefono: '+51 987 654 321', ciudad: 'Lima', direccion: 'Jr. Uno 1' }
const RF: Campos = { ...COMUN, tipo: 'fabricante', invitacion: CLAVE, contacto_pais: 'Perú', contacto_tipo_documento: 'DNI', contacto_documento: '45678912', correo: 'nuevo@comparado.test', razon_social: 'Comparado SAC', identificador: '20111111119', rubro: 'Polos', banco: 'BCP', cuenta_moneda: 'PEN',
  cuenta_numero: '191-0000000-0-00', cuenta_detracciones: '00-000-000000', 'documentos[ficha_ruc]': pdf(), 'documentos[documento_representante]': pdf('dni.pdf'), 'documentos[fotos_taller]': jpg(), 'documentos[carta_responsabilidad]': pdf() }
const RC: Campos = { ...COMUN, tipo: 'comprador', contacto_pais: 'Venezuela', contacto_tipo_documento: 'Cédula', contacto_documento: 'v-12345678', correo: 'Compra@comparado.test', razon_social: 'Compra Comparada CA', identificador: 'J-99999999-9', 'documentos[registro_mercantil]': pdf(), 'documentos[cedula_representante]': jpg(), 'documentos[carta_comprador]': pdf() }
const sin = (c: Campos, ...k: string[]): Campos => Object.fromEntries(Object.entries(c).filter(([x]) => !k.includes(x)))
for (const c of [{}, { tipo: 'x' }, { tipo: 'fabricante' }, { tipo: 'comprador' }, sin(RF, 'invitacion'), { ...RF, invitacion: 'no-existe' }, { ...RF, identificador: '123', contacto_documento: '1', telefono: 'abc' }, { ...RF, contacto_pais: 'Venezuela' }, { ...RF, contacto_pais: 'Chile' }, { ...RF, cuenta_moneda: 'EUR', cuenta_numero: '1' }, sin(RF, 'banco', 'cuenta_numero'),
  sin(RF, 'documentos[ficha_ruc]'), { ...RF, 'documentos[ficha_ruc]': archivo(Buffer.from('<?php'), 'a.pdf') }, { ...RF, 'documentos[inventado]': pdf() }, { ...RC, identificador: 'x', acepta_terminos: 'no' }, { ...RC, correo: 'admin@jcbconecta.local' }, { ...RC, banco: 'BCP' }, sin(RC, 'documentos[carta_comprador]', 'documentos[cedula_representante]'), { ...RC, contacto_documento: '12' }, { ...RC, codigo_referido: 'demasiado-largo-x' }] as Campos[]) await enviar('nadie', 'registro', c)
await enviar('nadie', 'registro', RF); await enviar('nadie', 'registro', { ...RC, codigo_referido: 'no-existe' }); await enviar('nadie', 'registro', { ...RC, correo: 'z@comparado.test' }); await enviar('nadie', 'registro', { ...RF, correo: 'y@comparado.test' })

const [f] = (await sql("SELECT id FROM fabricantes WHERE razon_social = 'Comparado SAC'")).map((r) => r.rows[0]?.id)
const [c] = (await sql("SELECT id FROM compradores WHERE razon_social = 'Compra Comparada CA'")).map((r) => r.rows[0]?.id)
await hacer('admin', 'GET', `evaluacion/${f}`)
for (const d of [{}, { decision: 'x' }, { decision: 'aprobar' }, { decision: 'pedir_informacion' }, { decision: 'pedir_informacion' }]) await hacer('admin', 'POST', `evaluacion/${f}/decision`, d)
const documentos = async (tipo: string, id: number) => (await sql(`SELECT id FROM empresa_documentos WHERE documentable_type = '${tipo}' AND documentable_id = ${id} AND deleted_at IS NULL ORDER BY id`))[0]!.rows.map((r) => r.id as number)
for (const d of await documentos('fabricante', f)) await hacer('admin', 'PATCH', `evaluacion/${f}/documentos/${d}`, { verificado: true })
const [doc] = await documentos('fabricante', f)
for (const x of [{}, { verificado: 'x' }, { verificado: false }, { verificado: 1 }]) await hacer('admin', 'PATCH', `evaluacion/${f}/documentos/${doc}`, x)
await hacer('admin', 'PATCH', `evaluacion/1/documentos/${doc}`, { verificado: true })
const criterios = (await sql('SELECT id FROM evaluacion_criterios ORDER BY id'))[0]!.rows.map((r) => r.id as number)
const puntos = (n: unknown) => ({ puntajes: Object.fromEntries(criterios.map((x) => [x, n])) })
for (const x of [{}, { puntajes: [] }, { puntajes: 'x' }, puntos(6), puntos('a'), puntos(1.5), { puntajes: { 999: 3 } }, { puntajes: { [criterios[0]!]: 4 } }, puntos(2), puntos(4), puntos(4)]) await hacer('admin', 'PUT', `evaluacion/${f}/puntajes`, x)
await hacer('admin', 'POST', `evaluacion/${f}/decision`, { decision: 'aprobar' }); await hacer('admin', 'POST', `evaluacion/${f}/decision`, { decision: 'rechazar' })
for (const x of [{}, { accion: 'x' }, { accion: 'suspender' }, { accion: 'suspender' }, { accion: 'reactivar' }, { accion: 'aprobar' }]) await hacer('admin', 'PATCH', `fabricantes/${f}/estado`, x)
for (const x of [{}, { plan_id: 1 }, { plan_id: 5 }, { plan_id: 5 }, { plan_id: 999 }]) { await hacer('admin', 'PATCH', `fabricantes/${f}/plan`, x); await hacer('admin', 'PATCH', `compradores/${c}/plan`, x) }
await hacer('admin', 'GET', `compradores/${c}/documentos`)
await hacer('admin', 'PATCH', `compradores/${c}/estado`, { accion: 'aprobar' })
for (const d of await documentos('comprador', c)) await hacer('admin', 'PATCH', `compradores/${c}/documentos/${d}`, { verificado: true })
await enviar('admin', `compradores/${c}/documentos`, { tipo: 'registro_mercantil', archivo: pdf('nuevo.pdf') })
for (const accion of ['aprobar', 'suspender', 'reactivar', 'rechazar']) await hacer('admin', 'PATCH', `compradores/${c}/estado`, { accion })
for (const r of ['fabricantes', 'compradores', 'evaluacion', `empresas/fabricante/${f}`, `empresas/comprador/${c}`, 'notificaciones', 'mis-productos']) await hacer('admin', 'GET', r)
await hacer('fabricante', 'PATCH', `fabricantes/${f}/estado`, { accion: 'suspender' })

// --- Lo que quedó en las tablas --------------------------------------------------------------------------------------
console.log(`Respuestas: ${iguales} iguales, ${distintas} distintas.`)
iguales = distintas = 0
const FUERA = ['personal_access_tokens', 'cache', 'cache_locks', 'sessions', 'jobs', 'migrations', 'failed_jobs', 'job_batches']
const AZAR = ['password', 'token_hash', 'token', 'remember_token', 'ip', 'agente', 'user_agent']
const tablas = (await bases[0]!.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")).rows.map((r) => r.tablename as string).filter((t) => !FUERA.includes(t))
for (const t of tablas) {
  const [x, y] = await Promise.all(bases.map(async (p) => (await p.query(`SELECT to_jsonb(t) AS f FROM ${t} t ORDER BY 1`)).rows.map(({ f }) => {
    for (const k of AZAR) if (f[k]) f[k] = 'x'
    if (['fabricantes', 'compradores'].includes(t) && f.razon_social !== undefined && f.codigo_referido) f.codigo_referido = `${f.codigo_referido[0]}${f.codigo_referido.length}`
    return normal(f)
  }).sort((m: any, n: any) => (m.id ?? 0) - (n.id ?? 0))))
  informar(`tabla ${t} (${x!.length} | ${y!.length})`, diferencias(x, y))
}
console.log(`Tablas: ${iguales} iguales, ${distintas} distintas.`)
await Promise.all([...bases.map((p) => p.end()), redis.quit()])
