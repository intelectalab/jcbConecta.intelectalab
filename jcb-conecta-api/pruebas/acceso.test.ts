import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { base, cerrarTodo, CLAVE, crearFabricante, crearUsuario, enviados, ingresar, limpiar, pedir } from './entorno.ts'
import { cifrar, descifrar } from '../src/cifrado.ts'
import { codigoDe, pasoActual } from '../src/totp.ts'

beforeEach(limpiar)
after(cerrarTodo)
const ahora = (secreto: string) => codigoDe(secreto, pasoActual())
const cuenta = async (sql: string, v: unknown[] = []) => Number((await base.una(`SELECT count(*) AS n FROM ${sql}`, v))!.n)

test('credenciales incorrectas responden 422 en español, y un correo que no existe responde igual', async () => {
  await crearUsuario('comprador', { email: 'c@prueba.local' })
  for (const correo of ['c@prueba.local', 'nadie@prueba.local']) {
    const r = await ingresar(correo, 'mala')
    assert.equal(r.estado, 422)
    assert.deepEqual(r.datos.errors, { correo: ['El correo o la contraseña no son correctos.'] })
  }
})

test('el correo no distingue mayúsculas', async () => {
  await crearUsuario('comprador', { email: 'c@prueba.local' })
  assert.equal((await ingresar('C@Prueba.Local')).estado, 200)
  await assert.rejects(crearUsuario('comprador', { email: 'C@PRUEBA.local' }), { code: '23505' })
})

test('el límite de intentos bloquea el ingreso', async () => {
  await crearUsuario('comprador', { email: 'c@prueba.local' })
  for (let i = 0; i < 5; i++) assert.equal((await ingresar('c@prueba.local', 'mala')).estado, 422)
  const r = await ingresar('c@prueba.local')
  assert.equal(r.estado, 429)
  assert.match(r.datos.message, /^Demasiados intentos de ingreso\. Vuelve a intentarlo en (60|59|58) segundos\.$/)
})

test('E10: el límite por correo desde varias conexiones avisa una vez al usuario', async () => {
  const u = await crearUsuario('comprador', { email: 'c@prueba.local' })
  for (let i = 0; i < 10; i++) assert.equal((await ingresar(u.email, 'mala', { ip: `10.0.0.${i}` })).estado, 422)
  assert.equal((await ingresar(u.email, CLAVE, { ip: '10.0.1.1' })).estado, 429)
  assert.deepEqual(enviados.map((c) => c.para), [u.email])
  assert.equal(await cuenta("bitacora WHERE accion = 'Ingreso bloqueado por intentos fallidos'"), 1)
})

test('E82: escribir el correo con tildes no evita el límite, y una cuenta que no existe responde igual', async () => {
  await crearUsuario('comprador', { email: 'maria@prueba.local' })
  for (const [i, base] of ['maria', 'nadia'].entries()) {
    const formas = [base, base.replace('a', 'á'), base.replace('i', 'í'), base.toUpperCase(), `${base}\u200b`]
    for (let n = 0; n < 10; n++) assert.equal((await ingresar(`${formas[n % 5]}@prueba.local`, 'mala', { ip: `10.${i}.0.${n}` })).estado, 422, formas[n % 5])
    for (const f of formas) assert.equal((await ingresar(`${f}@prueba.local`, CLAVE, { ip: `10.${i}.1.1` })).estado, 429, f)
  }
})

test('E10: una conexión que prueba muchos correos queda limitada', async () => {
  for (let i = 0; i < 20; i++) assert.equal((await ingresar(`x${i}@prueba.local`, 'mala')).estado, 422)
  assert.equal((await ingresar('x99@prueba.local', 'mala')).estado, 429)
})

test('el comprador recibe un token con vencimiento y queda en la bitácora', async () => {
  const u = await crearUsuario('comprador', { email: 'c@prueba.local' })
  const r = await ingresar(u.email)
  assert.equal(r.datos.usuario.rol.clave, 'comprador')
  const t = await base.una('SELECT expires_at, token FROM personal_access_tokens')
  assert.ok(Math.abs(Date.parse(t!.expires_at) - Date.now() - 720 * 60_000) < 5000)
  assert.ok(!r.datos.token.includes(t!.token), 'la base guarda la huella, no el token')
  assert.equal(await cuenta("bitacora WHERE accion = 'Ingresó al sistema' AND user_id = $1", [u.id]), 1)
})

test('el personal de JCB debe configurar y usar los dos pasos', async () => {
  const u = await crearUsuario('administrador', { email: 'a@prueba.local' })
  const r = await ingresar(u.email)
  assert.equal(r.datos.requiere_dos_pasos, true)
  assert.equal(r.datos.configurar, true)
  const token = r.datos.token_temporal
  assert.equal((await pedir('GET', 'menu', { token })).estado, 403, 'el token temporal no da acceso')
  assert.equal((await pedir('POST', 'auth/dos-pasos', { token, cuerpo: { codigo: '000000' } })).estado, 422)
  const fin = await pedir('POST', 'auth/dos-pasos', { token, cuerpo: { codigo: ahora(r.datos.secreto) } })
  assert.equal(fin.estado, 200)
  assert.equal((await pedir('GET', 'menu', { token: fin.datos.token })).estado, 200)
  assert.equal((await pedir('GET', 'menu', { token })).estado, 401, 'el token temporal se borra al terminar')
  assert.equal((await ingresar(u.email)).datos.secreto, undefined, 'el secreto no se muestra otra vez')
})

test('E11: un código no sirve dos veces y los fallos bloquean el segundo paso', async () => {
  const u = await crearUsuario()
  const r = await ingresar(u.email)
  const codigo = ahora(r.datos.secreto)
  const dos = (token: string, c: string) => pedir('POST', 'auth/dos-pasos', { token, cuerpo: { codigo: c } })
  const simultaneos = await Promise.all([dos(r.datos.token_temporal, codigo), dos(r.datos.token_temporal, codigo)])
  assert.deepEqual(simultaneos.map((x) => x.estado).sort().filter((e) => e === 200), [200], 'solo uno de dos envíos a la vez')
  await base.ejecutar('SELECT 1')
  const temporal = (await ingresar(u.email)).datos.token_temporal
  let ultimo = await dos(temporal, codigo)
  assert.equal(ultimo.estado, 422)
  for (let i = 0; i < 6 && ultimo.estado === 422; i++) ultimo = await dos(temporal, '000000')
  assert.equal(ultimo.estado, 401, 'el token temporal se anula')
  const otro = (await ingresar(u.email)).datos.token_temporal
  assert.equal((await dos(otro, ahora(r.datos.secreto))).estado, 429)
})

test('D-24: solo la cuenta exceptuada entra sin dos pasos', async () => {
  await crearUsuario('administrador', { email: 'Prueba.Compartida@prueba.local' })
  const r = await ingresar('prueba.compartida@prueba.local')
  assert.equal(r.datos.requiere_dos_pasos, undefined)
  assert.equal(r.datos.usuario.dos_pasos_obligatorio, false)
  assert.equal((await ingresar((await crearUsuario()).email)).datos.requiere_dos_pasos, true)
})

test('la sesión se cierra por inactividad, por vencimiento y si el usuario se desactiva', async () => {
  const u = await crearUsuario('comprador')
  const entrar = async () => (await ingresar(u.email)).datos.token as string
  let token = await entrar()
  await base.ejecutar("UPDATE personal_access_tokens SET actividad_at = actividad_at - interval '31 minutes'")
  let r = await pedir('GET', 'auth/yo', { token })
  assert.deepEqual([r.estado, r.datos.codigo], [401, 'sesion_inactiva'])
  assert.equal(await cuenta('personal_access_tokens'), 0)

  token = await entrar()
  await base.ejecutar("UPDATE personal_access_tokens SET expires_at = expires_at - interval '13 hours'")
  assert.equal((await pedir('GET', 'auth/yo', { token })).estado, 401)

  token = await entrar()
  await base.ejecutar('UPDATE users SET activo = false')
  r = await pedir('GET', 'auth/yo', { token })
  assert.deepEqual([r.estado, r.datos.codigo], [401, 'usuario_inactivo'])
  assert.equal((await ingresar(u.email)).estado, 403)
})

test('sin sesión, o con un token de otro número, responde 401 en español', async () => {
  const esperado = 'Tu sesión no es válida o venció. Ingresa de nuevo.'
  assert.equal((await pedir('GET', 'menu')).datos.message, esperado)
  const u = await crearUsuario('comprador')
  const token = (await ingresar(u.email)).datos.token as string
  assert.equal((await pedir('GET', 'menu', { token: token.replace(/^\d+/, '999999') })).estado, 401)
  await base.ejecutar('UPDATE users SET deleted_at = now()')
  assert.equal((await pedir('GET', 'menu', { token })).estado, 401)
})

test('recuperar no revela si el correo existe; el enlace sirve una vez y cierra las sesiones', async () => {
  const u = await crearUsuario('comprador', { email: 'c@prueba.local' })
  const { token } = (await ingresar(u.email)).datos
  const [no, si] = [await pedir('POST', 'auth/recuperar', { cuerpo: { correo: 'nadie@prueba.local' } }), await pedir('POST', 'auth/recuperar', { cuerpo: { correo: u.email } })]
  assert.deepEqual(no.datos, si.datos)
  for (let i = 0; i < 50 && !enviados.length; i++) await new Promise((l) => setTimeout(l, 20))
  assert.equal(enviados.length, 1)
  const q = new URL(enviados[0]!.boton!.url).searchParams
  const guardar = (clave: string, codigo = q.get('token')) => pedir('POST', 'auth/restablecer', { cuerpo: { token: codigo, correo: q.get('correo'), password: clave, password_confirmation: clave } })
  assert.equal((await guardar('Nueva-Clave-456', 'otro')).estado, 422)
  const corta = await guardar('corta')
  assert.deepEqual(corta.datos.errors.password.length, 3)
  assert.equal((await guardar('Nueva-Clave-456')).estado, 200)
  assert.equal((await guardar('Otra-Clave-789')).estado, 422, 'el enlace no sirve dos veces')
  assert.equal((await pedir('GET', 'auth/yo', { token })).estado, 401)
  assert.equal((await ingresar(u.email, 'Nueva-Clave-456')).estado, 200)
})

test('un enlace de recuperación vencido no sirve', async () => {
  const u = await crearUsuario('comprador')
  await pedir('POST', 'auth/recuperar', { cuerpo: { correo: u.email } })
  for (let i = 0; i < 50 && !enviados.length; i++) await new Promise((l) => setTimeout(l, 20))
  await base.ejecutar("UPDATE password_reset_tokens SET created_at = created_at - interval '61 minutes'")
  const token = new URL(enviados[0]!.boton!.url).searchParams.get('token')
  const r = await pedir('POST', 'auth/restablecer', { cuerpo: { token, correo: u.email, password: 'Nueva-Clave-456', password_confirmation: 'Nueva-Clave-456' } })
  assert.equal(r.datos.errors.token[0], 'El enlace para restablecer la contraseña no es válido o ya venció.')
})

test('V5: el administrador ve como un comprador, solo de consulta, y queda a su nombre', async () => {
  const admin = await crearUsuario('administrador', { email: 'prueba.compartida@prueba.local', name: 'Ana Admin' })
  const c = await crearUsuario('comprador', { name: 'Luis Comprador' })
  const token = (await ingresar(admin.email)).datos.token
  assert.deepEqual((await pedir('GET', 'ver-como', { token })).datos.usuarios.map((u: { id: number }) => u.id), [c.id])
  const ver = (await pedir('POST', `ver-como/${c.id}`, { token })).datos.token
  const yo = (await pedir('GET', 'auth/yo', { token: ver })).datos
  assert.deepEqual([yo.correo, yo.ver_como.administrador, yo.puede_ver_como], [c.email, 'Ana Admin', false])
  for (const [metodo, ruta] of [['PUT', 'cuenta/password'], ['PUT', 'cuenta/perfil'], ['GET', 'cuenta/sesiones'], ['POST', 'notificaciones/leer-todas']] as const) {
    const r = await pedir(metodo, ruta, { token: ver, ...(metodo === 'GET' ? {} : { cuerpo: {} }) })
    assert.deepEqual([r.estado, r.datos.codigo], [403, 'ver_como'], ruta)
  }
  assert.equal((await pedir('POST', `ver-como/${c.id}`, { token: ver })).estado, 403)
  assert.equal((await base.una('SELECT ultimo_acceso_at FROM users WHERE id = $1', [c.id]))!.ultimo_acceso_at, null)
  assert.equal((await pedir('POST', 'ver-como/terminar', { token: ver })).estado, 200)
  assert.equal((await pedir('GET', 'auth/yo', { token: ver })).estado, 401)
  assert.equal(await cuenta("bitacora WHERE usuario = 'Luis Comprador'"), 0)
  assert.equal(await cuenta("bitacora WHERE usuario = 'Ana Admin' AND accion LIKE '%de ver la plataforma como «Luis Comprador»' OR accion LIKE 'Empezó a ver la plataforma como «Luis Comprador»%'"), 2)
})

test('V5: solo administradores; nunca a otro administrador ni a un inactivo; termina si deja de serlo o sale', async () => {
  const admin = await crearUsuario('administrador', { email: 'prueba.compartida@prueba.local' })
  const [otro, inactivo, c] = [await crearUsuario(), await crearUsuario('comprador', { activo: false }), await crearUsuario('comprador')]
  let token = (await ingresar(admin.email)).datos.token
  assert.equal((await pedir('GET', 'ver-como', { token: (await ingresar(c.email)).datos.token })).estado, 403)
  for (const u of [otro, inactivo]) assert.equal((await pedir('POST', `ver-como/${u.id}`, { token })).estado, 422)
  assert.equal((await pedir('POST', 'ver-como/999999', { token })).estado, 404)
  let ver = (await pedir('POST', `ver-como/${c.id}`, { token })).datos.token
  await pedir('POST', 'auth/logout', { token })
  assert.equal((await pedir('GET', 'auth/yo', { token: ver })).estado, 401)
  token = (await ingresar(admin.email)).datos.token
  ver = (await pedir('POST', `ver-como/${c.id}`, { token })).datos.token
  await base.ejecutar("UPDATE users SET rol_id = (SELECT id FROM roles WHERE clave = 'gerencia') WHERE id = $1", [admin.id])
  assert.equal((await pedir('GET', 'auth/yo', { token: ver })).estado, 401)
})

test('el menú depende del rol, y un fabricante sin aprobar solo completa su expediente', async () => {
  const claves = async (token: string) => (await pedir('GET', 'menu', { token })).datos.secciones.flatMap((s: { items: { clave: string }[] }) => s.items.map((i) => i.clave)).sort()
  const admin = await crearUsuario('administrador', { email: 'prueba.compartida@prueba.local' })
  const deAdmin = await claves((await ingresar(admin.email)).datos.token)
  for (const m of ['bitacora', 'equipo', 'configuracion', 'papelera', 'cuenta', 'fabricantes', 'evaluacion', 'compradores', 'membresias']) assert.ok(deAdmin.includes(m), m)
  assert.ok(!deAdmin.includes('membresia'))
  const nuevo = await crearUsuario('fabricante', { empresa: await crearFabricante('En revisión') })
  assert.deepEqual(await claves((await ingresar(nuevo.email)).datos.token), ['cuenta', 'verificacion'])
})

test('los secretos cifrados por Laravel se leen, y uno alterado se rechaza', () => {
  const c = cifrar('JBSWY3DPEHPK3PXP')
  assert.equal(descifrar(c), 'JBSWY3DPEHPK3PXP')
  const roto = JSON.parse(Buffer.from(c, 'base64').toString())
  roto.mac = roto.mac.replace(/^./, (x: string) => (x === '0' ? '1' : '0'))
  assert.throws(() => descifrar(Buffer.from(JSON.stringify(roto)).toString('base64')))
  // Vectores de la RFC 6238 (SHA-1, últimos 6 dígitos).
  const secreto = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
  assert.deepEqual([59, 1111111109, 20000000000].map((s) => codigoDe(secreto, Math.floor(s / 30))), ['287082', '081804', '353130'])
})

test('E75 y E76: treinta personas ingresan a la vez y nadie queda esperando', async () => {
  const usuarios = await Promise.all(Array.from({ length: 30 }, () => crearUsuario('comprador')))
  const r = await Promise.all(usuarios.map((u, i) => ingresar(u.email, CLAVE, { ip: `10.0.0.${i + 1}` })))
  assert.deepEqual(r.map((x) => x.estado), usuarios.map(() => 200))
  assert.deepEqual(r.map((x) => x.datos.usuario.id), usuarios.map((u) => u.id))
})

test('E75: pedir otra conexión dentro de una transacción es un error, y la acción se deshace', async () => {
  const { transaccion } = await import('../src/base.ts')
  await assert.rejects(transaccion(() => base.una('SELECT 1')), /otra conexión/)
  await assert.rejects(transaccion(() => transaccion(async () => 1)), /otra conexión/)
  assert.equal(await transaccion(async (tx) => (await tx.una('SELECT 7 AS n'))!.n), 7)
})

test('E76: las contraseñas guardadas por Laravel siguen sirviendo', async () => {
  const { comprobarClave, crearHuella } = await import('../src/cifrado.ts')
  // Creada con password_hash de PHP.
  const deLaravel = '$2y$04$hFlbfLgxaEYrMjo/6bZO4ud0H/jGluyWha.H3Xgo1VKv1/UbVIDpy'
  assert.equal(await comprobarClave('Clave-Laravel-ñ-123', deLaravel), true)
  assert.equal(await comprobarClave('otra', deLaravel), false)
  assert.match(await crearHuella('Clave-Prueba-123'), /^\$2y\$/)
})
