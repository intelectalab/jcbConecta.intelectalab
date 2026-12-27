import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { vencerPremios } from '../src/referidos.ts'
import { base, CLAVE, cerrarTodo, crearComprador, crearOrden, crearProducto, crearUsuario, descargar, enviados, escenario, formulario, limpiar, pdf, pedir, png, saldar, sesion, type Escenario } from './entorno.ts'

let e: Escenario
beforeEach(async () => { await limpiar(); e = await escenario() })
after(cerrarTodo)

const post = (token: string, ruta: string, cuerpo: object = {}) => pedir('POST', ruta, { token, cuerpo })
const cambiar = (metodo: 'PUT' | 'PATCH' | 'DELETE', ruta: string, cuerpo: object = {}, token = e.admin) => pedir(metodo, ruta, { token, cuerpo })
const ver = async (token: string, ruta: string) => (await pedir('GET', ruta, { token })).datos
const bien = (r: { estado: number; datos: any }) => assert.ok(r.estado < 300, `${r.estado} ${JSON.stringify(r.datos)}`)
const rol = async (clave: string) => (await base.una('SELECT id FROM roles WHERE clave = $1', [clave]))!.id
const valor = async (clave: string) => (await base.una('SELECT valor FROM configuracion WHERE clave = $1', [clave]))!.valor

test('configuración: si un valor no es válido no se guarda ninguno', async () => {
  const antes = await valor('comision_a')
  const r = await cambiar('PUT', 'configuracion', { valores: { comision_a: 9, riesgo_dias_atraso: 'x' } })
  assert.deepEqual([r.estado, Object.keys(r.datos.errors)], [422, ['valores.riesgo_dias_atraso']])
  assert.equal(await valor('comision_a'), antes)
  assert.equal((await cambiar('PUT', 'configuracion', { valores: { capacidad_umbral_medio: 90, capacidad_umbral_alto: 80 } })).estado, 422)
  assert.equal((await cambiar('PUT', 'configuracion', { valores: { comision_a: 9 } }, e.finanzas)).estado, 403)
  bien(await cambiar('PUT', 'configuracion', { valores: { comision_a: 9.5 } }))
  assert.equal(await valor('comision_a'), '9.5')
  bien(await cambiar('PUT', 'configuracion', { valores: { comision_a: antes } }))
})

test('diseño: todos lo ven sin ingresar y solo lo cambia un administrador', async () => {
  const visto = async () => (await pedir('GET', 'publico/diseno')).datos
  const enviar = (token: string | undefined, campos: Parameters<typeof formulario>[0]) => pedir('POST', 'diseno', { token, formulario: formulario(campos) })
  assert.deepEqual(await visto(), { version: 0, acento: null, base: null, lateral: null, boton: null, fondo: null, esquinas: null, letra: null, quitar_fondo: true, logo: null })
  assert.equal((await descargar('publico/diseno/logo')).estado, 404)
  // Ni siquiera con el permiso de Configuración, si no es administrador.
  const finanzas = await rol('finanzas')
  bien(await cambiar('PUT', 'equipo/permisos', { rol_id: finanzas, modulo: 'configuracion', nivel: 'aprobar' }))
  for (const [token, estado] of [[undefined, 401], [e.comprador, 403], [e.fabricante, 403], [e.finanzas, 403]] as const) assert.equal((await enviar(token, { acento: '#112233' })).estado, estado)
  bien(await cambiar('PUT', 'equipo/permisos', { rol_id: finanzas, modulo: 'configuracion', nivel: null }))
  assert.equal((await visto()).version, 0)

  bien(await enviar(e.admin, { acento: '#c0703f', base: '#1c2a3a', esquinas: 'rectas', quitar_fondo: '0', logo: png() }))
  let d = await visto()
  assert.deepEqual([d.version, d.acento, d.base, d.lateral, d.esquinas, d.quitar_fondo, d.logo], [1, '#c0703f', '#1c2a3a', null, 'rectas', false, '/publico/diseno/logo?v=1'])
  const logo = await descargar('publico/diseno/logo?v=1')
  assert.deepEqual([logo.estado, logo.cabeceras['content-type']], [200, 'image/png'])

  // Un dato no válido no cambia nada.
  for (const malo of [{ acento: 'red;}body{' }, { esquinas: 'otras' }, { logo: pdf('logo.png') }]) assert.equal((await enviar(e.admin, malo as never)).estado, 422)
  assert.equal((await visto()).version, 1)
  bien(await enviar(e.admin, { acento: '#112233', mantener_logo: '1' }))
  d = await visto()
  assert.deepEqual([d.version, d.acento, d.base, d.logo], [2, '#112233', null, '/publico/diseno/logo?v=2'])
  bien(await enviar(e.admin, {}))
  d = await visto()
  assert.deepEqual([d.version, d.acento, d.logo], [3, null, null])
  assert.deepEqual((await base.filas("SELECT accion FROM bitacora WHERE accion LIKE '%diseño%' ORDER BY id")).map((x) => x.accion),
    ['Cambió el diseño de la plataforma para todos, con un logo nuevo', 'Cambió el diseño de la plataforma para todos', 'Volvió al diseño JCB para todos'])
})

test('configuración: indica qué parámetros son básicos y quién cambió cada uno', async () => {
  const todos = async () => (await ver(e.admin, 'configuracion')).flatMap((g: any) => g.parametros)
  const uno = async () => (await todos()).find((p: any) => p.clave === 'comision_a')
  const antes = await uno()
  assert.equal(antes.basico, true)
  assert.ok((await todos()).some((p: any) => !p.basico))
  bien(await cambiar('PUT', 'configuracion', { valores: { comision_a: 9.5 } }))
  const { cambiado_por, cambiado_at } = await uno()
  assert.ok(cambiado_por && cambiado_at)
  bien(await cambiar('PUT', 'configuracion', { valores: { comision_a: antes.valor } }))
})

test('equipo: el usuario nuevo recibe su enlace y siempre queda un administrador activo', async () => {
  const [admin, finanzas] = [await rol('administrador'), await rol('finanzas')]
  enviados.length = 0
  const r = await post(e.admin, 'equipo', { nombre: 'Nueva', correo: 'nueva@prueba.local', rol_id: admin })
  bien(r)
  assert.equal(enviados.length, 1)
  assert.equal((await post(e.admin, 'equipo', { nombre: 'X', correo: 'NUEVA@prueba.local', rol_id: admin })).estado, 422)
  assert.equal((await post(e.admin, 'equipo', { nombre: 'X', correo: 'x@prueba.local', rol_id: await rol('comprador') })).estado, 422)
  const yo = (await base.una("SELECT id FROM users WHERE email = 'prueba.compartida@prueba.local'"))!.id
  assert.equal((await cambiar('PATCH', `equipo/${yo}`, { activo: false })).estado, 422)
  bien(await cambiar('PATCH', `equipo/${r.datos.id}`, { rol_id: finanzas, activo: false }))
  const u = (await base.una('SELECT rol_id, activo FROM users WHERE id = $1', [r.datos.id]))!
  assert.deepEqual([u.rol_id, u.activo], [finanzas, false])
  const deEmpresa = await crearUsuario('comprador', { empresa: e.com })
  assert.equal((await cambiar('PATCH', `equipo/${deEmpresa.id}`, { activo: false })).estado, 404)
})

test('desactivar a alguien del equipo cierra su sesión, y quitar un permiso rige de inmediato', async () => {
  const finanzas = await rol('finanzas')
  assert.equal((await pedir('GET', 'pagos-fabricante', { token: e.finanzas })).estado, 200)
  const antes = (await base.una("SELECT rm.* FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id WHERE rm.rol_id = $1 AND m.clave = 'pagos_fabricante'", [finanzas]))!
  bien(await cambiar('PUT', 'equipo/permisos', { rol_id: finanzas, modulo: 'pagos_fabricante', nivel: null }))
  assert.equal((await pedir('GET', 'pagos-fabricante', { token: e.finanzas })).estado, 403)
  bien(await cambiar('PUT', 'equipo/permisos', { rol_id: finanzas, modulo: 'pagos_fabricante', nivel: antes.nivel }))
  assert.equal((await cambiar('PUT', 'equipo/permisos', { rol_id: await rol('administrador'), modulo: 'reportes', nivel: 'ver' })).estado, 422)
  const id = (await base.una("SELECT id FROM users WHERE email = 'finanzas@prueba.local'"))!.id
  bien(await cambiar('PATCH', `equipo/${id}`, { activo: false }))
  assert.equal((await pedir('GET', 'pagos-fabricante', { token: e.finanzas })).estado, 401)
})

test('papelera: un producto vuelve solo con lo que se borró junto a él', async () => {
  const p = await crearProducto(e.fab, '5.00', 'Casaca')
  await base.ejecutar("INSERT INTO producto_variantes (producto_id, color, talla, stock, deleted_at) VALUES ($1, 'Rojo', 'S', 1, '2026-01-01'), ($1, 'Azul', 'S', 1, '2026-02-02')", [p])
  await base.ejecutar("UPDATE productos SET deleted_at = '2026-02-02' WHERE id = $1", [p])
  const rojo = (await base.una("SELECT id FROM producto_variantes WHERE color = 'Rojo'"))!.id
  assert.equal((await post(e.admin, `papelera/variantes_producto/${rojo}/restaurar`)).estado, 422)
  bien(await post(e.admin, `papelera/productos/${p}/restaurar`))
  assert.deepEqual((await base.filas('SELECT color FROM producto_variantes WHERE deleted_at IS NULL')).map((v) => v.color), ['Azul'])
  assert.equal((await post(e.admin, `papelera/productos/${p}/restaurar`)).estado, 404)
  assert.equal((await pedir('GET', 'papelera/constructor', { token: e.admin })).estado, 404)
  assert.equal((await pedir('GET', 'papelera/productos', { token: e.comprador })).estado, 403)
})

test('eliminar la cuenta: con una orden abierta no se puede; sin pendientes cierra el acceso y JCB puede restaurarla', async () => {
  const o = await crearOrden(e, 'A', 6)
  const datos = { password: CLAVE, confirmacion: 'ELIMINAR' }
  assert.equal((await ver(e.comprador, 'cuenta/eliminar')).puede, false)
  assert.equal((await cambiar('DELETE', 'cuenta', datos, e.comprador)).estado, 422)
  await saldar(o.id)
  assert.equal((await cambiar('DELETE', 'cuenta', { ...datos, password: 'otra' }, e.comprador)).estado, 422)
  assert.equal((await cambiar('DELETE', 'cuenta', datos)).estado, 422)
  bien(await cambiar('DELETE', 'cuenta', datos, e.comprador))
  assert.equal((await pedir('GET', 'inicio', { token: e.comprador })).estado, 401)
  assert.equal((await base.una('SELECT count(*) AS n FROM ordenes WHERE deleted_at IS NULL'))!.n, 1)
  bien(await post(e.admin, `papelera/compradores/${e.com}/restaurar`))
  assert.equal((await base.una('SELECT count(*) AS n FROM users WHERE comprador_id = $1 AND deleted_at IS NULL', [e.com]))!.n, 1)
})

test('referidos: los puntos se canjean una vez y el plan vuelve al vencer el premio', async () => {
  bien(await post(e.comprador, 'recomienda', { nombre: 'Tienda Amiga', tipo: 'Comprador' }))
  assert.equal((await post(e.comprador, 'recomienda', { nombre: 'TIENDA amiga', tipo: 'Comprador' })).estado, 422)
  const id = (await base.una('SELECT id FROM referidos'))!.id
  assert.equal((await post(e.admin, `referidos/${id}/estado`, { estado: 'Calificado' })).estado, 422)
  for (const estado of ['Registrado', 'En evaluación', 'Calificado']) bien(await post(e.admin, `referidos/${id}/estado`, { estado }))
  const premio = (await base.una("SELECT id, puntos FROM premios WHERE tipo = 'upgrade' AND para LIKE '%C%' COLLATE \"default\" AND activo ORDER BY puntos LIMIT 1"))!
  await base.ejecutar('UPDATE referidos SET puntos = $1', [premio.puntos])
  const antes = (await base.una('SELECT plan_id FROM compradores WHERE id = $1', [e.com]))!.plan_id
  const r = await Promise.all([1, 2].map(() => post(e.comprador, 'recomienda/canje', { premio_id: premio.id })))
  assert.deepEqual(r.map((x) => x.estado).sort(), [200, 422])
  assert.notEqual((await base.una('SELECT plan_id FROM compradores WHERE id = $1', [e.com]))!.plan_id, antes)
  await base.ejecutar("UPDATE compradores SET premio_hasta = '2026-01-01' WHERE id = $1", [e.com])
  assert.equal(await vencerPremios({ r: { ip: '127.0.0.1' } }), 1)
  assert.deepEqual(await base.una('SELECT plan_id, plan_base_id, premio_hasta FROM compradores WHERE id = $1', [e.com]), { plan_id: antes, plan_base_id: null, premio_hasta: null })
})

test('los paneles dan los mismos números y cada empresa ve solo lo suyo', async () => {
  const o = await crearOrden(e, 'A', 2)
  const [centro, reportes] = [await ver(e.admin, 'centro-control'), await ver(e.admin, 'reportes')]
  assert.deepEqual([centro.indicadores.valor_transado, centro.indicadores.ingreso_jcb], [reportes.indicadores.volumen, reportes.indicadores.ingreso_jcb])
  assert.equal(centro.indicadores.valor_transado, o.valor)
  assert.equal((await ver(e.comprador, 'inicio')).indicadores.ordenes, 1)
  const otro = await sesion('comprador', await crearComprador())
  assert.equal((await ver(otro, 'inicio')).indicadores.ordenes, 0)
  assert.deepEqual((await ver(otro, `buscar?q=${o.codigo}`)).ordenes, [])
  assert.equal((await ver(e.comprador, `buscar?q=${o.codigo}`)).ordenes[0].id, o.id)
  assert.equal((await pedir('GET', 'reportes', { token: e.comprador })).estado, 403)
  assert.equal((await pedir('GET', 'publico/privacidad')).estado, 200)
})

test('feriados: no se repite una fecha; el quitado vuelve desde la papelera o al agregarlo otra vez', async () => {
  const d = { fecha: '2031-05-05', descripcion: 'Prueba' }
  const r = await post(e.admin, 'feriados', d)
  bien(r)
  assert.equal((await post(e.admin, 'feriados', d)).datos.errors.fecha[0], 'Ya hay un feriado en esa fecha.')
  bien(await cambiar('DELETE', `feriados/${r.datos.id}`))
  assert.equal((await ver(e.admin, 'feriados?anio=2031')).feriados.length, 0)
  bien(await post(e.admin, `papelera/feriados/${r.datos.id}/restaurar`))
  assert.equal((await ver(e.admin, 'feriados?anio=2031')).feriados.length, 1)
  bien(await cambiar('DELETE', `feriados/${r.datos.id}`))
  assert.equal((await post(e.admin, 'feriados', { ...d, descripcion: 'Otra' })).estado, 201)
  assert.deepEqual((await ver(e.admin, 'feriados?anio=2031')).feriados, [{ id: r.datos.id, fecha: d.fecha, descripcion: 'Otra' }])
  await base.ejecutar('DELETE FROM feriados WHERE fecha = $1', [d.fecha])
})

test('E77: toda relación entre tablas tiene su índice', async () => {
  const sin = await base.filas(`SELECT c.conrelid::regclass || '.' || a.attname AS columna FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
    WHERE c.contype = 'f' AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1])`)
  assert.deepEqual(sin.map((f) => f.columna), [])
})
