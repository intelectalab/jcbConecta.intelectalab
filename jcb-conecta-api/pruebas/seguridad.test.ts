import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { codigoDe, pasoActual } from '../src/totp.ts'
import { base, CLAVE, cerrarTodo, crearFabricante, crearOrden, crearProducto, crearUsuario, descargar, enviados, escenario, formulario, ingresar, limpiar, OFERTA, pdf, pedir, png, sesion, type Escenario } from './entorno.ts'

/** Revisión de seguridad del 27/12/2026: una prueba por hallazgo, E84 a E100. */
let e: Escenario
beforeEach(async () => { await limpiar(); e = await escenario() })
after(cerrarTodo)

type Campos = Parameters<typeof formulario>[0]
const HOY = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)
const enDias = (n: number) => new Date(Date.now() - 5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10)
const post = (token: string | undefined, ruta: string, cuerpo: object = {}) => pedir('POST', ruta, { token, cuerpo })
const forma = (token: string, ruta: string, campos: Campos) => pedir('POST', ruta, { token, formulario: formulario(campos) })
const ver = async (token: string, ruta: string) => (await pedir('GET', ruta, { token })).datos
const bien = (r: { estado: number; datos: any }) => assert.ok(r.estado < 300, `${r.estado} ${JSON.stringify(r.datos)}`)
const error = (r: { datos: any }, campo: string): string => r.datos.errors?.[campo]?.[0] ?? `sin error en ${campo}: ${JSON.stringify(r.datos)}`
const ultimo = async (tabla: string) => (await base.una(`SELECT max(id) AS id FROM ${tabla}`))!.id as number
/** Cambia niveles de un rol mientras dura la acción y los deja como estaban. */
async function conNiveles(rol: string, niveles: Record<string, string | null>, accion: () => Promise<void>): Promise<void> {
  const r = (await base.una('SELECT id FROM roles WHERE clave = $1', [rol]))!.id
  const claves = Object.keys(niveles)
  const antes = await base.filas('SELECT row_to_json(rm) AS fila FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id WHERE rm.rol_id = $1 AND m.clave = ANY($2)', [r, claves])
  const quitar = () => base.ejecutar('DELETE FROM rol_modulo WHERE rol_id = $1 AND modulo_id IN (SELECT id FROM modulos WHERE clave = ANY($2))', [r, claves])
  await quitar()
  try {
    for (const [m, n] of Object.entries(niveles)) if (n) await base.ejecutar("INSERT INTO rol_modulo (rol_id, modulo_id, seccion, nivel) SELECT $1, id, 'Prueba', $3 FROM modulos WHERE clave = $2", [r, m, n])
    await accion()
  } finally {
    await quitar()
    for (const a of antes) await base.ejecutar('INSERT INTO rol_modulo SELECT * FROM json_populate_record(NULL::rol_modulo, $1)', [JSON.stringify(a.fila)])
  }
}
const cancelar = async (orden: number) => { bien(await forma(e.comprador, `ordenes/${orden}/casos`, { tipo: 'Cancelación', motivo: 'Ya no necesito el pedido' })); return ultimo('casos') }
const anticipo = (orden: number, monto: number) => base.ejecutar("INSERT INTO anticipos (codigo, comprador_id, orden_id, monto, referencia, referencia_clave, fecha_pago, estado) VALUES ('AN-' || $2::int, $1, $2::int, $3, 'R' || $2::int, 'R' || $2::int, now(), 'Comprometido')", [e.com, orden, monto])

test('E84: con una cancelación en curso el fabricante no registra hitos; JCB sí, y al rechazarla vuelve a poder', async () => {
  const o = await crearOrden(e, 'A', 2)
  await anticipo(o.id, o.total)
  const caso = await cancelar(o.id)
  const siguiente = async (t: string) => (await ver(t, `ordenes/${o.id}`)).permisos.hito_siguiente
  assert.equal(await siguiente(e.fabricante), null)
  assert.match(error(await post(e.fabricante, `ordenes/${o.id}/hitos`, { numero: 3 }), 'numero'), /pidió cancelar esta orden/)
  assert.equal((await siguiente(e.admin)).numero, 3)
  bien(await post(e.admin, `ordenes/${o.id}/hitos`, { numero: 3 }))
  await base.ejecutar("UPDATE casos SET estado = 'Rechazado' WHERE id = $1", [caso])
  assert.equal((await siguiente(e.fabricante)).numero, 4)
})

test('E85: JCB ve lo pagado al taller aunque la producción no empezara; el comprador no, y el reembolso no cambia', async () => {
  const o = await crearOrden(e, 'A', 1)
  await anticipo(o.id, 500)
  await base.ejecutar("INSERT INTO pagos_fabricante (orden_id, fecha, monto, referencia, concepto) VALUES ($1, now(), 300, 'T-9', 'Anticipo')", [o.id])
  const caso = await cancelar(o.id)
  const r = async (t: string) => (await ver(t, `casos/${caso}`)).reembolso
  const visto = async (t: string) => { const x = await r(t); return [x.monto_anticipo, x.pagado_taller, x.asume_jcb, x.reembolso] }
  assert.deepEqual(await visto(e.admin), [500, 300, 300, 500])
  assert.deepEqual(await visto(e.comprador), [500, 0, 0, 500])
  assert.equal(await r(e.fabricante), null)
  await base.ejecutar('UPDATE ordenes SET hito_actual = 2 WHERE id = $1', [o.id])
  assert.deepEqual(await visto(e.admin), [500, 300, 0, 200])
  assert.deepEqual(await visto(e.comprador), [500, 300, 0, 200])
})

test('E86: un plan sin cobro exige el permiso de aprobar membresías, un motivo y una fecha de vencimiento', async () => {
  const planes = await base.filas("SELECT id FROM planes WHERE tipo = 'comprador' ORDER BY orden, id")
  const cambiar = (cuerpo: object, token = e.admin) => pedir('PATCH', `compradores/${e.com}/plan`, { token, cuerpo: { plan_id: planes[2]!.id, motivo: 'Cortesía de lanzamiento', plan_hasta: enDias(30), ...cuerpo } })
  await conNiveles('finanzas', { compradores: 'editar', membresias: 'editar' }, async () => {
    assert.equal((await ver(e.finanzas, 'compradores')).puede_cambiar_plan, false)
    assert.equal((await cambiar({}, e.finanzas)).estado, 403)
  })
  assert.equal((await ver(e.admin, 'compradores')).puede_cambiar_plan, true)
  assert.ok((await cambiar({ motivo: '' })).datos.errors.motivo)
  assert.match(error(await cambiar({ plan_hasta: null }), 'plan_hasta'), /hasta cuándo/)
  assert.match(error(await cambiar({ plan_hasta: enDias(-1) }), 'plan_hasta'), /anterior a hoy/)
  assert.match(error(await cambiar({ plan_hasta: enDias(400) }), 'plan_hasta'), /12 meses/)
  bien(await cambiar({}))
  const plan = () => base.una('SELECT plan_id, plan_hasta::text AS hasta FROM compradores WHERE id = $1', [e.com])
  assert.deepEqual(await plan(), { plan_id: planes[2]!.id, hasta: enDias(30) })
  assert.match((await base.una("SELECT accion FROM bitacora WHERE accion LIKE 'Plan de%'"))!.accion, /sin cobro\. Motivo: Cortesía de lanzamiento/)
  bien(await cambiar({ plan_id: planes[0]!.id }))
  assert.deepEqual(await plan(), { plan_id: planes[0]!.id, hasta: null })
})

test('E89: con «Equipo: aprobar» no se crean personas ni se cambian roles o permisos; solo un Administrador', async () => {
  const roles = Object.fromEntries((await base.filas('SELECT clave, id FROM roles')).map((r) => [r.clave, r.id]))
  const yo = (await base.una("SELECT id FROM users WHERE email = 'finanzas@prueba.local'"))!.id
  await conNiveles('finanzas', { equipo: 'aprobar' }, async () => {
    assert.equal((await pedir('GET', 'equipo', { token: e.finanzas })).estado, 200)
    const r = [await post(e.finanzas, 'equipo', { nombre: 'Otra', correo: 'otra@prueba.local', rol_id: roles.administrador }),
      await pedir('PATCH', `equipo/${yo}`, { token: e.finanzas, cuerpo: { rol_id: roles.administrador } }),
      await pedir('PUT', 'equipo/permisos', { token: e.finanzas, cuerpo: { rol_id: roles.finanzas, modulo: 'configuracion', nivel: 'aprobar' } })]
    assert.deepEqual(r.map((x) => [x.estado, x.datos.message]), r.map(() => [403, 'Solo un Administrador puede cambiar el equipo y sus permisos.']))
  })
  assert.equal((await base.una('SELECT rol_id FROM users WHERE id = $1', [yo]))!.rol_id, roles.finanzas)
})

test('E90: el color y la talla pasan el filtro de contacto, y la contraparte no ve el nombre de los archivos', async () => {
  const cotizar = (color: string, talla = 'M') => post(e.comprador, 'cotizaciones', { producto_id: e.producto, variantes: [{ color, talla, cantidad: 200 }] })
  assert.equal((await cotizar('WhatsApp 999888777')).estado, 422)
  assert.equal((await cotizar('Rojo', 'ana@gmail.com')).estado, 422)
  assert.equal((await cotizar('Azul marino')).estado, 201)

  const o = await crearOrden(e, 'A', 2)
  bien(await forma(e.fabricante, `ordenes/${o.id}/evidencias`, { archivo: png('llamar 999888777.png') }))
  const [suyo, ajeno] = [await ver(e.fabricante, `ordenes/${o.id}`), await ver(e.comprador, `ordenes/${o.id}`)]
  assert.equal(suyo.evidencias[0].nombre, 'llamar 999888777.png')
  assert.equal(ajeno.evidencias[0].nombre, 'Foto.png')
  assert.ok(!JSON.stringify(ajeno).includes('999888777'))

  bien(await forma(e.comprador, `ordenes/${o.id}/casos`, { tipo: 'Cancelación', motivo: 'Ya no necesito el pedido', evidencia: pdf('ana gmail.pdf') }))
  const caso = await ultimo('casos')
  const adjunto = async (t: string) => (await ver(t, `casos/${caso}`)).mensajes[0].adjunto.nombre
  assert.deepEqual([await adjunto(e.comprador), await adjunto(e.admin), await adjunto(e.fabricante)], ['ana gmail.pdf', 'ana gmail.pdf', 'Adjunto.pdf'])
  const bajado = await descargar(`casos/adjuntos/${await ultimo('caso_mensajes')}`, e.fabricante)
  assert.equal(bajado.estado, 200)
  assert.ok(!String(bajado.cabeceras['content-disposition']).includes('gmail'))
})

test('E91: al cerrar sesión, el token deja de servir en el servidor', async () => {
  bien(await post(e.comprador, 'auth/logout'))
  assert.equal((await pedir('GET', 'auth/yo', { token: e.comprador })).estado, 401)
})

test('E92: restablecer, la carta y las recomendaciones no dicen si un correo o una empresa ya existen', async () => {
  const u = await crearUsuario('comprador', { empresa: e.com })
  const restablecer = (correo: string) => pedir('POST', 'auth/restablecer', { cuerpo: { token: 'inventado', correo, password: 'Nueva-Clave-456', password_confirmation: 'Nueva-Clave-456' } })
  const [si, no] = [await restablecer(u.email), await restablecer('nadie@prueba.local')]
  assert.deepEqual([si.estado, si.datos], [no.estado, no.datos])

  const carta = { tipo: 'fabricante', banco: 'BCP', cuenta_moneda: 'PEN', cuenta_numero: '191-0000000-0-00', sin_detracciones: '1', contacto_pais: 'Perú', contacto_tipo_documento: 'DNI', contacto_documento: '45678912', contacto_nombres: 'Ana', contacto_apellidos: 'Pérez', contacto_cargo: 'Gerente', telefono: '+58 412 1234567',
    correo: u.email, razon_social: 'Otra', identificador: '20999999991', ciudad: 'Lima', direccion: 'Calle 1' }
  assert.equal((await descargar('registro/carta', undefined, carta)).estado, 200)

  // «Textiles Uno» ya está en la plataforma; «Nadie SAC», no. Quien recomienda recibe lo mismo; JCB sabe el motivo.
  const recomendar = (nombre: string) => post(e.comprador, 'recomienda', { nombre, tipo: 'Fabricante' })
  const [existe, nueva] = [await recomendar('Textiles Uno'), await recomendar('Nadie SAC')]
  bien(existe)
  assert.deepEqual([existe.estado, JSON.stringify(existe.datos).replace('Textiles Uno', 'X')], [nueva.estado, JSON.stringify(nueva.datos).replace('Nadie SAC', 'X')])
  const id = async (nombre: string) => (await base.una('SELECT id FROM referidos WHERE nombre = $1', [nombre]))!.id
  assert.match(error(await post(e.admin, `referidos/${await id('Textiles Uno')}/estado`, { estado: 'Registrado' }), 'estado'), /ya estaba en la plataforma/)
  bien(await post(e.admin, `referidos/${await id('Nadie SAC')}/estado`, { estado: 'Registrado' }))
  assert.ok((await ver(e.admin, 'notificaciones')).items.some((n: { texto: string }) => n.texto.includes('Textiles Uno') && n.texto.includes('ya estaba')))
})

test('E93: cambiar la cuenta bancaria y activar los dos pasos piden la contraseña, con tope de fallos y aviso por correo', async () => {
  const datos = { contacto: 'Rosa', ciudad: 'Lima', punto_produccion: 'Jr. Uno 1', banco: 'BCP', cuenta_titular: 'Uno', cuenta_numero: '191-000000', cuenta_moneda: 'PEN' }
  const guardar = (mas: object = {}) => pedir('PUT', 'mi-empresa', { token: e.fabricante, cuerpo: { ...datos, ...mas } })
  assert.match(error(await guardar(), 'password_actual'), /escribe tu contraseña actual/)
  assert.equal(error(await guardar({ password_actual: 'mala' }), 'password_actual'), 'La contraseña no es correcta.')
  assert.equal((await base.una('SELECT cuenta_numero FROM fabricantes WHERE id = $1', [e.fab]))!.cuenta_numero, null)
  enviados.length = 0
  bien(await guardar({ password_actual: CLAVE }))
  const correo = (await base.una('SELECT email FROM users WHERE fabricante_id = $1', [e.fab]))!.email
  assert.ok(enviados.some((m) => m.para === correo && m.asunto.includes('cambió tu cuenta bancaria')))
  // Sin tocar la cuenta no se pide.
  bien(await guardar({ contacto: 'Rosa Díaz' }))

  assert.ok((await post(e.comprador, 'cuenta/dos-pasos')).datos.errors.password_actual)
  const iniciar = (password_actual: string) => post(e.comprador, 'cuenta/dos-pasos', { password_actual })
  // Varios intentos a la vez tampoco pasan del tope, y entonces ni la correcta sirve.
  const r = await Promise.all(Array.from({ length: 8 }, () => iniciar('mala')))
  assert.deepEqual(r.map((x) => x.estado).sort(), [422, 422, 422, 422, 422, 429, 429, 429])
  assert.equal((await iniciar(CLAVE)).estado, 429)
  assert.equal((await pedir('PUT', 'cuenta/password', { token: e.comprador, cuerpo: { password_actual: CLAVE, password: 'Nueva-Clave-456', password_confirmation: 'Nueva-Clave-456' } })).estado, 429)

  const otra = await crearUsuario('comprador', { empresa: e.com })
  const token = (await ingresar(otra.email)).datos.token
  const { secreto } = (await post(token, 'cuenta/dos-pasos', { password_actual: CLAVE })).datos
  bien(await post(token, 'cuenta/dos-pasos/confirmar', { codigo: codigoDe(secreto, pasoActual()) }))
})

test('E94: restaurar de la papelera pide «Editar» en el módulo de origen', async () => {
  const p = await crearProducto(e.fab, '5.00', 'Casaca')
  await base.ejecutar('UPDATE productos SET deleted_at = now() WHERE id = $1', [p])
  const restaurar = () => post(e.finanzas, `papelera/productos/${p}/restaurar`)
  await conNiveles('finanzas', { papelera: 'aprobar', catalogo_moderacion: 'ver' }, async () => {
    assert.equal((await pedir('GET', 'papelera/productos', { token: e.finanzas })).estado, 200)
    const r = await restaurar()
    assert.deepEqual([r.estado, r.datos.message], [403, 'Tu nivel en Productos es solo de consulta.'])
  })
  await conNiveles('finanzas', { papelera: 'aprobar', catalogo_moderacion: 'editar' }, async () => bien(await restaurar()))
})

test('E95: no se acepta un monto menor de un centavo', async () => {
  bien(await post(e.comprador, 'cotizaciones', { producto_id: e.producto, cantidad: 200 }))
  const q = await ultimo('cotizaciones')
  const responder = (precio: number) => post(e.fabricante, `cotizaciones/${q}/responder`, { ...OFERTA, escalas: [{ desde: 1, precio }] })
  assert.equal(error(await responder(0.001), 'escalas.0.precio'), 'El monto mínimo es US$ 0.01.')
  bien(await responder(0.01))
  assert.equal(error(await post(e.comprador, `cotizaciones/${q}/contraoferta`, { precio: 0.009 }), 'precio'), 'El monto mínimo es US$ 0.01.')
  const a = await forma(e.comprador, 'anticipos', { monto: '0.001', referencia: 'X1', fecha_pago: HOY, comprobante: pdf() })
  assert.equal(error(a, 'monto'), 'El monto mínimo es US$ 0.01.')
})

test('E96: el precio sugerido para la contraoferta deja de verse cuando ya no se negocia', async () => {
  bien(await post(e.comprador, 'cotizaciones', { producto_id: e.producto, cantidad: 200 }))
  const q = await ultimo('cotizaciones')
  bien(await post(e.fabricante, `cotizaciones/${q}/responder`, OFERTA))
  assert.equal((await ver(e.comprador, `cotizaciones/${q}`)).precio_sugerido_contraoferta, 4.75)
  bien(await post(e.comprador, `cotizaciones/${q}/aceptar`, { modalidad: 'B' }))
  assert.equal((await ver(e.comprador, `cotizaciones/${q}`)).precio_sugerido_contraoferta, null)
})

test('E97: cada pantalla cambia solo sus parámetros, y con solo Compradores no se abren documentos de fabricantes', async () => {
  const valor = async () => (await base.una("SELECT valor FROM configuracion WHERE clave = 'ref_puntos_comprador'"))!.valor
  const antes = await valor()
  const r = await pedir('PUT', 'configuracion', { token: e.admin, cuerpo: { valores: { ref_puntos_comprador: 999 } } })
  assert.equal(error(r, 'valores.ref_puntos_comprador'), 'El parámetro no existe.')
  assert.equal(await valor(), antes)

  bien(await forma(e.fabricante, 'mi-empresa/documentos', { tipo: 'ficha_ruc', archivo: pdf() }))
  const delFabricante = await ultimo('empresa_documentos')
  // D-54: el comprador ya no adjunta documentos; los de antes se siguen abriendo.
  assert.equal((await forma(e.comprador, 'mi-empresa/documentos', { tipo: 'registro_mercantil', archivo: pdf() })).estado, 403)
  await base.ejecutar(`INSERT INTO empresa_documentos (documentable_type, documentable_id, tipo_documento_id, ruta, nombre_original, mime, tamano, estado)
    SELECT 'comprador', $1, (SELECT id FROM tipos_documento WHERE clave = 'registro_mercantil'), ruta, nombre_original, mime, tamano, estado FROM empresa_documentos WHERE id = $2`, [e.com, delFabricante])
  const delComprador = await ultimo('empresa_documentos')
  const abrir = async (id: number) => (await descargar(`archivos/documentos/${id}`, e.finanzas)).estado
  await conNiveles('finanzas', { compradores: 'ver', fabricantes: null, evaluacion: null }, async () => assert.deepEqual([await abrir(delFabricante), await abrir(delComprador)], [403, 200]))
  await conNiveles('finanzas', { compradores: null, fabricantes: 'ver', evaluacion: null }, async () => assert.deepEqual([await abrir(delFabricante), await abrir(delComprador)], [200, 403]))
})

test('E98: un RIF con o sin guiones es el mismo, y hay un tope de pagos por verificar', async () => {
  await base.ejecutar("UPDATE compradores SET rif = 'J-12345678-9' WHERE id = $1", [e.com])
  const campos = { acepta_terminos: '1', acepta_datos: '1', acepta_veracidad: '1', contacto_nombres: 'Luis', contacto_apellidos: 'Pérez', contacto_cargo: 'Gerente', telefono: '+58 412 1234567', ciudad: 'Caracas', direccion: 'Calle 1', tipo: 'comprador', contacto_pais: 'Venezuela',
    contacto_tipo_documento: 'Cédula', contacto_documento: 'V-12345678', correo: 'luis@compras.test', razon_social: 'Compras CA', identificador: 'j123456789' }
  const r = await pedir('POST', 'registro', { formulario: formulario(campos) })
  assert.equal(r.estado, 422)
  assert.ok(r.datos.errors.identificador, JSON.stringify(r.datos))

  await base.ejecutar("INSERT INTO anticipos (codigo, comprador_id, monto, referencia, referencia_clave, fecha_pago, estado) SELECT 'AN-' || i, $1, 10, 'R' || i, 'R' || i, now(), 'Pendiente' FROM generate_series(1, 19) i", [e.com])
  const pagar = (referencia: string) => forma(e.comprador, 'anticipos', { monto: '10', referencia, fecha_pago: HOY, comprobante: pdf() })
  bien(await pagar('N-20'))
  assert.match(error(await pagar('N-21'), 'referencia'), /20 pagos por verificar/)
  await base.ejecutar("UPDATE anticipos SET estado = 'Observado' WHERE codigo = 'AN-1'")
  bien(await pagar('N-21'))
})

test('E99: hay tope de evidencias, casos, adjuntos, mensajes y documentos', async () => {
  const o = await crearOrden(e, 'A', 2)
  await base.ejecutar("INSERT INTO orden_evidencias (orden_id, hito, tipo, ruta, mime, nombre_original) SELECT $1, 2, 'foto', 'x', 'image/png', 'x' FROM generate_series(1, 59)", [o.id])
  const evidencia = () => forma(e.fabricante, `ordenes/${o.id}/evidencias`, { archivo: png() })
  bien(await evidencia())
  assert.match(error(await evidencia(), 'archivo'), /60 evidencias/)

  const reclamo = () => forma(e.comprador, `ordenes/${o.id}/casos`, { tipo: 'Reclamo', motivo: 'La tela llegó manchada' })
  for (let i = 0; i < 10; i++) bien(await reclamo())
  assert.match(error(await reclamo(), 'tipo'), /10 casos en curso/)
  const caso = await ultimo('casos')
  await base.ejecutar("INSERT INTO caso_mensajes (caso_id, parte, texto, adjunto_ruta) SELECT $1, 'comprador', 'x', 'x' FROM generate_series(1, 40)", [caso])
  assert.match(error(await forma(e.comprador, `casos/${caso}/mensajes`, { texto: 'Otra foto', adjunto: png() }), 'adjunto'), /40 archivos/)
  bien(await forma(e.comprador, `casos/${caso}/mensajes`, { texto: 'Sin archivo' }))

  const hilo = (await post(e.comprador, 'chat/hilos', { fabricante_id: e.fab })).datos.id
  const mensajes = await Promise.all(Array.from({ length: 31 }, () => post(e.comprador, `chat/hilos/${hilo}/mensajes`, { texto: 'Hola' })))
  assert.deepEqual([mensajes.filter((m) => m.estado < 300).length, mensajes.filter((m) => m.estado === 429).length], [30, 1])

  const token = await sesion('fabricante', await crearFabricante())
  const estados: number[] = []
  for (let i = 0; i < 41; i++) estados.push((await forma(token, 'mi-empresa/documentos', { tipo: 'ficha_ruc', archivo: pdf() })).estado)
  assert.deepEqual([estados.filter((x) => x === 201).length, estados[40]], [40, 429])
})

test('E99: los formatos públicos se arman una sola vez', async () => {
  const una = await descargar('registro/terminos')
  const otra = await descargar('registro/terminos')
  assert.equal(una.estado, 200)
  assert.ok(una.cuerpo.equals(otra.cuerpo))
})

test('E100: la bitácora dice el correo de quien actuó, aunque cambie su nombre', async () => {
  bien(await pedir('PUT', 'cuenta/perfil', { token: e.comprador, cuerpo: { nombre: 'Administrador JCB' } }))
  const correo = (await base.una('SELECT email FROM users WHERE comprador_id = $1', [e.com]))!.email
  const f = (await ver(e.admin, 'bitacora')).data.find((x: { accion: string }) => x.accion === 'Actualizó su perfil')
  assert.equal(f.correo, correo)
})
