import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { base, cerrarTodo, crearComprador, crearOrden, descargar, escenario, formulario, limpiar, pdf, pedir, saldar, sesion, type Escenario } from './entorno.ts'

let e: Escenario
let gerencia: string
let ubicacion: number
let puntos: { punto_control_id: number; conforme: boolean; nota?: string }[]
beforeEach(async () => {
  await limpiar()
  e = await escenario()
  gerencia = await sesion('gerencia')
  ubicacion = (await base.una('SELECT id FROM ubicaciones WHERE activa AND NOT es_despacho ORDER BY orden LIMIT 1'))!.id
  puntos = (await base.filas('SELECT id FROM puntos_control WHERE activo ORDER BY orden')).map((p) => ({ punto_control_id: p.id, conforme: true }))
})
after(cerrarTodo)

const HOY = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)
const post = (token: string, ruta: string, cuerpo: object = {}) => pedir('POST', ruta, { token, cuerpo })
const bien = (r: { estado: number; datos: any }) => assert.ok(r.estado < 300, `${r.estado} ${JSON.stringify(r.datos)}`)
const recibir = (id: number, mas: object = {}) => post(e.admin, `recepcion/${id}`, { fecha: HOY, bultos: 4, peso_kg: 12.5, ubicacion_id: ubicacion, puntos, unidades: 200, ...mas })
const saldo = async (id: number) => (await base.una("SELECT COALESCE(sum(signo * cantidad), 0)::int AS n FROM almacen_movimientos WHERE orden_id = $1 AND estado = 'Aplicado'", [id]))!.n
const hito = async (id: number) => (await base.una('SELECT hito_actual FROM ordenes WHERE id = $1', [id]))!.hito_actual

test('recibir conforme registra el lote, el hito 5 y el ingreso; dos clics no reciben dos veces', async () => {
  const o = await crearOrden(e, 'A', 4)
  const r = await Promise.all([recibir(o.id), recibir(o.id)])
  assert.deepEqual(r.map((x) => x.estado).sort(), [201, 422], JSON.stringify(r.map((x) => x.datos)))
  assert.deepEqual([await saldo(o.id), await hito(o.id), (await base.una('SELECT count(*) AS n FROM casos'))!.n], [200, 5, 0])
})

test('recibir con faltantes abre un caso y propone el ajuste al fabricante', async () => {
  const o = await crearOrden(e, 'A', 4)
  assert.equal((await recibir(o.id, { unidades: 201 })).estado, 422)
  assert.equal((await recibir(o.id, { puntos: puntos.map((p, i) => ({ ...p, conforme: i > 0 })) })).estado, 422)
  bien(await recibir(o.id, { unidades: 190 }))
  const a = (await base.una('SELECT * FROM ajustes_fabricante'))!
  assert.deepEqual([Number(a.monto), a.origen, a.estado, a.caso_id], [-50, 'Inspección', 'Solicitado', (await base.una('SELECT id FROM casos'))!.id])
})

test('el saldo del almacén nunca queda negativo y el ajuste lo aprueba otra persona', async () => {
  const o = await crearOrden(e, 'A', 4)
  bien(await recibir(o.id))
  assert.equal((await post(e.admin, `almacen/${o.id}/salida`, { cantidad: 10 })).estado, 422)
  bien(await pedir('POST', `envios/${o.id}`, { token: e.admin, formulario: formulario({ bultos: '3' }) }))
  await saldar(o.id)
  const r = await Promise.all([1, 2].map(() => post(e.admin, `almacen/${o.id}/salida`, { cantidad: 150 })))
  assert.deepEqual(r.map((x) => x.estado).sort(), [201, 422])
  assert.equal((await post(e.admin, 'almacen/ajustes', { orden_id: o.id, cantidad: -51, motivo: 'Faltaron prendas' })).estado, 422)
  bien(await post(e.admin, 'almacen/ajustes', { orden_id: o.id, cantidad: -5, motivo: 'Faltaron prendas' }))
  const m = (await base.una('SELECT max(id) AS id FROM almacen_movimientos'))!.id
  assert.equal(await saldo(o.id), 50)
  assert.equal((await post(e.admin, `almacen/movimientos/${m}/aprobar`)).estado, 422)
  bien(await post(gerencia, `almacen/movimientos/${m}/aprobar`))
  assert.equal(await saldo(o.id), 45)
  bien(await post(e.admin, `almacen/movimientos/${m}/revertir`, { motivo: 'Se contó mal' }))
  assert.equal((await post(e.admin, `almacen/movimientos/${m}/revertir`, { motivo: 'Se contó mal' })).estado, 422)
})

test('la entrega exige salida, saldo pagado y almacén en cero', async () => {
  const o = await crearOrden(e, 'A', 4)
  bien(await recibir(o.id))
  const ficha = { bultos: '3', peso_kg: '9.5', consignatario: 'Ana', destino: 'Caracas', via: 'Aérea', transportista: 'Aerolínea', guia: 'AWB-1', fecha_salida: HOY }
  const guardar = (mas = {}) => pedir('POST', `envios/${o.id}`, { token: e.admin, formulario: formulario({ ...ficha, ...mas }) })
  assert.equal((await guardar({ guia: '' })).estado, 422)
  // E70: ni la fecha de salida ni la salida del almacén pasan con saldo pendiente o por confirmar.
  bien(await guardar({ fecha_salida: '' }))
  assert.match((await guardar()).datos.errors.fecha_salida[0], /saldo pendiente/)
  assert.match((await post(e.admin, `almacen/${o.id}/salida`, { cantidad: 10 })).datos.errors.cantidad[0], /saldo pendiente/)
  await base.ejecutar('UPDATE ordenes SET saldo_registrado_at = now() WHERE id = $1', [o.id])
  assert.match((await post(e.admin, `almacen/${o.id}/salida`, { cantidad: 10 })).datos.message, /por confirmar/)
  assert.equal(await saldo(o.id), 200)
  const enMapa = async () => (await pedir('GET', 'almacen?pagina=1', { token: e.admin })).datos.mapa.find((x: any) => x.id === o.id)
  assert.deepEqual([(await enMapa()).falta, (await enMapa()).por_confirmar, (await enMapa()).unidades], [o.total, true, 200])
  await saldar(o.id)
  assert.equal((await enMapa()).falta, 0)
  bien(await guardar())
  assert.match((await guardar({ fecha_entrega: HOY })).datos.message, /quedan 200 u\. en el almacén/)
  bien(await post(e.admin, `almacen/${o.id}/salida`, { cantidad: 200 }))
  bien(await guardar({ fecha_entrega: HOY }))
  assert.equal(await hito(o.id), 6)
})

test('un consolidado sale con todo pagado, despacha el almacén y entrega sus órdenes', async () => {
  const [a, b] = [await crearOrden(e, 'A', 4), await crearOrden(e, 'A', 4)]
  for (const o of [a, b]) bien(await recibir(o.id))
  const crear = () => post(e.admin, 'exportacion', { via: 'Aérea', destino: 'CARACAS', ordenes: [a.id, b.id], bultos: 7, peso_kg: 20, volumen_m3: 1.25, transportista: 'Carga', guia: 'G1' })
  const r = await Promise.all([crear(), crear()])
  assert.deepEqual(r.map((x) => x.estado).sort(), [201, 422], JSON.stringify(r.map((x) => x.datos)))
  const k = (await base.una('SELECT id, json_array_length(tramos) - 1 AS ultimo FROM consolidados'))!
  bien(await pedir('PATCH', `exportacion/${k.id}`, { token: e.admin, cuerpo: { volumen_m3: 1.5 } }))
  // Antes de salir, el comprador no recibe transportista ni guía.
  const viaje = async () => (await pedir('GET', 'seguimiento-exportacion', { token: e.comprador })).datos.ordenes[0]
  assert.deepEqual([(await viaje()).guia, (await viaje()).transportista], [null, null])
  await saldar(a.id)
  assert.match((await post(e.admin, `exportacion/${k.id}/tramo`, { tramo: 1, fecha: HOY })).datos.message, /saldo pendiente/)
  assert.equal(await saldo(a.id), 200)
  await saldar(b.id)
  bien(await post(e.admin, `exportacion/${k.id}/tramo`, { tramo: 1, fecha: HOY }))
  assert.deepEqual([await saldo(a.id), await saldo(b.id)], [0, 0])
  assert.equal((await viaje()).guia, 'G1')
  assert.equal((await pedir('DELETE', `exportacion/${k.id}`, { token: e.admin })).estado, 422)
  bien(await post(e.admin, `exportacion/${k.id}/tramo`, { tramo: k.ultimo, fecha: HOY }))
  assert.deepEqual([await hito(a.id), await hito(b.id)], [6, 6])
  assert.equal((await pedir('GET', 'seguimiento-exportacion', { token: e.comprador })).datos.ordenes.length, 2)
  assert.equal((await pedir('GET', 'seguimiento-exportacion', { token: await sesion('comprador', await crearComprador()) })).datos.ordenes.length, 0)
})

test('documentos del consolidado: unos se suben y el packing list lo genera la plataforma', async () => {
  const o = await crearOrden(e, 'A', 4)
  bien(await recibir(o.id))
  bien(await post(e.admin, 'exportacion', { via: 'Aérea', destino: 'Caracas', ordenes: [o.id] }))
  const k = (await base.una('SELECT id FROM consolidados'))!.id
  bien(await pedir('POST', `exportacion/${k}/documentos/guia_nacional`, { token: e.admin, formulario: formulario({ archivo: pdf(), numero: 'G1' }) }))
  assert.equal((await pedir('POST', `exportacion/${k}/documentos/guia_nacional`, { token: e.comprador, formulario: formulario({ archivo: pdf() }) })).estado, 403)
  const r = await descargar(`exportacion/${k}/documentos/packing_list`, e.admin)
  assert.deepEqual([r.estado, r.cabeceras['content-type'], r.cuerpo.subarray(0, 5).toString()], [200, 'application/pdf', '%PDF-'])
  assert.equal((await pedir('POST', `exportacion/${k}/documentos/packing_list`, { token: e.admin, formulario: formulario({ archivo: pdf() }) })).estado >= 400, true)
})
