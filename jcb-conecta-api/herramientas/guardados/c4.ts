import { archivo, dato, enviar, hacer, jpg, pdf, sql, type Campos } from './nucleo.ts'

const varios = (quien: string, metodo: string, ruta: string, cuerpos: (object | undefined)[]) => cuerpos.reduce((p: Promise<unknown>, c) => p.then(() => hacer(quien, metodo, ruta, c)), Promise.resolve())
const post = (quien: string, ruta: string, ...cuerpos: (object | undefined)[]) => varios(quien, 'POST', ruta, cuerpos.length ? cuerpos : [undefined])
const formas = (quien: string, ruta: string, ...cuerpos: Campos[]) => cuerpos.reduce((p: Promise<unknown>, c) => p.then(() => enviar(quien, ruta, c)), Promise.resolve())
const ver = (quien: string, ...rutas: string[]) => rutas.reduce((p: Promise<unknown>, r) => p.then(() => hacer(quien, 'GET', r)), Promise.resolve())
const enDias = (n: number) => new Date(Date.now() - 5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10)
const HOY = enDias(0)
await sql(`UPDATE planes SET limite_cotizaciones_mes = NULL; UPDATE cotizaciones SET vence_el = '${enDias(5)}' WHERE id = 5`)

// --- Dos órdenes sin iniciar: una en modalidad B y otra en A ---
const R = { escalas: [{ desde: 1, precio: 5.95 }], plazo_dias: 30, validez_dias: 10, condicion_pago: '50 % anticipo · 50 % contra despacho', precio_incluye_impuesto: false }
await post('comprador', 'cotizaciones', { producto_id: 1, cantidad: 233 })
const q = await dato('SELECT max(id) FROM cotizaciones')
await post('fabricante', `cotizaciones/${q}/responder`, R); await post('comprador', `cotizaciones/${q}/aceptar`, { modalidad: 'A' }); await post('comprador', 'cotizaciones/5/aceptar', { modalidad: 'B' })
const a = await dato('SELECT max(id) - 1 FROM ordenes')
const b = a + 1

// --- Anticipos ---
const P = { monto: '900.5', referencia: 'OP-9001', fecha_pago: HOY, comprobante: pdf('voucher ñ.pdf') }
await ver('comprador', 'anticipos', 'estado-cuenta')
await formas('comprador', 'anticipos', {}, { ...P, monto: '0', fecha_pago: enDias(1) }, { ...P, comprobante: archivo(Buffer.from('<?php'), 'x.pdf') }, { ...P, orden_id: '99999' }, { ...P, orden_id: '1' }, { ...P, orden_id: String(a) }, { ...P, orden_id: String(a), referencia: 'otra' }, { ...P, referencia: 'op 9001' },
  { ...P, referencia: '***' }, { ...P, referencia: 'OP2', monto: '5000.00', comprobante: jpg() }, { ...P, referencia: 'OP3', monto: '1' }, { ...P, referencia: 'OP4', monto: '70' })
await formas('fabricante', 'anticipos', P)
const n = await dato('SELECT max(id) - 3 FROM anticipos')
for (const quien of ['admin', 'finanzas', 'comprador']) await ver(quien, 'anticipos')
await ver('admin', `anticipos/${n}/ordenes`, 'anticipos/99999/ordenes', `anticipos/${n}/comprobante`); await ver('comprador', `anticipos/${n}/comprobante`); await ver('fabricante', `anticipos/${n}/comprobante`)
await post('finanzas', `anticipos/${n}/accion`, {}, { accion: 'x' }, { accion: 'confirmar' }, { accion: 'vincular' }, { accion: 'observar' }, { accion: 'verificar' }, { accion: 'verificar' }, { accion: 'confirmar' })
await post('admin', `anticipos/${n}/accion`, { accion: 'vincular', orden_id: a }, { accion: 'confirmar' }, { accion: 'vincular', orden_id: 1 }, { accion: 'vincular', orden_id: a })
await post('admin', `anticipos/${n + 1}/accion`, { accion: 'verificar' }, { accion: 'confirmar' }, { accion: 'vincular', orden_id: b }); await post('finanzas', `anticipos/${n + 2}/accion`, { accion: 'verificar' })
await post('admin', `anticipos/${n + 2}/accion`, { accion: 'confirmar' }, { accion: 'reembolsar' }, { accion: 'cerrar_reembolsado' }); await post('admin', `anticipos/${n + 3}/accion`, { accion: 'observar', motivo: 'El monto no coincide' }, { accion: 'verificar' }); await post('admin', 'anticipos/1/accion', { accion: 'cerrar_aplicado' }); await post('comprador', `anticipos/${n}/accion`, { accion: 'verificar' })
for (const quien of ['admin', 'finanzas', 'comprador']) await ver(quien, 'anticipos')
await ver('comprador', 'estado-cuenta'); await ver('fabricante', 'estado-cuenta')

// --- Pagos al fabricante ---
const S = { concepto: 'Adelanto al taller', monto: 100, nota: 'Tela' }
const pagos = 'pagos-fabricante'
await ver('admin', pagos, `${pagos}/${a}`, `${pagos}/1`, `${pagos}/3`, `${pagos}/99999`); await ver('finanzas', pagos, `${pagos}/${b}`); await ver('fabricante', 'mis-pagos', pagos)
await post('finanzas', `${pagos}/${a}/solicitudes`, {}, S); await sql(`INSERT INTO orden_terminos (orden_id, parte, user_id, aceptado_at, created_at, updated_at) SELECT o.id, p, 1, now(), now(), now() FROM ordenes o, unnest(array['comprador', 'fabricante']) p WHERE o.id IN (${a}, ${b})`)
await post('finanzas', `${pagos}/${a}/solicitudes`, {}, { ...S, monto: -1, concepto: 'x' }, { ...S, monto: 1000000 }, { ...S, monto: 899 }, S, { ...S, monto: 300.35, nota: null }, { ...S, monto: 250, concepto: 'Saldo' }, { ...S, monto: 500 })
const s = await dato('SELECT max(id) - 2 FROM solicitudes_pago_fabricante')
await post('finanzas', `${pagos}/solicitudes/${s}/aprobar`); await post('admin', `${pagos}/solicitudes/${s}/aprobar`, undefined, undefined); await post('admin', `${pagos}/solicitudes/99999/aprobar`)
await post('admin', `${pagos}/solicitudes/${s + 1}/rechazar`, {}, { motivo: 'No corresponde' }, { motivo: 'Otra vez' })
for (const quien of ['admin', 'finanzas']) await ver(quien, pagos, `${pagos}/${a}`)
await formas('finanzas', `${pagos}/solicitudes/${s}/pago`, {}, { fecha: enDias(2), referencia: 'T' }, { fecha: HOY, referencia: 'T-1', comprobante: archivo(Buffer.from('x'), 'a.txt') }, { fecha: HOY, referencia: 'T-1', comprobante: jpg('pago.jpg') }, { fecha: HOY, referencia: 'T-2' }); await formas('finanzas', `${pagos}/solicitudes/${s + 2}/pago`, { fecha: HOY, referencia: 'T-1' })
const J = { monto: '-50.25', motivo: 'Calidad', detalle: 'Costuras sueltas' }
await post('finanzas', `${pagos}/${a}/ajustes`, {}, { ...J, monto: 0 }, { ...J, motivo: 'x' }, { ...J, caso_id: 1 }, J, { ...J, monto: 20, motivo: 'Otro' }, { ...J, monto: -5000 }); await post('admin', `${pagos}/1/ajustes`, { ...J, caso_id: await dato('SELECT min(id) FROM casos WHERE orden_id = 1') })
const j = await dato(`SELECT min(id) FROM ajustes_fabricante WHERE orden_id = ${a}`)
await post('finanzas', `${pagos}/ajustes/${j}/aprobar`); await post('admin', `${pagos}/ajustes/${j}/aprobar`, undefined, undefined); await post('admin', `${pagos}/ajustes/${j + 1}/rechazar`, {}, { motivo: 'No' }); await post('admin', `${pagos}/ajustes/${j + 2}/aprobar`); await post('admin', `${pagos}/ajustes/${j + 3}/aprobar`)
const g = await dato('SELECT max(id) FROM pagos_fabricante')
for (const quien of ['admin', 'finanzas', 'fabricante', 'comprador']) await ver(quien, `${pagos}/comprobantes/${g}`)
await ver('admin', `${pagos}/comprobantes/99999`, `${pagos}/${a}`, `${pagos}/1`, pagos); await ver('fabricante', 'mis-pagos')

// --- Compras y trading ---
const F = { numero: 'E001-15', archivo: pdf('factura.pdf') }
await ver('admin', 'trading'); await post('admin', `trading/${a}/emitir`); await formas('admin', `trading/${b}/factura-fabricante`, F); await post('admin', `trading/${b}/emitir`, undefined, undefined); await post('admin', `trading/${b}/propiedad`)
await formas('admin', `trading/${b}/factura-fabricante`, {}, { ...F, archivo: jpg() }, F); await post('admin', `trading/${b}/propiedad`); await formas('admin', `trading/${b}/factura-exportacion`, F)
await sql(`INSERT INTO pagos_fabricante (orden_id, monto, concepto, referencia, fecha, created_at, updated_at) SELECT id, valor_mercaderia, 'Total', 'T9', '${HOY}', now(), now() FROM ordenes WHERE id = ${b}`)
await post('admin', `trading/${b}/propiedad`, undefined, undefined); await post('admin', `trading/${b}/inventario`); await formas('admin', `trading/${b}/factura-fabricante`, F); await sql(`UPDATE ordenes SET hito_actual = 5 WHERE id = ${b}`); await post('admin', `trading/${b}/inventario`, undefined, undefined)
await formas('admin', `trading/${b}/factura-exportacion`, { ...F, archivo: jpg() }, { ...F, numero: 'F9-1' }, F)
await ver('admin', 'trading', `trading/${b}/documentos/fabricante`, `trading/${b}/documentos/exportacion`, `trading/${a}/documentos/fabricante`, `trading/${b}/documentos/otro`, 'trading/3/documentos/fabricante'); await ver('finanzas', 'trading'); await ver('fabricante', 'trading')

// --- Planes, cupones y tipo de cambio ---
await ver('admin', 'membresias/planes', 'membresias/cobros', 'membresias/cupones', 'membresias/tipos-cambio', 'membresias/empresas')
const PC = { precio_mensual: 59.9, precio_incluye_impuesto: true, descripcion: 'Plan', limite_cotizaciones_mes: null, recomendaciones: 'Alta' }
await varios('admin', 'PUT', 'membresias/planes/2', [{}, PC, { ...PC, limite_productos: 5 }, { ...PC, precio_mensual: -1, limite_cotizaciones_mes: 0 }]); await varios('admin', 'PUT', 'membresias/planes/5', [{ ...PC }, { precio_mensual: 45, precio_incluye_impuesto: 0, video_max_segundos: 60, nivel_recomendacion: 2, limite_productos: 30, capacidad_mensual: 9000 }, { precio_mensual: 45, precio_incluye_impuesto: 0, video_max_segundos: 60, nivel_recomendacion: 4 }])
await varios('admin', 'PUT', 'membresias/planes/99', [{}])
const C = { codigo: ' promo-20 ', descripcion: 'Lanzamiento', porcentaje: 20, desde: HOY, hasta: enDias(30), usos_maximos: 1, aplica_a: 'ambos', todos_los_cobros: false, activo: true }
await post('admin', 'membresias/cupones', {}, C, C, { ...C, codigo: 'con espacio' }, { ...C, codigo: 'X1', hasta: enDias(-1) }, { ...C, codigo: 'FIJO', porcentaje: '12.55', desde: null, hasta: null, usos_maximos: null, todos_los_cobros: 1 }, { ...C, codigo: 'VIEJO', desde: '2026-01-01', hasta: '2026-02-01' }, { ...C, codigo: 'SOLOFAB', aplica_a: 'fabricante' }, { ...C, codigo: 'APAGADO', activo: false })
const k = await dato("SELECT id FROM cupones WHERE codigo = 'PROMO-20'")
await varios('admin', 'PUT', `membresias/cupones/${k}`, [{}, { ...C, descripcion: 'Otra', usos_maximos: 5 }]); await varios('admin', 'PUT', 'membresias/cupones/99999', [C])
await post('admin', 'membresias/tipos-cambio', {}, { fecha: HOY, valor: 0.1 }, { fecha: enDias(1), valor: 3.7 }, { fecha: HOY, valor: 3.71 }, { fecha: HOY, valor: '3.7255' }, { fecha: '2026-12-01', valor: 3.7 }); await ver('admin', 'membresias/tipos-cambio', 'membresias/cupones'); await post('comprador', 'membresias/tipos-cambio', { fecha: HOY, valor: 3 })

// --- Mi membresía y cobros ---
const M = { plan_id: 2, meses: 3, moneda: 'PEN', cupon: 'promo-20' }
await ver('comprador', 'mi-membresia'); await ver('fabricante', 'mi-membresia'); await ver('admin', 'mi-membresia')
await post('comprador', 'mi-membresia/calcular', {}, M, { ...M, moneda: 'USD', meses: 12, cupon: null }, { ...M, meses: 2 }, { ...M, plan_id: 1 }, { ...M, plan_id: 5 }, { ...M, cupon: 'NADA' }, { ...M, cupon: 'VIEJO' }, { ...M, cupon: 'SOLOFAB' }, { ...M, cupon: 'APAGADO' }, { ...M, cupon: 'fijo' }, { ...M, plan_id: 3, cupon: 'FIJO' })
const V = { plan_id: '2', meses: '3', moneda: 'PEN', cupon: 'promo-20', referencia: 'TR-1', fecha_pago: HOY, comprobante: jpg('voucher.jpg') }
await formas('comprador', 'mi-membresia/pagos', {}, V, V); await formas('fabricante', 'mi-membresia/pagos', { ...V, plan_id: '5', meses: '1', moneda: 'USD', fecha_pago: '' })
const x = await dato('SELECT max(id) - 1 FROM cobros')
await varios('admin', 'PUT', `membresias/cupones/${k}`, [{ ...C, porcentaje: 30 }, { ...C, porcentaje: 20, activo: false }, { ...C, usos_maximos: 1 }]); await hacer('admin', 'DELETE', `membresias/cupones/${k}`); await hacer('admin', 'DELETE', `membresias/cupones/${k + 1}`); await hacer('admin', 'DELETE', `membresias/cupones/${k + 1}`)
await ver('admin', 'membresias/cobros', `cobros/${x}/comprobante`, 'cobros/99999/comprobante'); await ver('comprador', `cobros/${x}/comprobante`, `cobros/${x + 1}/comprobante`, 'mi-membresia')
await post('fabricante', `mi-membresia/pagos/${x}/anular`); await post('comprador', `mi-membresia/pagos/${x}/anular`, undefined, undefined); await formas('comprador', 'mi-membresia/pagos', { ...V, referencia: 'TR-2' })
await post('finanzas', `membresias/cobros/${x + 2}/aprobar`); await post('admin', `membresias/cobros/${x + 2}/aprobar`, undefined, undefined); await post('admin', `membresias/cobros/${x + 1}/rechazar`, {}, { nota: 'No llegó el dinero' }, { nota: 'x' })
await post('comprador', 'mi-membresia/calcular', { ...M, cupon: null }, M, { ...M, plan_id: 3, cupon: null })
await sql(`UPDATE compradores SET plan_base_id = 2, plan_id = 3, premio_hasta = '${enDias(20)}' WHERE id = 1`); await formas('comprador', 'mi-membresia/pagos', { ...V, cupon: '', meses: '1' }); await post('admin', `membresias/cobros/${x + 3}/aprobar`); await ver('comprador', 'mi-membresia')
await formas('comprador', 'mi-membresia/pagos', { ...V, plan_id: '3', cupon: '', meses: '6' }); await post('admin', `membresias/cobros/${x + 4}/aprobar`); await ver('comprador', 'mi-membresia'); await ver('admin', 'membresias/cobros', 'membresias/empresas')

// --- Enlace de pago ---
await post('admin', 'membresias/enlaces', {}, { tipo: 'comprador', empresa_id: 99999, plan_id: 2, meses: 1 }, { tipo: 'comprador', empresa_id: 1, plan_id: 1, meses: 1 }, { tipo: 'comprador', empresa_id: 1, plan_id: 5, meses: 1 }, { tipo: 'fabricante', empresa_id: 1, plan_id: 6, meses: 6 }); await post('fabricante', 'mi-membresia/enlace', { plan_id: 5, meses: 4 }, { plan_id: 5, meses: 3 })
const LETRA = 'a'.repeat(47)
await sql(`UPDATE enlaces_pago SET token_hash = encode(sha256(('${LETRA}' || id)::bytea), 'hex')`)
const [l1, l2] = [await dato('SELECT min(id) FROM enlaces_pago'), await dato('SELECT max(id) FROM enlaces_pago')]
await ver('nadie', `pagar/${LETRA}${l1}`, `pagar/${LETRA}${l2}`, `pagar/${LETRA}x`, 'pagar/corto')
await formas('nadie', `pagar/${LETRA}${l2}`, {}, { moneda: 'USD', referencia: 'Contador', comprobante: pdf() }, { moneda: 'USD', referencia: 'Contador', comprobante: pdf() }); await ver('nadie', `pagar/${LETRA}${l2}`); await post('fabricante', 'mi-membresia/enlace', { plan_id: 5, meses: 3 })

// --- Publicidad ---
await ver('fabricante', 'mi-publicidad'); await ver('comprador', 'mi-publicidad'); await ver('admin', 'publicidad')
await post('fabricante', 'mi-publicidad/calcular', {}, { espacio_id: 1, dias: 7, moneda: 'PEN' }, { espacio_id: 9, dias: 8, moneda: 'EUR' }, { espacio_id: 2, dias: 30, moneda: 'USD' })
await varios('admin', 'PUT', 'publicidad/espacios/3', [{}, { nombre: 'Búsqueda', descripcion: null, cupos: 1, precio_dia: '5.25', activo: true }, { nombre: 'x', cupos: 0, precio_dia: -1, activo: 2 }]); await varios('admin', 'PUT', 'publicidad/espacios/99', [{}])
const E = { espacio_id: '3', desde: enDias(20), dias: '7', moneda: 'PEN', referencia: 'PUB1', comprobante: pdf() }
const cat = String(await dato('SELECT categoria_id FROM productos WHERE id = 1'))
await formas('fabricante', 'mi-publicidad', {}, { ...E, desde: enDias(-1) }, { ...E, desde: enDias(61) }, { ...E, espacio_id: '2' }, { ...E, espacio_id: '2', categoria_id: '99999' }, { ...E, espacio_id: '2', categoria_id: cat === '1' ? '2' : '1' }, E, E, { ...E, desde: enDias(27) }, { ...E, espacio_id: '2', categoria_id: cat, desde: HOY }, { ...E, espacio_id: '1', desde: enDias(40), moneda: 'USD' })
const p = await dato('SELECT max(id) - 3 FROM contrataciones_publicidad')
await post('comprador', `mi-publicidad/${p}/cancelar`); await post('fabricante', `mi-publicidad/${p + 3}/cancelar`, undefined, undefined); await post('finanzas', `publicidad/${p}/aprobar`); await post('admin', `publicidad/${p}/aprobar`, undefined, undefined); await sql(`UPDATE contrataciones_publicidad SET desde = '${enDias(-2)}', hasta = '${enDias(4)}' WHERE id = ${p + 2}`)
await post('admin', `publicidad/${p + 2}/aprobar`); await post('admin', `publicidad/${p + 1}/rechazar`, {}, { nota: 'Sin fotos' }); await varios('admin', 'PATCH', `publicidad/${p}/orden`, [{ orden: 0 }, { orden: 2 }, { orden: null }, {}]); await formas('fabricante', 'mi-publicidad', { ...E, desde: enDias(22) }); await post('admin', `membresias/cobros/${await dato('SELECT max(id) FROM cobros')}/aprobar`, undefined)
await ver('admin', 'publicidad'); await ver('fabricante', 'mi-publicidad')
