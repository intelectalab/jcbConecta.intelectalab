import './variables.ts'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { app, base, cerrarTodo, CLAVE, crearComprador, crearFabricante, crearUsuario, DISCO, enviados, formulario, ingresar, limpiar, pdf, pedir, png, sesion } from './entorno.ts'

beforeEach(limpiar)
after(cerrarTodo)

const acciones = async () => (await base.filas('SELECT accion FROM bitacora ORDER BY id')).map((f) => f.accion as string)
const COMUN = { acepta_terminos: '1', acepta_datos: '1', acepta_veracidad: '1', contacto_nombres: ' Rosa ', contacto_apellidos: 'Pérez Quispe', contacto_cargo: 'Gerente', telefono: '+51 987 654 321', ciudad: 'Lima', direccion: 'Jr. Gamarra 1' }
const FABRICANTE = { ...COMUN, tipo: 'fabricante', contacto_pais: 'Perú', contacto_tipo_documento: 'DNI', contacto_documento: '45678912', correo: 'rosa@textiles.test', razon_social: 'Textiles Prueba SAC', identificador: '20999999991',
  rubro: '', banco: 'BCP', cuenta_moneda: 'PEN', cuenta_numero: '191-0000000-0-00', cuenta_detracciones: '00-000-000000' }
const COMPRADOR = { ...COMUN, tipo: 'comprador', contacto_pais: 'Venezuela', contacto_tipo_documento: 'Cédula', contacto_documento: 'v-12345678', correo: 'luis@compras.test', razon_social: 'Compras CA', identificador: 'J-12345678-9' }
const DOCS_F = { 'documentos[ficha_ruc]': pdf('ficha técnica ñ.pdf'), 'documentos[documento_representante]': pdf(), 'documentos[fotos_taller]': png(), 'documentos[carta_responsabilidad]': pdf() }
const DOCS_C = { 'documentos[registro_mercantil]': pdf(), 'documentos[cedula_representante]': pdf(), 'documentos[carta_comprador]': pdf() }
let ip = 0
const registrar = (campos: object) => pedir('POST', 'registro', { formulario: formulario(campos as Record<string, string>), ip: `10.0.0.${++ip}` })

async function invitar(admin: string, correo = 'invitado@textiles.test') {
  const r = await pedir('POST', 'fabricantes/invitar', { token: admin, cuerpo: { nombre: 'Taller Rosa', correo } })
  const url = enviados.at(-1)!.boton!.url
  return { r, id: r.datos.id as number, clave: url.split('invitacion=')[1]! }
}

test('invitación y registro de fabricante: empresa, usuario inactivo, documentos y aviso', async () => {
  const admin = await sesion('administrador')
  const { r, id, clave } = await invitar(admin)
  assert.deepEqual([r.estado, r.datos.message], [201, 'Invitación enviada.'])
  assert.deepEqual((await pedir('GET', `registro/invitacion/${clave}`)).datos, { nombre: 'Taller Rosa', rubro: 'Por definir', correo: 'invitado@textiles.test' })
  assert.equal((await pedir('GET', 'registro/invitacion/inventada')).estado, 404)

  // Una invitación que no vale se rechaza: no se convierte en un registro nuevo sin avisar.
  assert.match((await registrar({ ...FABRICANTE, ...DOCS_F, invitacion: 'x' })).datos.errors.invitacion[0], /no es válida o ya venció/)

  const alta = await registrar({ ...FABRICANTE, ...DOCS_F, invitacion: clave })
  assert.equal(alta.estado, 201, JSON.stringify(alta.datos))
  const f = (await base.una('SELECT * FROM fabricantes WHERE id = $1', [id]))!
  assert.deepEqual([f.estado, f.ruc, f.contacto, f.contacto_documento, f.punto_produccion, f.rubro, f.cuenta_titular], ['En revisión', '20999999991', 'Rosa Pérez Quispe', '45678912', 'Jr. Gamarra 1', 'Por definir', 'Textiles Prueba SAC'])
  const u = (await base.una('SELECT id, activo, fabricante_id FROM users WHERE email = $1', ['rosa@textiles.test']))!
  assert.deepEqual([u.activo, u.fabricante_id], [false, id])
  const docs = await base.filas('SELECT ruta, mime, nombre_original, estado FROM empresa_documentos ORDER BY id')
  assert.equal(docs.length, 4)
  assert.ok(docs.every((d) => existsSync(join(DISCO, d.ruta)) && d.estado === 'Pendiente'))
  assert.ok(docs.some((d) => d.nombre_original === 'ficha técnica ñ.pdf') && docs.some((d) => d.mime === 'image/png'))
  assert.equal((await base.una('SELECT count(*) AS n FROM consentimientos WHERE user_id = $1', [u.id]))!.n, 3)
  assert.ok((await pedir('GET', 'notificaciones', { token: admin })).datos.items.some((n: { texto: string }) => n.texto.includes('Textiles Prueba SAC')))
  assert.ok((await acciones()).includes('Nueva solicitud de registro: Textiles Prueba SAC (Fabricante)'))
  assert.equal((await base.una("SELECT usuario FROM bitacora WHERE accion LIKE 'Nueva solicitud%'"))!.usuario, 'Sistema')

  // La invitación no se usa dos veces.
  assert.ok((await registrar({ ...FABRICANTE, ...DOCS_F, invitacion: clave, correo: 'otra@textiles.test', identificador: '20999999992' })).datos.errors.invitacion)
  assert.equal((await pedir('GET', `registro/invitacion/${clave}`)).estado, 404)
})

test('D-55: el fabricante se registra sin invitación, con sus documentos obligatorios, y JCB lo evalúa', async () => {
  assert.match((await registrar({ ...FABRICANTE, 'documentos[ficha_ruc]': pdf() })).datos.errors.documentos[0], /^Adjunta los documentos obligatorios: /)
  assert.equal((await base.una('SELECT count(*) AS n FROM fabricantes'))!.n, 0)
  const alta = await registrar({ ...FABRICANTE, ...DOCS_F })
  assert.equal(alta.estado, 201, JSON.stringify(alta.datos))
  const f = (await base.una('SELECT * FROM fabricantes'))!
  assert.deepEqual([f.estado, f.ruc, f.banco, f.cuenta_titular, f.punto_produccion], ['En revisión', '20999999991', 'BCP', 'Textiles Prueba SAC', 'Jr. Gamarra 1'])
  assert.ok(f.plan_id && f.codigo_referido && f.fecha_alta)
  assert.equal((await base.una('SELECT count(*) AS n FROM empresa_documentos WHERE documentable_id = $1', [f.id]))!.n, 4)
  assert.equal((await registrar({ ...FABRICANTE, ...DOCS_F, correo: 'otra@textiles.test' })).datos.errors.identificador[0], 'Ya existe una empresa registrada con ese RUC.')
  const admin = await sesion('administrador')
  assert.deepEqual((await pedir('GET', `evaluacion/${f.id}`, { token: admin })).datos.acciones, ['aprobar', 'pedir_informacion', 'rechazar'])
})

test('registro de comprador: sin documentos (D-54), valida datos y RIF repetido, y no deja nada a medias', async () => {
  const mal = await registrar({ ...COMPRADOR, ...DOCS_C, acepta_terminos: '', contacto_documento: '12', telefono: 'llámame', contacto_nombres: '' })
  assert.equal(mal.estado, 422)
  assert.deepEqual(Object.keys(mal.datos.errors), ['acepta_terminos', 'contacto_documento', 'contacto_nombres', 'telefono'])
  assert.equal(mal.datos.errors.contacto_documento[0], 'Escribe la cédula con V o E, por ejemplo V-12345678.')
  assert.equal((await registrar({ ...COMPRADOR, ...DOCS_C, contacto_tipo_documento: 'DNI' })).datos.errors.contacto_tipo_documento[0], 'Elige un documento del país indicado.')
  assert.deepEqual((await pedir('GET', 'registro/opciones')).datos.comprador.documentos, [])
  const falso = new File(['<?php echo 1;'], 'carta.pdf')
  assert.equal((await registrar({ ...COMPRADOR, ...DOCS_C, 'documentos[carta_comprador]': falso })).datos.errors['documentos.carta_comprador'][0], 'El archivo documento debe ser de tipo: pdf, jpg, jpeg, png, webp.')
  assert.equal((await registrar({ ...COMPRADOR, ...DOCS_C, 'documentos[carta_comprador]': png('a.png', 5 * 1024 * 1024 + 1) })).datos.errors['documentos.carta_comprador'][0], 'Las imágenes no deben pesar más de 5 MB.')
  assert.equal((await registrar({ ...COMPRADOR, ...DOCS_C, 'documentos[carta_comprador]': pdf('a.php') })).estado, 422)
  assert.equal((await base.una('SELECT (SELECT count(*) FROM compradores) + (SELECT count(*) FROM users) AS n'))!.n, 0)

  const bien = await registrar(COMPRADOR)
  assert.equal(bien.estado, 201, JSON.stringify(bien.datos))
  assert.match(bien.datos.message, /revisará tus datos\. /)
  const c = (await base.una('SELECT * FROM compradores'))!
  assert.deepEqual([c.estado, c.contacto, c.contacto_documento, c.pais, c.rubro], ['Pendiente', 'Rosa Pérez Quispe', 'V-12345678', 'Venezuela', null])
  assert.equal((await registrar({ ...COMPRADOR, ...DOCS_C, correo: 'otro@compras.test' })).datos.errors.identificador[0], 'Ya existe una empresa registrada con ese RIF.')
  assert.equal((await registrar({ ...COMPRADOR, ...DOCS_C, correo: 'LUIS@compras.test', identificador: 'J-2' })).datos.errors.correo[0], 'Ya existe una cuenta con ese correo.')
})

test('registro: con el código de un amigo queda el referido', async () => {
  const id = await crearComprador()
  await base.ejecutar("UPDATE compradores SET codigo_referido = 'CAMIGO12' WHERE id = $1", [id])
  await base.ejecutar("INSERT INTO referidos (referente_type, referente_id, nombre, tipo, estado) VALUES ('comprador', $1, 'compras ca', 'Comprador', 'Invitado')", [id])
  assert.equal((await registrar({ ...COMPRADOR, ...DOCS_C, codigo_referido: 'camigo12' })).estado, 201)
  const r = await base.filas('SELECT estado, empresa_type FROM referidos')
  assert.deepEqual(r, [{ estado: 'Registrado', empresa_type: 'comprador' }])
})

test('dos registros a la vez con el mismo RIF: entra uno solo', async () => {
  const r = await Promise.all(['a', 'b'].map((x) => registrar({ ...COMPRADOR, ...DOCS_C, correo: `${x}@compras.test` })))
  assert.deepEqual(r.map((x) => x.estado).sort(), [201, 422])
  assert.equal((await base.una('SELECT count(*) AS n FROM users'))!.n, 1)
})

test('aprobar un fabricante exige documentos y puntaje; luego envía el acceso', async () => {
  const admin = await sesion('administrador')
  const { id, clave } = await invitar(admin)
  await registrar({ ...FABRICANTE, ...DOCS_F, invitacion: clave })
  const decidir = (decision: string) => pedir('POST', `evaluacion/${id}/decision`, { token: admin, cuerpo: { decision } })
  assert.match((await decidir('aprobar')).datos.errors.accion[0], /^Falta verificar: /)

  let e = (await pedir('GET', `evaluacion/${id}`, { token: admin })).datos
  assert.deepEqual(e.acciones, ['aprobar', 'pedir_informacion', 'rechazar'])
  assert.deepEqual([e.fabricante.persona.contacto_documento, e.fabricante.cuenta.banco], ['45678912', 'BCP'])
  const subidos = e.documentos.filter((d: { documento: unknown }) => d.documento)
  for (const d of subidos) e = (await pedir('PATCH', `evaluacion/${id}/documentos/${d.documento.id}`, { token: admin, cuerpo: { verificado: true } })).datos
  assert.equal(e.documentos_verificados, 4)
  assert.equal(e.motivo_no_aprobable, 'Evalúa los 4 criterios antes de aprobar.')

  assert.equal((await pedir('PUT', `evaluacion/${id}/puntajes`, { token: admin, cuerpo: { puntajes: { [e.criterios[0].id]: 9 } } })).datos.errors[`puntajes.${e.criterios[0].id}`][0], 'El campo puntaje debe estar entre 1 y 5.')
  assert.equal((await pedir('PUT', `evaluacion/${id}/puntajes`, { token: admin, cuerpo: { puntajes: { 9999: 3 } } })).datos.errors.puntajes[0], 'Criterio de evaluación no válido.')
  const poner = (n: number) => pedir('PUT', `evaluacion/${id}/puntajes`, { token: admin, cuerpo: { puntajes: Object.fromEntries(e.criterios.map((c: { id: number }) => [c.id, n])) } })
  assert.equal((await poner(2)).datos.motivo_no_aprobable, 'El puntaje promedio debe ser de al menos 3.0.')
  assert.equal((await poner(4)).datos.puntaje, 4)

  const ok = await decidir('aprobar')
  assert.deepEqual([ok.estado, ok.datos.message, ok.datos.fabricante.estado], [200, 'Fabricante aprobado.', 'Aprobado'])
  const correo = enviados.find((c) => c.para === 'rosa@textiles.test' && c.asunto.startsWith('Tu acceso'))!
  assert.match(correo.final!, /72 horas/)
  // El enlace sirve para crear la contraseña y entrar.
  const datos = new URL(correo.boton!.url).searchParams
  const nueva = await pedir('POST', 'auth/restablecer', { cuerpo: { token: datos.get('token'), correo: datos.get('correo'), password: 'Nueva-Clave-456', password_confirmation: 'Nueva-Clave-456' } })
  assert.equal(nueva.estado, 200, JSON.stringify(nueva.datos))
  assert.equal((await ingresar('rosa@textiles.test', 'Nueva-Clave-456')).estado, 200)
})

test('suspender cierra las sesiones y reactivar devuelve el acceso; los pasos no permitidos se rechazan', async () => {
  const admin = await sesion('administrador')
  for (const [tipo, estado, crear] of [['fabricante', 'Aprobado', crearFabricante], ['comprador', 'Activo', crearComprador]] as const) {
    const id = await crear(estado)
    const u = await crearUsuario(tipo, { empresa: id })
    const token = (await ingresar(u.email)).datos.token
    const ruta = tipo === 'fabricante' ? `fabricantes/${id}/estado` : `compradores/${id}/estado`
    const s = await pedir('PATCH', ruta, { token: admin, cuerpo: { accion: 'suspender' } })
    assert.deepEqual([s.estado, s.datos.estado], [200, 'Suspendido'])
    assert.equal((await pedir('GET', 'auth/yo', { token })).estado, 401)
    assert.equal((await ingresar(u.email)).datos.message, 'Tu cuenta está suspendida. Comunícate con JCB.')
    assert.equal((await pedir('PATCH', ruta, { token: admin, cuerpo: { accion: 'suspender' } })).datos.errors.accion[0], `Un ${tipo} en estado «Suspendido» no puede pasar a «Suspendido».`)
    assert.match((await pedir('PATCH', ruta, { token: admin, cuerpo: { accion: 'reactivar' } })).datos.message, /reactivado\.$/)
    assert.equal((await ingresar(u.email)).estado, 200)
  }
  assert.equal((await pedir('PATCH', 'fabricantes/99999/estado', { token: admin, cuerpo: { accion: 'suspender' } })).estado, 404)
})

test('pedir información habilita a quien estaba en revisión, solo para completar su expediente', async () => {
  const admin = await sesion('administrador')
  const id = await crearFabricante('En revisión')
  const u = await crearUsuario('fabricante', { empresa: id, activo: false })
  await pedir('PATCH', `fabricantes/${id}/estado`, { token: admin, cuerpo: { accion: 'pedir_informacion' } })
  assert.ok(enviados.some((c) => c.para === u.email && c.asunto === 'Tu acceso a JCB CONECTA'))
  const token = (await ingresar(u.email)).datos.token
  assert.equal((await pedir('GET', 'mi-empresa/verificacion', { token })).estado, 200)
  assert.equal((await pedir('GET', 'mis-productos', { token })).estado, 403)
})

test('cambiar el plan: valida el tipo, avisa y no repite', async () => {
  const admin = await sesion('administrador')
  const id = await crearFabricante()
  const planes = await base.filas('SELECT id, tipo, nombre FROM planes ORDER BY orden, id')
  const hasta = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
  const cambiar = (plan_id: unknown) => pedir('PATCH', `fabricantes/${id}/plan`, { token: admin, cuerpo: { plan_id, motivo: 'Prueba de plan', plan_hasta: hasta } })
  assert.equal((await cambiar(planes.find((p) => p.tipo === 'comprador')!.id)).datos.errors.plan_id[0], 'El plan no corresponde al tipo de empresa.')
  assert.equal((await cambiar('abc')).estado, 422)
  const otro = planes.filter((p) => p.tipo === 'fabricante')[1]!
  assert.equal((await cambiar(otro.id)).estado, 200)
  assert.equal((await cambiar(otro.id)).estado, 200)
  assert.equal((await acciones()).filter((a) => a.startsWith('Plan de «')).length, 1)
})

test('mi empresa: usa la del usuario, avisa si cambia la cuenta y valida la cuenta completa', async () => {
  const admin = await sesion('administrador')
  const id = await crearFabricante()
  const token = await sesion('fabricante', id)
  const base_ = { contacto: 'Rosa', ciudad: 'Lima', punto_produccion: 'Jr. Uno 1', id: 999, estado: 'Suspendido' }
  assert.equal((await pedir('PUT', 'mi-empresa', { token, cuerpo: { ...base_, banco: 'BCP' } })).datos.errors.cuenta_numero[0], 'Completa el número de cuenta.')
  const r = await pedir('PUT', 'mi-empresa', { token, cuerpo: { ...base_, banco: 'BCP', cuenta_titular: 'Uno', cuenta_numero: '191-000000', cuenta_moneda: 'PEN', password_actual: CLAVE } })
  assert.equal(r.estado, 200, JSON.stringify(r.datos))
  const e = (await pedir('GET', 'mi-empresa', { token })).datos
  assert.deepEqual([e.estado, e.identificador, e.cuenta.banco, e.plan.tipo], ['Aprobado', '20111', 'BCP', 'fabricante'])
  assert.ok((await pedir('GET', 'notificaciones', { token: admin })).datos.items.some((n: { texto: string }) => n.texto.includes('cambió su cuenta bancaria')))
  assert.equal((await pedir('GET', 'mi-empresa', { token: admin })).estado, 403)

  const comprador = await sesion('comprador', await crearComprador())
  assert.ok((await pedir('PUT', 'mi-empresa', { token: comprador, cuerpo: { contacto: 'Ana', ciudad: 'Caracas', punto_produccion: 'x' } })).datos.errors.punto_produccion)
  assert.equal((await pedir('PUT', 'mi-empresa', { token: comprador, cuerpo: { contacto: 'Ana', ciudad: 'Caracas' } })).estado, 200)
})

test('documentos: el nuevo reemplaza al anterior y solo los ve su empresa o JCB', async () => {
  const admin = await sesion('administrador')
  const id = await crearFabricante()
  const token = await sesion('fabricante', id)
  const subir = (nombre: string) => pedir('POST', 'mi-empresa/documentos', { token, formulario: formulario({ tipo: 'ficha_ruc', archivo: pdf(nombre) }) })
  assert.equal((await subir('uno.pdf')).estado, 201)
  assert.equal((await subir('dos ñ.pdf')).estado, 201)
  assert.ok((await pedir('POST', 'mi-empresa/documentos', { token, formulario: formulario({ tipo: 'registro_mercantil', archivo: pdf() }) })).datos.errors.tipo)
  const docs = await base.filas('SELECT id, deleted_at FROM empresa_documentos ORDER BY id')
  assert.deepEqual(docs.map((d) => d.deleted_at === null), [false, true])
  const ruta = `/api/archivos/documentos/${docs[1]!.id}`
  const ver = (t: string, extra = {}) => app.inject({ url: ruta, headers: { authorization: `Bearer ${t}`, ...extra } })
  const r = await ver(token)
  assert.equal(r.statusCode, 200)
  assert.equal(r.headers['content-type'], 'application/pdf')
  assert.equal(r.headers['content-disposition'], 'inline; filename="dos n.pdf"; filename*=utf-8\'\'dos%20%C3%B1.pdf')
  assert.ok(r.body.startsWith('%PDF'))
  assert.equal((await ver(admin)).statusCode, 200)
  assert.equal((await ver(await sesion('fabricante', await crearFabricante()))).statusCode, 403)
  assert.equal((await pedir('GET', `archivos/documentos/${docs[0]!.id}`, { token: admin })).estado, 404)
  // Un documento ajeno a la empresa de la dirección no se puede marcar.
  assert.equal((await pedir('PATCH', `evaluacion/${await crearFabricante()}/documentos/${docs[1]!.id}`, { token: admin, cuerpo: { verificado: true } })).datos.message, 'El documento no pertenece a este fabricante.')
})

test('si el guardado falla, no queda el archivo en el disco', async () => {
  const id = await crearFabricante()
  const token = await sesion('fabricante', id)
  await base.ejecutar("ALTER TABLE bitacora ADD CONSTRAINT solo_prueba CHECK (accion NOT LIKE 'Adjuntó%')")
  try {
    assert.equal((await pedir('POST', 'mi-empresa/documentos', { token, formulario: formulario({ tipo: 'ficha_ruc', archivo: pdf() }) })).estado, 500)
  } finally { await base.ejecutar('ALTER TABLE bitacora DROP CONSTRAINT solo_prueba') }
  assert.equal((await base.una('SELECT count(*) AS n FROM empresa_documentos'))!.n, 0)
  const carpeta = join(DISCO, `documentos/fabricante/${id}`)
  assert.deepEqual(existsSync(carpeta) ? readdirSync(carpeta) : [], [])
})

test('direcciones: la primera es la principal y solo hay una; no se tocan las ajenas', async () => {
  const token = await sesion('comprador', await crearComprador())
  assert.equal((await pedir('POST', 'mi-empresa/direcciones', { token, cuerpo: {} })).datos.errors.nombre[0], 'Indica un nombre.')
  for (const nombre of ['Depósito', 'Almacén']) assert.equal((await pedir('POST', 'mi-empresa/direcciones', { token, cuerpo: { nombre } })).estado, 201)
  let d = (await pedir('GET', 'mi-empresa/direcciones', { token })).datos
  assert.deepEqual(d.map((x: { nombre: string; principal: boolean }) => [x.nombre, x.principal]), [['Depósito', true], ['Almacén', false]])
  await pedir('PATCH', `mi-empresa/direcciones/${d[1].id}/principal`, { token })
  d = (await pedir('GET', 'mi-empresa/direcciones', { token })).datos
  assert.deepEqual(d.map((x: { nombre: string }) => x.nombre), ['Almacén', 'Depósito'])
  assert.equal((await pedir('PATCH', `mi-empresa/direcciones/${d[0].id}/principal`, { token: await sesion('comprador', await crearComprador()) })).estado, 404)
  assert.equal((await pedir('GET', 'mi-empresa/direcciones', { token: await sesion('fabricante', await crearFabricante()) })).estado, 403)
})

test('ventana de una empresa: sin operaciones no se abre, salvo un fabricante aprobado para el comprador', async () => {
  const f = await crearFabricante()
  const c = await crearComprador()
  const comprador = await sesion('comprador', c)
  const v = await pedir('GET', `empresas/fabricante/${f}`, { token: comprador })
  assert.deepEqual([v.estado, v.datos.ciudad, v.datos.estado, v.datos.calificacion.promedio], [200, null, null, null])
  assert.equal((await pedir('GET', `empresas/comprador/${c}`, { token: await sesion('fabricante', f) })).estado, 404)
  assert.equal((await pedir('GET', `empresas/comprador/${c}`, { token: await sesion('administrador') })).datos.estado, 'Activo')
  assert.equal((await pedir('GET', `empresas/usuario/${c}`, { token: comprador })).estado, 404)
})

test('los permisos por módulo se respetan', async () => {
  const token = await sesion('comprador', await crearComprador())
  for (const r of ['fabricantes', 'compradores', 'evaluacion', 'catalogo-admin', 'recomendaciones']) assert.equal((await pedir('GET', r, { token })).estado, 403, r)
  assert.equal((await pedir('GET', 'fabricantes')).estado, 401)
})
