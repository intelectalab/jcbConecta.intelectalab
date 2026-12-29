import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { base, cerrarTodo, crearComprador, crearFabricante, crearOrden, escenario, formulario, limpiar, pdf, pedir, saldar, sesion, type Escenario } from './entorno.ts'

let e: Escenario
beforeEach(async () => { await limpiar(); e = await escenario() })
after(cerrarTodo)

type Campos = Parameters<typeof formulario>[0]
const HOY = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)
const enDias = (n: number) => new Date(Date.now() - 5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10)
const post = (token: string, ruta: string, cuerpo: object = {}) => pedir('POST', ruta, { token, cuerpo })
const forma = (token: string | undefined, ruta: string, campos: Campos) => pedir('POST', ruta, { token, formulario: formulario(campos) })
const bien = (r: { estado: number; datos: any }) => assert.ok(r.estado < 300, `${r.estado} ${JSON.stringify(r.datos)}`)
const ultimo = async (tabla: string) => (await base.una(`SELECT max(id) AS id FROM ${tabla}`))!.id as number
const anticipar = async (referencia: string, monto: number) => { bien(await forma(e.comprador, 'anticipos', { monto: String(monto), referencia, fecha_pago: HOY, comprobante: pdf() })); return ultimo('anticipos') }
const mover = (id: number, accion: string, mas: object = {}, t = e.admin) => post(t, `anticipos/${id}/accion`, { accion, ...mas })

test('un anticipo confirmado habilita una sola orden y la operación no se repite', async () => {
  const [a, b] = [await crearOrden(e), await crearOrden(e)]
  const id = await anticipar('OP-1', a.total)
  assert.equal((await forma(e.comprador, 'anticipos', { monto: '10', referencia: 'op 1', fecha_pago: HOY, comprobante: pdf() })).estado, 422)
  bien(await mover(id, 'verificar', {}, e.finanzas))
  bien(await mover(id, 'confirmar'))
  const r = await Promise.all([a, b].map((o) => mover(id, 'vincular', { orden_id: o.id })))
  assert.deepEqual(r.map((x) => x.estado < 300).sort(), [false, true])
  assert.equal((await base.una("SELECT count(*) AS n FROM anticipos WHERE estado = 'Comprometido'"))!.n, 1)
})

test('los anticipos y el estado de cuenta son solo de su empresa', async () => {
  const id = await anticipar('OP-2', 100)
  const ajeno = await sesion('comprador', await crearComprador())
  assert.equal((await pedir('GET', `anticipos/${id}/comprobante`, { token: ajeno })).estado, 403)
  assert.ok(!JSON.stringify((await pedir('GET', 'estado-cuenta', { token: ajeno })).datos).includes('OP-2'))
  assert.equal((await mover(id, 'verificar', {}, e.comprador)).estado, 403)
})

test('pago al fabricante: no pasa del saldo, lo aprueba otra persona y se paga una vez', async () => {
  const o = await crearOrden(e, 'A', 1)
  // Sin pago del comprador no hay con qué pagar al fabricante.
  assert.equal((await post(e.finanzas, `pagos-fabricante/${o.id}/solicitudes`, { concepto: 'Saldo', monto: 1 })).estado, 422)
  await saldar(o.id)
  const solicitar = (monto: number) => post(e.finanzas, `pagos-fabricante/${o.id}/solicitudes`, { concepto: 'Saldo', monto })
  assert.equal((await solicitar(o.valor + 1)).estado, 422)
  const dos = await Promise.all([solicitar(600), solicitar(600)])
  assert.deepEqual(dos.map((x) => x.estado < 300).sort(), [false, true], JSON.stringify(dos.map((x) => x.datos)))
  const s = await ultimo('solicitudes_pago_fabricante')
  const pagar = (referencia: string) => forma(e.finanzas, `pagos-fabricante/solicitudes/${s}/pago`, { fecha: HOY, referencia })
  assert.equal((await pagar('T-1')).estado, 422)
  assert.equal((await post(e.finanzas, `pagos-fabricante/solicitudes/${s}/aprobar`)).estado, 422)
  bien(await post(e.admin, `pagos-fabricante/solicitudes/${s}/aprobar`))
  assert.deepEqual((await Promise.all([pagar('T-1'), pagar('T-2')])).map((x) => x.estado < 300).sort(), [false, true])
  assert.equal((await base.una('SELECT count(*) AS n FROM pagos_fabricante'))!.n, 1)
  // E72: esa operación no paga otra solicitud, ni escrita de otra forma.
  const usada = (await base.una('SELECT referencia FROM pagos_fabricante'))!.referencia as string
  bien(await solicitar(100))
  const s2 = await ultimo('solicitudes_pago_fabricante')
  bien(await post(e.admin, `pagos-fabricante/solicitudes/${s2}/aprobar`))
  const pagarOtra = (referencia: string) => forma(e.finanzas, `pagos-fabricante/solicitudes/${s2}/pago`, { fecha: HOY, referencia })
  assert.match((await pagarOtra(usada.toLowerCase().replace('-', ' '))).datos.errors.referencia[0], /ya se usó/)
  assert.equal((await pagarOtra('---')).estado, 422)
  bien(await pagarOtra('T-3'))
  const ajeno = await sesion('fabricante', await crearFabricante())
  assert.equal((await pedir('GET', 'mis-pagos', { token: ajeno })).datos.ordenes.length, 0)
})

test('membresía: cupón con un solo uso, aprobación y plan activo', async () => {
  const plan = (await base.una("SELECT id FROM planes WHERE tipo = 'comprador' ORDER BY id OFFSET 1 LIMIT 1"))!.id
  bien(await post(e.admin, 'membresias/cupones', { codigo: 'PROMO-20', descripcion: 'Lanzamiento', porcentaje: 20, usos_maximos: 1, aplica_a: 'ambos', todos_los_cobros: false, activo: true }))
  const pagar = (token: string, referencia: string) => forma(token, 'mi-membresia/pagos', { plan_id: String(plan), meses: '3', moneda: 'USD', cupon: 'promo-20', referencia, comprobante: pdf() })
  const segunda = await sesion('comprador', await crearComprador())
  const r = await Promise.all([pagar(e.comprador, 'M1'), pagar(segunda, 'M2')])
  assert.deepEqual(r.map((x) => x.estado < 300).sort(), [false, true], JSON.stringify(r.map((x) => x.datos)))
  const id = await ultimo('cobros')
  assert.equal((await post(e.comprador, `membresias/cobros/${id}/aprobar`)).estado, 403)
  const k = await Promise.all([1, 2].map(() => post(e.admin, `membresias/cobros/${id}/aprobar`)))
  assert.equal(k.filter((x) => x.estado < 300).length, 1)
  const cobro = (await base.una('SELECT empresa_id FROM cobros WHERE id = $1', [id]))!
  assert.equal((await base.una('SELECT plan_id FROM compradores WHERE id = $1', [cobro.empresa_id]))!.plan_id, plan)
})

test('E71: una operación paga una sola vez, sea anticipo, membresía o publicidad', async () => {
  const plan = (await base.una("SELECT id FROM planes WHERE tipo = 'comprador' ORDER BY id OFFSET 1 LIMIT 1"))!.id
  const pagar = (token: string, referencia: string) => forma(token, 'mi-membresia/pagos', { plan_id: String(plan), meses: '1', moneda: 'USD', referencia, comprobante: pdf() })
  const otra = await sesion('comprador', await crearComprador())
  const r = await Promise.all([pagar(e.comprador, 'Op. 77-1'), pagar(otra, 'OP771')])
  assert.deepEqual(r.map((x) => x.estado).sort(), [201, 422], JSON.stringify(r.map((x) => x.datos)))
  assert.match(r.find((x) => x.estado === 422)!.datos.errors.referencia[0], /ya se registró/)
  const anticipo = () => forma(e.comprador, 'anticipos', { monto: '10', referencia: 'op 771', fecha_pago: HOY, comprobante: pdf() })
  assert.equal((await anticipo()).estado, 422)
  bien(await post(e.admin, `membresias/cobros/${await ultimo('cobros')}/rechazar`, { nota: 'No llegó la transferencia' }))
  bien(await anticipo())
  assert.equal((await pagar(otra, 'OP-771')).estado, 422)
  // Un anticipo y una membresía de la misma empresa a la vez no se bloquean entre sí.
  const v = await Promise.all([pagar(e.comprador, 'V1'), forma(e.comprador, 'anticipos', { monto: '10', referencia: 'V2', fecha_pago: HOY, comprobante: pdf() })])
  v.forEach(bien)
})

test('el enlace de pago sirve una sola vez y sin sesión', async () => {
  const plan = (await base.una("SELECT id FROM planes WHERE tipo = 'comprador' ORDER BY id OFFSET 1 LIMIT 1"))!.id
  const r = await post(e.comprador, 'mi-membresia/enlace', { plan_id: plan, meses: 1 })
  bien(r)
  const ruta = `pagar/${r.datos.url.split('/').at(-1)}`
  assert.equal((await pedir('GET', ruta)).estado, 200)
  const pagar = (ref: string) => forma(undefined, ruta, { moneda: 'USD', referencia: ref, comprobante: pdf() })
  assert.equal((await Promise.all([pagar('E1'), pagar('E2')])).filter((x) => x.estado < 300).length, 1)
  assert.equal((await base.una('SELECT count(*) AS n FROM cobros'))!.n, 1)
  assert.notEqual((await pedir('GET', ruta)).estado, 200)
})

test('publicidad: los cupos no se venden dos veces', async () => {
  const espacio = (await base.una("INSERT INTO espacios_publicidad (ubicacion, nombre, cupos, precio_dia, activo) VALUES ('banner', 'Banner', 1, 10, true) ON CONFLICT (ubicacion) DO UPDATE SET cupos = 1 RETURNING id"))!.id
  const otro = await sesion('fabricante', await crearFabricante())
  const pedirEspacio = (token: string, referencia: string) => forma(token, 'mi-publicidad', { espacio_id: String(espacio), desde: enDias(5), dias: '7', moneda: 'USD', referencia, comprobante: pdf() })
  const r = await Promise.all([pedirEspacio(e.fabricante, 'P1'), pedirEspacio(otro, 'P2')])
  assert.deepEqual(r.map((x) => x.estado < 300).sort(), [false, true], JSON.stringify(r.map((x) => x.datos)))
})

test('E75: la publicidad se paga en soles con el tipo de cambio del día, sin pedir otra conexión', async () => {
  const espacio = (await base.una("INSERT INTO espacios_publicidad (ubicacion, nombre, cupos, precio_dia, activo) VALUES ('banner', 'Banner', 1, 10, true) ON CONFLICT (ubicacion) DO UPDATE SET cupos = 1, precio_dia = 10 RETURNING id"))!.id
  await base.ejecutar('INSERT INTO tipos_cambio (fecha, valor) VALUES ($1, 3.75) ON CONFLICT (fecha) DO UPDATE SET valor = 3.75', [enDias(0)])
  const r = await forma(e.fabricante, 'mi-publicidad', { espacio_id: String(espacio), desde: enDias(5), dias: '7', moneda: 'PEN', referencia: 'S1', comprobante: pdf() })
  assert.ok(r.estado < 300, JSON.stringify(r.datos))
  assert.deepEqual(await base.una('SELECT moneda, monto::float8 AS monto, monto_moneda::float8 AS soles FROM cobros ORDER BY id DESC LIMIT 1'), { moneda: 'PEN', monto: 70, soles: 262.5 })
})

test('trading: los pasos van en orden y solo en la modalidad B', async () => {
  const [a, b] = [await crearOrden(e, 'A', 1), await crearOrden(e, 'B', 1)]
  assert.ok((await post(e.admin, `trading/${a.id}/emitir`)).estado >= 400)
  assert.equal((await post(e.admin, `trading/${b.id}/propiedad`)).estado, 422)
  bien(await post(e.admin, `trading/${b.id}/emitir`))
  assert.equal((await post(e.admin, `trading/${b.id}/propiedad`)).estado, 422)
  await base.ejecutar("INSERT INTO pagos_fabricante (orden_id, monto, concepto, referencia, fecha) VALUES ($1, $2, 'Total', 'T9', now())", [b.id, b.valor])
  bien(await forma(e.admin, `trading/${b.id}/factura-fabricante`, { numero: 'E001-1', archivo: pdf() }))
  bien(await post(e.admin, `trading/${b.id}/propiedad`))
})

test('el comprador ve qué le toca pagar y JCB compara cada pago con lo acordado', async () => {
  const [a, b] = [await crearOrden(e), await crearOrden(e, 'A', 4)]
  bien(await forma(e.comprador, 'anticipos', { monto: '100', referencia: 'OP-9', fecha_pago: HOY, orden_id: String(a.id), comprobante: pdf() }))
  const suyo = (await pedir('GET', 'anticipos', { token: e.comprador })).datos
  assert.deepEqual(suyo.saldos_por_pagar.map((o: any) => [o.id, o.toca, o.por_confirmar, o.monto]), [[b.id, true, false, b.total]])
  const jcb = (await pedir('GET', 'anticipos', { token: e.admin })).datos
  assert.deepEqual([jcb.saldos_por_pagar, jcb.anticipos[0].acordado, jcb.anticipos[0].producto, jcb.anticipos[0].total_orden], [null, a.total / 2, 'Polo piqué', a.total])
  const ajeno = await sesion('comprador', await crearComprador())
  assert.deepEqual((await pedir('GET', 'anticipos', { token: ajeno })).datos.saldos_por_pagar, [])
  // El fabricante no recibe nada de lo que paga el comprador.
  const cobros = (await pedir('GET', 'mis-pagos', { token: e.fabricante })).datos.ordenes
  assert.ok(cobros[0].producto && !JSON.stringify(cobros).includes('total_comprador'))
})

test('«Habilitar» confirma y vincula en un paso, una sola vez y sin que verifique la misma persona', async () => {
  const o = await crearOrden(e)
  const registrar = async (monto: number, referencia: string) => { bien(await forma(e.comprador, 'anticipos', { monto: String(monto), referencia, fecha_pago: HOY, orden_id: String(o.id), comprobante: pdf() })); return ultimo('anticipos') }
  const corto = await registrar(o.total / 2 - 1, 'H-1')
  assert.equal((await mover(corto, 'habilitar')).estado, 422, 'falta verificarlo')
  bien(await mover(corto, 'verificar', {}, e.finanzas))
  assert.match((await mover(corto, 'habilitar')).datos.errors.orden_id[0], /no cubre/)
  bien(await mover(corto, 'observar', { motivo: 'Falta completar el monto' }))
  const id = await registrar(o.total / 2, 'H-2')
  bien(await mover(id, 'verificar', {}, e.finanzas))
  assert.equal((await mover(id, 'habilitar', {}, e.finanzas)).estado, 403)
  const vista = (await pedir('GET', `anticipos?pagina=1&ver=${corto}&filtro_estado=${encodeURIComponent('En verificación')}`, { token: e.admin })).datos
  assert.deepEqual([vista.elegida.id, vista.anticipos.map((a: any) => a.id), 'habilitar' in vista.anticipos[0].acciones], [corto, [id], true])
  const r = await Promise.all([1, 2].map(() => mover(id, 'habilitar')))
  assert.deepEqual(r.map((x) => x.estado).sort(), [200, 422], JSON.stringify(r.map((x) => x.datos)))
  assert.deepEqual(await base.una('SELECT a.estado, a.orden_id = o.id AS suya, a.confirmado_por IS NOT NULL AS firmado, o.hito_actual FROM anticipos a JOIN ordenes o ON o.id = $2 WHERE a.id = $1', [id, o.id]), { estado: 'Comprometido', suya: true, firmado: true, hito_actual: 1 })
})
