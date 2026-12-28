import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { base, cerrarTodo, crearComprador, crearFabricante, crearOrden, crearProducto, escenario, formulario, limpiar, OFERTA, pedir, png, saldar, sesion, type Escenario } from './entorno.ts'

let e: Escenario
beforeEach(async () => { await limpiar(); e = await escenario() })
after(cerrarTodo)

const post = (token: string, ruta: string, cuerpo: object = {}) => pedir('POST', ruta, { token, cuerpo })
const error = (r: { datos: any }, campo: string) => r.datos.errors?.[campo]?.[0]
async function cotizar(cantidad = 200): Promise<number> {
  const r = await post(e.comprador, 'cotizaciones', { producto_id: e.producto, cantidad })
  assert.equal(r.estado, 201, JSON.stringify(r.datos))
  return (await base.una('SELECT max(id) AS id FROM cotizaciones'))!.id
}

test('de la solicitud a la orden: respuesta, contraoferta y modalidad con el porcentaje congelado', async () => {
  const q = await cotizar()
  assert.equal((await post(e.comprador, `cotizaciones/${q}/responder`, OFERTA)).estado, 403)
  assert.equal((await post(e.fabricante, `cotizaciones/${q}/responder`, OFERTA)).estado, 200)
  assert.equal(error(await post(e.fabricante, `cotizaciones/${q}/responder`, OFERTA), 'escalas'), 'Esta cotización ya fue respondida.')
  await post(e.comprador, `cotizaciones/${q}/contraoferta`, { precio: '4.50' })
  assert.match(error(await post(e.comprador, `cotizaciones/${q}/aceptar`, { modalidad: 'A' }), 'modalidad'), /contraoferta pendiente/)
  await post(e.fabricante, `cotizaciones/${q}/contraoferta/resolver`, { aceptar: true })
  // Dos clics a la vez: una sola orden.
  const r = await Promise.all([post(e.comprador, `cotizaciones/${q}/aceptar`, { modalidad: 'A' }), post(e.comprador, `cotizaciones/${q}/aceptar`, { modalidad: 'B' })])
  assert.deepEqual(r.map((x) => x.estado < 300).sort(), [false, true])
  const [o, ...mas] = await base.filas('SELECT * FROM ordenes')
  assert.equal(mas.length, 0)
  assert.equal(Number(o!.valor_mercaderia), 900)
  assert.equal(Math.round(Number(o!.total_comprador) * 100), 90000 + Math.round(Number(o!.monto_jcb) * 100))
})

test('E83: el tope de variantes vale también si llegan como objeto', async () => {
  const v = (n: number) => Array.from({ length: n }, () => ({ color: 'a', talla: 'b', cantidad: 1 }))
  const pedir200 = (variantes: object) => post(e.comprador, 'cotizaciones', { producto_id: e.producto, variantes })
  for (const x of [v(201), { ...v(201) }]) assert.match(error(await pedir200(x), 'variantes'), /no debe tener más de 200 elementos/)
  for (const x of [v(200), { ...v(200) }]) assert.equal((await pedir200(x)).estado, 201)
  assert.equal((await base.una('SELECT count(*) AS n FROM cotizacion_variantes'))!.n, 400)
})

test('una empresa no ve ni cambia lo de otra', async () => {
  const q = await cotizar()
  const o = await crearOrden(e)
  const ajeno = await sesion('comprador', await crearComprador())
  const taller = await sesion('fabricante', await crearFabricante())
  for (const t of [ajeno, taller]) {
    assert.equal((await pedir('GET', `cotizaciones/${q}`, { token: t })).estado, 404)
    assert.equal((await pedir('GET', `ordenes/${o.id}`, { token: t })).estado, 404)
    assert.deepEqual((await pedir('GET', 'ordenes', { token: t })).datos.ordenes, [])
  }
  assert.equal((await post(ajeno, `cotizaciones/${q}/aceptar`, { modalidad: 'A' })).estado, 404)
  assert.equal((await post(taller, `cotizaciones/${q}/responder`, OFERTA)).estado, 404)
})

test('en la modalidad B el comprador no ve el precio del fabricante ni el margen', async () => {
  const o = await crearOrden(e, 'B')
  const visto = JSON.stringify((await pedir('GET', `ordenes/${o.id}`, { token: e.comprador })).datos)
  assert.ok(!visto.includes('valor_mercaderia":1000') && !visto.includes('porcentaje_jcb":'), visto.slice(0, 600))
  const lista = (await pedir('GET', 'ordenes', { token: e.fabricante })).datos.ordenes
  assert.equal(lista[0].total, 1000)
})

test('límite mensual del plan: dos solicitudes a la vez no lo pasan', async () => {
  await base.ejecutar('UPDATE planes SET limite_cotizaciones_mes = 1')
  const una = () => post(e.comprador, 'cotizaciones', { producto_id: e.producto, cantidad: 200 })
  assert.deepEqual((await Promise.all([una(), una()])).map((r) => r.estado).sort(), [201, 422])
})

test('el carrito envía todo o nada', async () => {
  const otro = await crearProducto(e.fab, '3.00', 'Short')
  for (const p of [e.producto, otro]) assert.equal((await post(e.comprador, 'carrito', { producto_id: p, cantidad: 150 })).estado, 201)
  await base.ejecutar('UPDATE planes SET limite_cotizaciones_mes = 1')
  assert.match(error(await post(e.comprador, 'carrito/enviar'), 'items'), /permite 1 cotizaciones más/)
  await base.ejecutar('UPDATE planes SET limite_cotizaciones_mes = NULL')
  await base.ejecutar("UPDATE productos SET estado = 'Pausado' WHERE id = $1", [otro])
  assert.equal((await post(e.comprador, 'carrito/enviar')).estado, 422)
  assert.equal((await base.una('SELECT count(*) AS n FROM cotizaciones'))!.n, 0)
  await base.ejecutar("UPDATE productos SET estado = 'Publicado'")
  const r = await Promise.all([post(e.comprador, 'carrito/enviar'), post(e.comprador, 'carrito/enviar')])
  assert.equal(r.filter((x) => x.estado < 300).length, 1)
  assert.equal((await base.una('SELECT count(*) AS n FROM cotizaciones'))!.n, 2)
})

test('los hitos van en orden y cada uno lo registra quien corresponde', async () => {
  const o = await crearOrden(e, 'A', 1)
  await base.ejecutar("INSERT INTO anticipos (codigo, comprador_id, orden_id, monto, referencia, referencia_clave, fecha_pago, estado) VALUES ('AN-1', $1, $2, $3, 'R1', 'R1', now(), 'Comprometido')", [e.com, o.id, o.total])
  assert.equal((await post(e.comprador, `ordenes/${o.id}/hitos`, { numero: 2 })).datos.errors.numero[0], 'Este hito lo reporta el fabricante.')
  assert.equal((await post(e.fabricante, `ordenes/${o.id}/hitos`, { numero: 3 })).estado, 422)
  const r = await post(e.fabricante, `ordenes/${o.id}/hitos`, { numero: 2 })
  assert.equal(r.estado, 200, JSON.stringify(r.datos))
  assert.equal((await base.una('SELECT hito_actual FROM ordenes WHERE id = $1', [o.id]))!.hito_actual, 2)
})

test('el saldo lo confirma otra persona y una operación no se usa dos veces', async () => {
  const [o, otra] = [await crearOrden(e, 'A', 4), await crearOrden(e, 'A', 4)]
  const pago = { referencia: 'OP 77', monto: o.total }
  assert.equal((await post(e.finanzas, `ordenes/${o.id}/saldo`, pago)).estado, 200)
  const confirmar = (t: string) => post(t, `ordenes/${o.id}/saldo/decision`, { accion: 'confirmar' })
  assert.equal((await confirmar(e.finanzas)).estado, 403)
  assert.equal((await confirmar(await sesion('gerencia'))).estado, 200)
  assert.equal((await confirmar(e.admin)).estado, 422)
  assert.equal((await post(e.finanzas, `ordenes/${otra.id}/saldo`, { ...pago, referencia: 'op-77' })).estado, 422)
})

test('un reclamo se conversa y se cierra; una orden ajena no admite casos', async () => {
  const o = await crearOrden(e, 'A', 6)
  await saldar(o.id)
  const caso = (t: string) => pedir('POST', `ordenes/${o.id}/casos`, { token: t, formulario: formulario({ tipo: 'Reclamo', motivo: 'La tela llegó manchada', evidencia: png() }) })
  assert.equal((await caso(await sesion('comprador', await crearComprador()))).estado, 404)
  const r = await caso(e.comprador)
  assert.equal(r.estado, 201, JSON.stringify(r.datos))
  const id = (await base.una('SELECT max(id) AS id FROM casos'))!.id
  assert.equal((await post(e.comprador, `casos/${id}/cerrar`, { estado: 'Resuelto', resolucion: 'Todo resuelto' })).estado, 403)
  assert.equal((await post(e.admin, `casos/${id}/cerrar`, { estado: 'Resuelto', resolucion: 'Se repone la mercadería' })).estado, 200)
  assert.equal((await post(e.admin, `casos/${id}/cerrar`, { estado: 'Resuelto', resolucion: 'Se repone la mercadería' })).estado, 422)
})
