import './variables.ts'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { paginaDe, type Definicion, type Pedido } from '../src/paginas.ts'
import { base, cerrarTodo, crearComprador, crearOrden, crearProducto, escenario, formulario, limpiar, pedir, sesion, type Escenario } from './entorno.ts'

/** Listas por páginas (E78): lo que se ve por páginas es exactamente lo que trae la lista completa. */
let e: Escenario
let ajeno: string
const HOY = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)
const ver = async (ruta: string, q: Record<string, string | number> = {}, token = e.admin) => {
  const r = await pedir('GET', `${ruta}${Object.keys(q).length ? `?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}` : ''}`, { token })
  assert.equal(r.estado, 200, `${ruta} ${JSON.stringify(q)}: ${JSON.stringify(r.datos)}`)
  return r.datos
}
const bien = (r: { estado: number; datos: any }) => assert.ok(r.estado < 300, `${r.estado} ${JSON.stringify(r.datos)}`)

before(async () => {
  await limpiar()
  e = await escenario()
  const otro = await crearComprador()
  ajeno = await sesion('comprador', otro)
  // Una orden en cada etapa de las dos modalidades, dos recibidas en almacén, cotizaciones sueltas y anticipos en varios estados.
  const ordenes = []
  for (const [modalidad, hito] of [['A', 0], ['B', 1], ['A', 2], ['B', 3], ['A', 4], ['B', 4], ['A', 4], ['A', 6]] as const) ordenes.push(await crearOrden(e, modalidad, hito))
  await crearOrden({ ...e, comprador: ajeno }, 'B', 1)
  const ubicacion = (await base.una('SELECT id FROM ubicaciones WHERE activa AND NOT es_despacho ORDER BY orden LIMIT 1'))!.id
  const puntos = (await base.filas('SELECT id FROM puntos_control WHERE activo')).map((p) => ({ punto_control_id: p.id, conforme: true }))
  for (const [i, unidades] of [[4, 200], [5, 190]] as const) bien(await pedir('POST', `recepcion/${ordenes[i]!.id}`, { token: e.admin, cuerpo: { fecha: HOY, bultos: 4, peso_kg: 12.5, ubicacion_id: ubicacion, puntos, unidades } }))
  bien(await pedir('POST', `envios/${ordenes[4]!.id}`, { token: e.admin, formulario: formulario({ bultos: '3', destino: 'Caracas', via: 'Aérea' }) }))
  bien(await pedir('POST', 'almacen/ajustes', { token: e.admin, cuerpo: { orden_id: ordenes[5]!.id, cantidad: -5, motivo: 'Faltaron prendas' } }))
  await base.ejecutar('UPDATE ordenes SET cancelada_at = now() WHERE id = $1', [ordenes[2]!.id])
  await crearProducto(e.fab, '7.50', 'Camisón de algodón')
  await base.ejecutar("INSERT INTO productos (fabricante_id, categoria_id, nombre, precio_unitario, precio_incluye_impuesto, pedido_minimo, estado) SELECT $1, (SELECT min(id) FROM categorias), 'Short ' || x, 3, false, 50, x FROM unnest(array['En revisión', 'Rechazado', 'Pausado']) x", [e.fab])
  for (let i = 0; i < 4; i++) bien(await pedir('POST', 'cotizaciones', { token: e.comprador, cuerpo: { producto_id: e.producto, cantidad: 100 + i } }))
  await base.ejecutar(`INSERT INTO anticipos (codigo, comprador_id, monto, moneda, referencia, fecha_pago, estado, orden_id) SELECT 'AN-P' || n, $1, 100.10 * n, 'USD', 'OP ' || n, $2::date - 20 * n::int, (array['Pendiente', 'En verificación', 'Confirmado', 'Comprometido', 'Aplicado'])[n], CASE n WHEN 4 THEN $3::bigint WHEN 5 THEN $4::bigint END FROM generate_series(1, 5) n`, [e.com, HOY, ordenes[1]!.id, ordenes[7]!.id])
})
after(cerrarTodo)

test('centro de control: las alertas por páginas son las mismas que sin páginas, y los indicadores no cambian', async () => {
  const todo = await ver('centro-control')
  assert.ok(todo.alertas.length > 5, `${todo.alertas.length} alertas`)
  assert.equal(todo.lista, undefined)
  const juntas = []
  for (let n = 1, paginas = 1; n <= paginas; n++) {
    const p = await ver('centro-control', { pagina: n, por_pagina: 3 })
    paginas = p.lista.paginas
    juntas.push(...p.alertas)
    assert.deepEqual([p.indicadores, p.embudo, p.lista.total], [todo.indicadores, todo.embudo, todo.alertas.length])
  }
  assert.deepEqual(juntas, todo.alertas)
  const altas = todo.alertas.filter((a: any) => a.severidad === 'alta')
  const criticas = await ver('centro-control', { pagina: 1, por_pagina: 100, tarjeta: 'criticas' })
  assert.deepEqual([criticas.alertas, criticas.lista.conteos.criticas], [altas, altas.length])
  const area = await ver('centro-control', { pagina: 1, por_pagina: 100, filtro_area: '/cotizaciones' })
  assert.deepEqual(area.alertas, todo.alertas.filter((a: any) => a.ruta.startsWith('/cotizaciones?abrir=')))
  // La portada agrupa todas las alertas por pantalla, primero lo crítico.
  assert.equal(todo.por_area.reduce((t: number, x: any) => t + x.cantidad, 0), todo.alertas.length)
  assert.equal(todo.por_area.reduce((t: number, x: any) => t + x.criticas, 0), altas.length)
  assert.ok(todo.por_area[0].criticas >= todo.por_area.at(-1).criticas)
  assert.equal((await pedir('GET', 'centro-control?pagina=1', { token: e.comprador })).estado, 403)
})

/** Sin los enlaces firmados, que cambian con la hora. */
const limpia = (filas: any[]) => filas.map(({ imagen, ...f }) => f)
const LISTAS: [ruta: string, campo: string, minimo: number, fijo?: Record<string, string>][] = [['cotizaciones', 'cotizaciones', 13], ['ordenes', 'ordenes', 9], ['planificacion', 'cronograma', 7], ['recepcion', 'ordenes', 4], ['almacen', 'ordenes', 2], ['almacen', 'kardex', 2, { lista: 'kardex' }],
  ['envios', 'ordenes', 5], ['anticipos', 'anticipos', 5], ['pagos-fabricante', 'ordenes', 7], ['trading', 'ordenes', 4], ['catalogo-admin', 'productos', 5]]

for (const [ruta, campo, minimo, fijo = {}] of LISTAS) {
  test(`${ruta} (${campo}): las páginas suman la lista completa, con cada filtro y cada tarjeta`, async () => {
    const completa = limpia((await ver(ruta))[campo])
    assert.ok(completa.length >= minimo, `solo ${completa.length} filas`)
    const id = campo === 'kardex' ? 'clave' : 'id'
    const recorrer = async (q: Record<string, string>) => {
      const filas: any[] = []
      let paginas = 1
      let lista: any
      for (let n = 1; n <= paginas; n++) {
        const d = await ver(ruta, { ...fijo, ...q, pagina: n, por_pagina: 2 })
        lista = d.lista
        paginas = lista.paginas
        assert.ok(d[campo].length <= 2)
        filas.push(...limpia(d[campo]))
      }
      assert.equal(filas.length, lista.total)
      return { filas, lista }
    }
    const todo = await recorrer({})
    assert.deepEqual(todo.filas, completa)
    assert.equal(todo.lista.sin_filtros, completa.length)
    for (const [clave, opciones] of Object.entries<string[]>(todo.lista.opciones)) {
      const vistas = []
      for (const o of opciones) {
        const r = await recorrer({ [`filtro_${clave}`]: o })
        assert.ok(r.filas.length > 0, `${clave}=${o} no trae nada`)
        vistas.push(...r.filas)
      }
      // Cada fila cae en una sola opción del desplegable y no se repite.
      assert.equal(new Set(vistas.map((f) => f[id])).size, vistas.length)
      for (const f of vistas) assert.deepEqual(f, completa.find((x) => x[id] === f[id]))
    }
    for (const tarjeta of Object.keys(todo.lista.conteos)) {
      const r = await recorrer({ tarjeta })
      assert.deepEqual(r.lista.conteos, todo.lista.conteos, 'elegir una tarjeta no cambia los números de las demás')
      assert.ok(r.filas.length <= completa.length)
    }
    const codigo = completa[0].codigo ?? completa[0].orden ?? completa[0].nombre
    assert.ok((await recorrer({ buscar: codigo.toLowerCase() })).filas.some((f) => f[id] === completa[0][id]))
    assert.equal((await recorrer({ buscar: 'no existe nada así' })).filas.length, 0)
    const excel = await ver(ruta, { ...fijo, pagina: 1, exportar: 1 })
    assert.deepEqual([excel[campo].length, excel.lista.paginas], [completa.length, 1])
    // Una página que ya no existe lleva a la última.
    assert.equal((await ver(ruta, { ...fijo, pagina: 999, por_pagina: 2 })).lista.pagina, todo.lista.paginas)
  })
}

test('las tarjetas cuentan y suman lo mismo que los indicadores de cada módulo', async () => {
  const conteos = async (ruta: string) => { const d = await ver(ruta, { pagina: 1 }); return { c: d.lista.conteos, i: d.indicadores } }
  const o = await conteos('ordenes')
  assert.deepEqual([o.c.en_curso, o.c.activas, o.c.atrasadas, o.c.entregadas, o.c.con_reclamo], [o.i.valor_en_curso, o.i.activas, o.i.atrasadas, o.i.entregadas, o.i.con_reclamo])
  const a = await conteos('anticipos')
  assert.deepEqual([a.c.por_verificar, a.c.disponibles, a.c.comprometidos, a.c.aplicados], [a.i.por_verificar, a.i.disponibles, a.i.comprometidos, a.i.aplicados])
  assert.deepEqual([a.c.por_verificar, a.c.por_verificar_n], [300.3, 2])
  const p = await conteos('pagos-fabricante')
  assert.deepEqual([p.c.pagado, p.c.saldo], [p.i.pagado, p.i.saldo])
  const r = await conteos('recepcion')
  assert.deepEqual(r.c, r.i)
  const m = await conteos('almacen')
  assert.equal(m.c.unidades, m.i.unidades)
})

test('un filtro, tarjeta, orden o página que no existe da 422', async () => {
  for (const q of ['pagina=0', 'pagina=x', 'pagina=1&por_pagina=101', 'pagina=1&filtro_clave=x', 'pagina=1&filtro_constructor=x', 'pagina=1&tarjeta=x', 'pagina=1&orden=id', 'pagina=1&dir=x', 'pagina=1&filtro_etapa=a&filtro_etapa=b', `pagina=1&buscar=${'a'.repeat(121)}`]) {
    assert.equal((await pedir('GET', `ordenes?${q}`, { token: e.admin })).estado, 422, q)
  }
  assert.equal((await pedir('GET', 'almacen?pagina=1&lista=x', { token: e.admin })).estado, 422)
})

test('cada empresa pagina solo lo suyo, también en las opciones de los filtros', async () => {
  const otra = (await base.una("SELECT razon_social FROM compradores ORDER BY id DESC LIMIT 1"))!.razon_social
  for (const [ruta, campo] of [['ordenes', 'ordenes'], ['cotizaciones', 'cotizaciones']] as const) {
    const d = await ver(ruta, { pagina: 1, filtro_comprador: '' }, ajeno)
    assert.deepEqual([d.lista.total, d.lista.sin_filtros, d.lista.opciones.comprador], [1, 1, [otra]])
    assert.deepEqual(limpia(d[campo]), limpia((await ver(ruta, {}, ajeno))[campo]))
  }
  assert.deepEqual((await ver('planificacion', { pagina: 1 }, e.fabricante)).lista.opciones.comprador, [])
  for (const ruta of ['almacen', 'trading', 'pagos-fabricante', 'recepcion', 'catalogo-admin']) assert.equal((await pedir('GET', `${ruta}?pagina=1`, { token: ajeno })).estado, 403, ruta)
})

test('órdenes: ordena por cualquier columna y el tablero trae cuántas hay por etapa', async () => {
  const total = (await ver('ordenes', { pagina: 1, orden: 'total', dir: 'desc' })).ordenes.map((o: any) => o.total)
  assert.deepEqual(total, [...total].sort((a: number, b: number) => b - a))
  const codigos = (await ver('ordenes', { pagina: 1, orden: 'codigo', dir: 'asc' })).ordenes.map((o: any) => o.codigo)
  assert.deepEqual(codigos, [...codigos].sort())
  const t = await ver('ordenes', { pagina: 1, tablero: 1 })
  assert.equal(t.por_etapa.reduce((s: number, n: number) => s + n, 0), 9)
  assert.equal(t.ordenes.length, 9)
  assert.equal(t.por_etapa[4], 1)
})

test('almacén por páginas: lo pendiente, lo que admite ingresos y la fila abierta', async () => {
  const [completo, d] = [await ver('almacen'), await ver('almacen', { pagina: 1, tarjeta: 'sin_ingreso' })]
  assert.equal(d.ordenes.length, 0)
  assert.deepEqual(d.por_aprobar, completo.kardex.filter((k: any) => k.por_aprobar > 0))
  assert.equal(d.por_aprobar.length, 1)
  assert.deepEqual(d.movimientos, completo.movimientos)
  assert.equal(d.admite_ingresos, true)
  assert.deepEqual((await ver('almacen', { pagina: 1, lista: 'ingreso' })).ordenes, completo.ordenes.filter((o: any) => o.puede_ingresar))
  const clave = completo.kardex[1].clave
  assert.deepEqual((await ver('almacen', { pagina: 1, lista: 'kardex', buscar: 'nada que ver', ver: clave })).elegida, completo.kardex[1])
  const orden = (await ver('trading')).ordenes[1]
  assert.deepEqual((await ver('trading', { pagina: 1, buscar: 'nada que ver', ver: orden.id })).elegida, orden)
  assert.equal((await ver('trading', { pagina: 1, ver: 999999 })).elegida, null)
})

test('reportes entrega el detalle de las órdenes solo si no se dice que no', async () => {
  const { detalle, ...resto } = await ver('reportes')
  assert.equal(detalle.length, 9)
  assert.deepEqual(await ver('reportes', { detalle: 'no' }), resto)
})

test('buscar no distingue acentos ni mayúsculas, y los números se ordenan como números', () => {
  const d: Definicion<{ n: string; v: number }> = { filtros: { n: (f) => f.n }, texto: (f) => [f.n], orden: { v: (f) => f.v } }
  const p: Pedido = { pagina: 1, porPagina: 10, buscar: '', filtros: {}, tarjeta: null, orden: 'v', dir: 1, exportar: false, ver: null }
  const filas = [{ n: 'Algodón', v: 10 }, { n: 'ALGODON ', v: 9 }, { n: 'Lino', v: 100 }]
  assert.deepEqual(paginaDe({ ...p, buscar: 'algodon' }, filas, d).filas.map((f) => f.v), [9, 10])
  assert.deepEqual(paginaDe({ ...p, dir: -1 }, filas, d).filas.map((f) => f.v), [100, 10, 9])
  assert.deepEqual(paginaDe({ ...p, filtros: { n: 'ALGODON' } }, filas, d).filas.map((f) => f.v), [9])
  assert.deepEqual(filas.map((f) => f.v), [10, 9, 100], 'no cambia la lista recibida')
})
