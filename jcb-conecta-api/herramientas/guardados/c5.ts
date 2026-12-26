import { dato, enviar, hacer, jpg, pdf, sql, type Campos } from './nucleo.ts'

const varios = (quien: string, metodo: string, ruta: string, cuerpos: (object | undefined)[]) => cuerpos.reduce((p: Promise<unknown>, c) => p.then(() => hacer(quien, metodo, ruta, c)), Promise.resolve())
const post = (quien: string, ruta: string, ...cuerpos: (object | undefined)[]) => varios(quien, 'POST', ruta, cuerpos.length ? cuerpos : [undefined])
const formas = (quien: string, ruta: string, ...cuerpos: Campos[]) => cuerpos.reduce((p: Promise<unknown>, c) => p.then(() => enviar(quien, ruta, c)), Promise.resolve())
const ver = (quien: string, ...rutas: string[]) => rutas.reduce((p: Promise<unknown>, r) => p.then(() => hacer(quien, 'GET', r)), Promise.resolve())
const enDias = (n: number) => new Date(Date.now() - 5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10)
const HOY = enDias(0)
await sql(`UPDATE planes SET limite_cotizaciones_mes = NULL; UPDATE cotizaciones SET vence_el = '${enDias(5)}' WHERE id = 5`)

// --- Tres órdenes despachadas: «a» con variantes, «b» y «d» sin ellas ---
const R = { escalas: [{ desde: 1, precio: 5.95 }], plazo_dias: 30, validez_dias: 10, condicion_pago: '100 % anticipo', precio_incluye_impuesto: false }
await post('comprador', 'cotizaciones', { producto_id: 1, variantes: [{ color: 'Rojo', talla: 'M', cantidad: 100 }, { color: 'Azul', talla: 'L', cantidad: 50 }] }, { producto_id: 1, cantidad: 130 }, { producto_id: 1, cantidad: 140 })
const q = await dato('SELECT max(id) - 2 FROM cotizaciones')
for (const x of [q, q + 1, q + 2]) { await post('fabricante', `cotizaciones/${x}/responder`, R); await post('comprador', `cotizaciones/${x}/aceptar`, { modalidad: x === q + 1 ? 'B' : 'A' }) }
const a = await dato('SELECT max(id) - 2 FROM ordenes')
const b = a + 1
const d = a + 2
await sql(`UPDATE ordenes SET hito_actual = 4 WHERE id >= ${a}; UPDATE orden_hitos SET fecha_real = now() WHERE orden_id >= ${a} AND numero <= 4`)

// --- Recepción ---
await ver('admin', 'recepcion', 'almacen', 'envios', 'exportacion', 'tramos-exportacion', 'puntos-control'); await ver('finanzas', 'recepcion', 'almacen'); await ver('comprador', 'seguimiento-exportacion', 'almacen')
const puntos = (await Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => dato(`SELECT COALESCE((SELECT id FROM puntos_control WHERE activo ORDER BY orden, id LIMIT 1 OFFSET ${i - 1}), 0)`)))).filter(Boolean).map((id) => ({ punto_control_id: id, conforme: true }))
const U = await dato('SELECT id FROM ubicaciones WHERE activa AND NOT es_despacho ORDER BY orden LIMIT 1')
const zona = await dato('SELECT id FROM ubicaciones WHERE es_despacho')
const V = [{ color: 'Rojo', talla: 'M', cantidad: 95 }, { color: 'Azul', talla: 'L', cantidad: 50 }]
const B = { fecha: HOY, bultos: 4, peso_kg: 12.5, ubicacion_id: U, puntos }
await post('admin', `recepcion/${a}`, {}, { ...B, unidades: 150 }, { ...B, fecha: enDias(1), variantes: [{ cantidad: -1 }] }, { ...B, variantes: [{ color: 'Verde', talla: 'M', cantidad: 1 }] }, { ...B, variantes: [{ ...V[0], cantidad: 101 }] }, { ...B, variantes: [{ ...V[0], cantidad: 0 }] }, { ...B, variantes: V, puntos: [] },
  { ...B, variantes: V, puntos: puntos.map((p, i) => ({ ...p, conforme: i > 0 })) }, { ...B, variantes: V, ubicacion_id: zona }, { ...B, variantes: V, responsable_id: 3 }, { ...B, variantes: V, observaciones: 'Caja rota', puntos: puntos.map((p, i) => ({ ...p, conforme: i > 0, nota: i ? null : 'Costura abierta' })) }, { ...B, variantes: V })
await post('admin', `recepcion/${b}`, { ...B, unidades: 131 }, { ...B, unidades: 130, responsable_id: 1 }); await post('admin', `recepcion/${d}`, { ...B, unidades: 100 }); await post('comprador', `recepcion/${b}`, B)
await ver('admin', 'recepcion', `ordenes/${a}`, 'casos', `pagos-fabricante/${a}`)

// --- Almacén ---
await ver('admin', 'almacen')
await post('admin', 'almacen/ingresos', {}, { orden_id: d, ubicacion_id: U, cantidad: 41 }, { orden_id: d, ubicacion_id: 999, cantidad: 4 }, { orden_id: d, ubicacion_id: U, cantidad: 40, detalle: 'Segunda entrega' }, { orden_id: a, ubicacion_id: U, cantidad: 5 }, { orden_id: a, ubicacion_id: U, lineas: [{ ...V[1], cantidad: 5 }] }, { orden_id: a, ubicacion_id: U, lineas: [{ ...V[0], cantidad: 5 }] }, { orden_id: 99999, ubicacion_id: U, cantidad: 1 })
await post('admin', `almacen/${a}/salida`, {}, { lineas: [{ ...V[0], cantidad: 10 }] }); await post('admin', `almacen/${a}/salida`, { cantidad: 0 }, { lineas: 'x' })
await post('admin', 'almacen/ajustes', {}, { orden_id: a, cantidad: 0, motivo: 'abc' }, { orden_id: a, color: 'Rojo', talla: 'M', cantidad: -101, motivo: 'Faltaron prendas' }, { orden_id: a, color: 'Rojo', talla: 'M', cantidad: -3, motivo: 'Faltaron prendas' }, { orden_id: b, cantidad: 7, motivo: 'Sobraron prendas' }, { orden_id: 4, cantidad: -1, motivo: 'Prenda dañada' })
const m = await dato('SELECT max(id) - 2 FROM almacen_movimientos')
await post('admin', `almacen/movimientos/${m}/aprobar`); await sql(`UPDATE almacen_movimientos SET registrado_por = 2 WHERE id >= ${m}`); await post('admin', `almacen/movimientos/${m}/aprobar`, undefined, undefined); await post('admin', `almacen/movimientos/${m + 1}/rechazar`, {}, { motivo: 'No hay sustento' }, { motivo: 'x' }); await post('finanzas', `almacen/movimientos/${m + 2}/aprobar`)
await post('admin', `almacen/movimientos/${m}/revertir`, { motivo: 'x' }, { motivo: 'Se contó mal' }, { motivo: 'Se contó mal' }); await post('admin', `almacen/movimientos/${m + 1}/revertir`, { motivo: 'Se contó mal' }); await post('admin', `almacen/movimientos/${m + 3}/revertir`, { motivo: 'Se contó mal' }); await post('admin', 'almacen/movimientos/99999/aprobar')
await sql(`UPDATE ordenes_compra_nacionales SET propiedad_at = now(); UPDATE almacen_movimientos SET registrado_por = 2 WHERE id = ${m + 3}`); await ver('admin', 'almacen'); await post('admin', `almacen/movimientos/${m + 3}/aprobar`)

// --- Embalaje y envío (la orden «d» viaja sola) ---
const E = { bultos: '3', peso_kg: '9.5', consignatario: 'Ana', destino: 'Caracas', via: 'Aérea', transportista: 'Avianca Cargo', guia: 'AWB-1' }
await formas('admin', `envios/${d}`, { bultos: '0', via: 'x' }, { bultos: '3', foto: pdf() }, { bultos: '3', foto: jpg('caja.jpg'), dimensiones: '40x40' }, { fecha_salida: HOY }, { ...E, fecha_salida: enDias(2) }, { ...E, fecha_salida: HOY, fecha_entrega: enDias(-1) }, { ...E, fecha_entrega: HOY }, { ...E, fecha_salida: HOY })
await formas('admin', 'envios/1', E); await formas('admin', 'envios/3', E); await ver('admin', `envios/${d}/foto`, `envios/${b}/foto`, 'envios'); await formas('admin', `envios/${d}`, { ...E, fecha_salida: HOY, fecha_entrega: HOY })
await sql(`UPDATE ordenes SET saldo_monto = total_comprador, saldo_pagado_at = now(), saldo_registrado_at = now(), saldo_referencia = 'S' || id WHERE id IN (${a}, ${d})`)
await formas('admin', `envios/${d}`, { ...E, fecha_salida: HOY, fecha_entrega: HOY }); await post('admin', `almacen/${d}/salida`, { cantidad: 500 }, { cantidad: 140, detalle: 'Todo' }); await formas('admin', `envios/${d}`, { ...E, fecha_salida: HOY, fecha_entrega: HOY }, E); await ver('comprador', `ordenes/${d}`, 'seguimiento-exportacion')
await post('admin', 'almacen/ingresos', { orden_id: d, ubicacion_id: U, cantidad: 1 })

// --- Consolidados ---

await sql(`UPDATE compradores SET ciudad = 'Caracas' WHERE id = 1`)
const K = { via: 'Aérea', destino: ' CARACAS ', ordenes: [a, b] }
await post('admin', 'exportacion', {}, { ...K, ordenes: [] }, { ...K, ordenes: [99999] }, { ...K, destino: 'Lima' }, { ...K, ordenes: [d] }, { ...K, peso_kg: 0, bultos: 'x' }, K, K)
const k = await dato('SELECT max(id) FROM consolidados')
await varios('admin', 'PATCH', `exportacion/${k}`, [{}, { ordenes: [a] }, { ordenes: [] }, { ordenes: [a, b], bultos: 7, observaciones: 'Frágil' }, { ordenes: [99999] }]); await hacer('admin', 'PATCH', 'exportacion/99999', {})
await formas('admin', `envios/${a}`, { ...E, fecha_salida: HOY })
await post('admin', `exportacion/${k}/tramo`, {}, { tramo: 99, fecha: HOY }, { tramo: 1, fecha: enDias(-9) }, { tramo: 1, fecha: enDias(1) }, { tramo: 1, fecha: HOY }); await varios('admin', 'PATCH', `exportacion/${k}`, [{ bultos: 7, peso_kg: 20.5, volumen_m3: '1.25', transportista: 'DHL', guia: 'G-9' }])
await post('admin', `exportacion/${k}/tramo`, { tramo: 1, fecha: HOY }); await sql(`UPDATE ordenes SET saldo_monto = total_comprador, saldo_pagado_at = now(), saldo_registrado_at = now(), saldo_referencia = 'S' || id WHERE id = ${b}`); await post('admin', `exportacion/${k}/tramo`, { tramo: 2, fecha: HOY, nota: 'Salió' }, { tramo: 1, fecha: HOY })
await formas('admin', `exportacion/${k}/documentos/guia_nacional`, {}, { archivo: jpg('guía.jpg'), numero: 'G1', fecha: HOY }, { archivo: pdf('guía 2.pdf') }); await formas('admin', `exportacion/${k}/documentos/packing_list`, { archivo: pdf() }); await formas('admin', `exportacion/${k}/documentos/otro`, { archivo: pdf() })
await ver('admin', 'exportacion', `exportacion/${k}/documentos/guia_nacional`, `exportacion/${k}/documentos/certificado_origen`, 'exportacion/99999/documentos/guia_nacional', 'almacen', 'envios'); await ver('comprador', 'seguimiento-exportacion'); await varios('admin', 'PATCH', `exportacion/${k}`, [{ ordenes: [a] }]); await hacer('admin', 'DELETE', `exportacion/${k}`)
const ultimo = await dato(`SELECT json_array_length(tramos) - 1 FROM consolidados WHERE id = ${k}`)
await post('admin', `exportacion/${k}/tramo`, { tramo: ultimo, fecha: HOY }); await ver('comprador', 'seguimiento-exportacion', `ordenes/${a}`); await ver('admin', 'exportacion', 'recepcion')
await sql('UPDATE ordenes SET hito_actual = 5 WHERE id = 2; UPDATE envios SET fecha_salida = NULL, fecha_entrega = NULL WHERE orden_id = 2; DELETE FROM consolidado_orden WHERE orden_id = 2'); await post('admin', 'exportacion', { ...K, via: 'Marítima', ordenes: [2] }, { ...K, ordenes: [2] }); await hacer('admin', 'DELETE', `exportacion/${k + 1}`)

// --- Tramos y puntos de control ---
const t = await dato("SELECT id FROM tramos_exportacion WHERE via = 'Terrestre' ORDER BY orden LIMIT 1")
await post('admin', 'tramos-exportacion', {}, { via: 'Terrestre', nombre: 'Entregado al comprador' }, { via: 'Terrestre', nombre: 'Frontera sur' }, { via: 'Terrestre', nombre: 'Frontera sur' }, { via: 'Aérea', nombre: 'Frontera sur' })
await varios('admin', 'PATCH', `tramos-exportacion/${t}`, [{ mover: 'arriba' }, { mover: 'abajo' }, { nombre: '' }, { nombre: 'Frontera sur' }, { nombre: 'Salida de Lima' }, { activo: false }, { mover: 'x' }]); await sql(`UPDATE tramos_exportacion SET activo = (id = ${t}) WHERE via = 'Terrestre'`); await varios('admin', 'PATCH', `tramos-exportacion/${t}`, [{ activo: false }]); await varios('admin', 'PATCH', 'tramos-exportacion/99999', [{}])
const p = puntos[0]!.punto_control_id
await post('admin', 'puntos-control', {}, { nombre: 'Etiquetas', descripcion: 'Con talla' }, { nombre: 'Etiquetas' }); await varios('admin', 'PATCH', `puntos-control/${p}`, [{ mover: 'abajo' }, { activo: false }, { activo: true }, { nombre: 'Etiquetas' }, { nombre: 'Costuras', descripcion: null }]); await ver('admin', 'puntos-control', 'tramos-exportacion'); await ver('finanzas', 'puntos-control')
