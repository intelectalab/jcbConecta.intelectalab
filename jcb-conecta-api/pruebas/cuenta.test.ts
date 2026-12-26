import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { app, base, cerrarTodo, CLAVE, crearUsuario, ingresar, limpiar, pedir } from './entorno.ts'
import { codigoDe, pasoActual } from '../src/totp.ts'

let u: { id: number; email: string; name: string }
let token: string
beforeEach(async () => {
  await limpiar()
  u = await crearUsuario('comprador')
  token = (await ingresar(u.email, CLAVE, { agente: 'JCBConectaApp/1.0 (Android)' })).datos.token
})
after(cerrarTodo)
const acciones = async () => (await base.filas('SELECT accion FROM bitacora WHERE user_id = $1 ORDER BY id', [u.id])).map((f) => f.accion)

test('perfil: guarda el nombre, valida y deja registro', async () => {
  assert.equal((await pedir('PUT', 'cuenta/perfil', { token, cuerpo: { nombre: '  ' } })).datos.errors.nombre[0], 'El campo nombre es obligatorio.')
  assert.equal((await pedir('PUT', 'cuenta/perfil', { token, cuerpo: { nombre: 'x'.repeat(161) } })).estado, 422)
  assert.equal((await pedir('PUT', 'cuenta/perfil', { token, cuerpo: { nombre: ' Ana ' } })).estado, 200)
  assert.equal((await pedir('GET', 'auth/yo', { token })).datos.nombre, 'Ana')
  assert.ok((await acciones()).includes('Actualizó su perfil'))
})

test('preferencias: por defecto app y correo; se guardan y se validan una por una', async () => {
  const antes = (await pedir('GET', 'cuenta/preferencias', { token })).datos
  assert.equal(antes.length, 9)
  assert.deepEqual([antes[0].app, antes[0].correo, antes[0].whatsapp], [true, true, false])
  const mal = await pedir('PUT', 'cuenta/preferencias', { token, cuerpo: { preferencias: [{ evento: 'muestra', app: true, correo: true }, { evento: 'inventado', app: 'x', correo: true }] } })
  assert.deepEqual(Object.keys(mal.datos.errors), ['preferencias.1.evento', 'preferencias.1.app'])
  await pedir('PUT', 'cuenta/preferencias', { token, cuerpo: { preferencias: [{ evento: 'muestra', app: false, correo: '0', whatsapp: true }] } })
  await pedir('PUT', 'cuenta/preferencias', { token, cuerpo: { preferencias: [{ evento: 'muestra', app: true, correo: false }] } })
  const p = (await pedir('GET', 'cuenta/preferencias', { token })).datos.find((x: { evento: string }) => x.evento === 'muestra')
  assert.deepEqual([p.app, p.correo, p.whatsapp], [true, false, true])
})

test('contraseña: exige la actual, cierra las otras sesiones y conserva esta', async () => {
  const otra = (await ingresar(u.email)).datos.token
  const cambiar = (actual: string, nueva: string, repite = nueva) => pedir('PUT', 'cuenta/password', { token, cuerpo: { password_actual: actual, password: nueva, password_confirmation: repite } })
  assert.equal((await cambiar('mala', 'Nueva-Clave-456')).datos.errors.password_actual[0], 'La contraseña es incorrecta.')
  assert.equal((await cambiar(CLAVE, CLAVE)).datos.errors.password[0], 'La nueva contraseña debe ser distinta de la actual.')
  assert.equal((await cambiar(CLAVE, 'Nueva-Clave-456', 'otra')).datos.errors.password[0], 'La confirmación de contraseña no coincide.')
  assert.equal((await cambiar(CLAVE, 'Nueva-Clave-456')).estado, 200)
  assert.equal((await pedir('GET', 'auth/yo', { token: otra })).estado, 401)
  assert.equal((await pedir('GET', 'auth/yo', { token })).estado, 200)
})

test('sesiones: reconoce la app y no permite cerrar la de otra persona', async () => {
  const ajeno = await crearUsuario('comprador')
  await ingresar(ajeno.email)
  const deAjeno = (await base.una('SELECT max(id) AS id FROM personal_access_tokens'))!.id
  await ingresar(u.email)
  const lista = (await pedir('GET', 'cuenta/sesiones', { token })).datos
  assert.equal(lista.length, 2)
  const esta = lista.find((s: { actual: boolean }) => s.actual)
  assert.equal(esta.dispositivo, 'App JCB CONECTA · Android')
  assert.equal((await pedir('DELETE', `cuenta/sesiones/${deAjeno}`, { token })).estado, 404)
  assert.equal((await pedir('DELETE', `cuenta/sesiones/${esta.id}`, { token })).estado, 422)
  assert.equal((await pedir('DELETE', `cuenta/sesiones/${lista.find((s: { actual: boolean }) => !s.actual).id}`, { token })).estado, 200)
})

test('dos pasos: el comprador los activa y desactiva; el personal de JCB no puede desactivarlos', async () => {
  const { secreto } = (await pedir('POST', 'cuenta/dos-pasos', { token })).datos
  assert.equal((await pedir('POST', 'cuenta/dos-pasos/confirmar', { token, cuerpo: { codigo: codigoDe(secreto, pasoActual()) } })).estado, 200)
  assert.equal((await pedir('POST', 'cuenta/dos-pasos', { token })).estado, 422)
  assert.equal((await ingresar(u.email)).datos.requiere_dos_pasos, true)
  assert.equal((await pedir('DELETE', 'cuenta/dos-pasos', { token, cuerpo: { password: 'mala' } })).estado, 422)
  assert.equal((await pedir('DELETE', 'cuenta/dos-pasos', { token, cuerpo: { password: CLAVE } })).estado, 200)

  const jcb = await crearUsuario('comercial')
  const r = (await ingresar(jcb.email)).datos
  const fin = (await pedir('POST', 'auth/dos-pasos', { token: r.token_temporal, cuerpo: { codigo: codigoDe(r.secreto, pasoActual()) } })).datos
  assert.equal((await pedir('DELETE', 'cuenta/dos-pasos', { token: fin.token, cuerpo: { password: CLAVE } })).datos.errors.password[0], 'La verificación en dos pasos es obligatoria para el personal de JCB.')
})

test('WhatsApp: número con código de país, aceptación con fecha y retiro', async () => {
  const poner = (numero: string, acepto: boolean) => pedir('PUT', 'cuenta/whatsapp', { token, cuerpo: { numero, acepto } })
  assert.equal((await poner('+58 412 1234567', false)).datos.errors.acepto[0], 'Debes aceptar recibir mensajes por WhatsApp.')
  assert.equal((await poner('412 1234567', true)).estado, 422)
  assert.equal((await poner('0058 412 123-4567', true)).estado, 200)
  const w = (await pedir('GET', 'cuenta/whatsapp', { token })).datos
  assert.equal(w.numero, '+584121234567')
  assert.ok(Math.abs(Date.parse(w.aceptado_at) - Date.now()) < 5000)
  await pedir('DELETE', 'cuenta/whatsapp', { token })
  assert.equal((await pedir('GET', 'cuenta/whatsapp', { token })).datos.numero, null)
})

test('privacidad: aceptarla dos veces deja un solo registro', async () => {
  assert.equal((await pedir('GET', 'cuenta/privacidad', { token })).datos.aceptado_at, null)
  const [a, b] = await Promise.all([pedir('POST', 'cuenta/privacidad', { token }), pedir('POST', 'cuenta/privacidad', { token })])
  assert.deepEqual([a.estado, b.estado], [200, 200])
  assert.equal((await acciones()).filter((x) => x.startsWith('Aceptó la política')).length, 1)
})

test('notificaciones: solo las propias; el teléfono pasa a la cuenta que lo usa', async () => {
  const otro = await crearUsuario('comprador')
  await base.ejecutar("INSERT INTO notificaciones (user_id, texto) VALUES ($1, 'mía'), ($1, 'mía 2'), ($2, 'ajena')", [u.id, otro.id])
  let n = (await pedir('GET', 'notificaciones', { token })).datos
  assert.deepEqual([n.no_leidas, n.items.map((i: { texto: string }) => i.texto)], [2, ['mía 2', 'mía']])
  await pedir('POST', 'notificaciones/leer-todas', { token })
  n = (await pedir('GET', 'notificaciones', { token })).datos
  assert.equal(n.no_leidas, 0)
  assert.equal(Number((await base.una('SELECT count(*) AS n FROM notificaciones WHERE leida_at IS NULL'))!.n), 1)
  const tel = { token_push: 'abc', plataforma: 'android' }
  await pedir('POST', 'notificaciones/dispositivo', { token, cuerpo: tel })
  await pedir('POST', 'notificaciones/dispositivo', { token: (await ingresar(otro.email)).datos.token, cuerpo: tel })
  assert.deepEqual((await base.filas('SELECT user_id FROM dispositivos')).map((d) => d.user_id), [otro.id])
})

test('puente: lo que no se migró llega entero a Laravel, con archivos, y conserva el estado', async () => {
  const r = await app.inject({ method: 'POST', url: '/api/productos?x=1', headers: { host: 'conecta.test', authorization: 'Bearer z', 'content-type': 'image/png' }, payload: Buffer.alloc(3_000_000, 7) })
  assert.equal(r.statusCode, 201)
  assert.deepEqual(r.json(), { metodo: 'POST', ruta: '/api/productos?x=1', host: 'conecta.test', tipo: 'image/png', largo: 3_000_000, auth: 'Bearer z' })
  assert.equal((await app.inject('/api/falla')).statusCode, 500)
  assert.equal((await pedir('DELETE', 'sin-migrar/1', { token, cuerpo: { password: 'x' } })).datos.metodo, 'DELETE')
})

test('si la acción falla, no queda en la bitácora', async () => {
  const antes = (await acciones()).length
  await base.ejecutar('ALTER TABLE bitacora ADD CONSTRAINT prueba_falla CHECK (accion <> \'Actualizó su perfil\') NOT VALID')
  try {
    const r = await pedir('PUT', 'cuenta/perfil', { token, cuerpo: { nombre: 'No debe quedar' } })
    assert.equal(r.estado, 500)
    assert.ok(!JSON.stringify(r.datos).includes('constraint'))
  } finally {
    await base.ejecutar('ALTER TABLE bitacora DROP CONSTRAINT prueba_falla')
  }
  assert.equal((await pedir('GET', 'auth/yo', { token })).datos.nombre, u.name)
  assert.equal((await acciones()).length, antes)
})
