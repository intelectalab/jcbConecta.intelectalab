import { archivo, dato, enviar, hacer, jpg, pdf, sql, video, type Campos } from './nucleo.ts'

const post = (quien: string, ruta: string, ...cuerpos: (object | undefined)[]) => cuerpos.reduce((p: Promise<unknown>, c) => p.then(() => hacer(quien, 'POST', ruta, c)), Promise.resolve())
const ver = (quien: string, ...rutas: string[]) => rutas.reduce((p: Promise<unknown>, r) => p.then(() => hacer(quien, 'GET', r)), Promise.resolve())
const enDias = (n: number) => new Date(Date.now() - 5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10)
await sql(`UPDATE planes SET limite_cotizaciones_mes = NULL; UPDATE cotizaciones SET vence_el = '${enDias(5)}' WHERE id = 5`)

// --- Cotizaciones ---
const V = [{ color: 'Rojo', talla: 'M', cantidad: 100 }, { color: 'Azul', talla: 'L', cantidad: 50 }, { color: 'Azul', talla: 'S', cantidad: 0 }]
await post('comprador', 'cotizaciones', {}, { producto_id: 99999, cantidad: 5 }, { producto_id: 2, cantidad: 500 }, { producto_id: 1, cantidad: 5 }, { producto_id: 1, cantidad: 10000001 }, { producto_id: 1, cantidad: 0 }, { producto_id: 1, variantes: [] }, { producto_id: 1, variantes: [{ color: 'x' }] },
  { producto_id: 1, cantidad: 200, incoterm: 'FOB' }, { producto_id: 1, cantidad: 200, fecha_requerida: '2020-01-01' }, { producto_id: 1, cantidad: 200, fecha_requerida: 'mañana x' }, { producto_id: 1, cantidad: 200, indicaciones: 'llámame al 987654321' }, { producto_id: 1, cantidad: 200, especificaciones: 'ana@x.com' },
  { producto_id: 1, cantidad: 200, solicita_muestra: true, incoterm: 'FOB Callao', fecha_requerida: enDias(30), indicaciones: 'Bolsa individual', especificaciones: 'Cuello en V' }, { producto_id: 1, variantes: V, cantidad: 3 }, { producto_id: 1, cantidad: 150 }, { producto_id: 1, cantidad: 130 })
await post('fabricante', 'cotizaciones', { producto_id: 1, cantidad: 200 })
const n = await dato('SELECT max(id) - 3 FROM cotizaciones')
await ver('fabricante', `cotizaciones/${n}`, `cotizaciones/${n + 1}`, 'cotizaciones?estado=Solicitada', 'cotizaciones?estado=x')
const R = { escalas: [{ desde: 1, precio: 5.9 }, { desde: 180, precio: '5.31' }], plazo_dias: 30, validez_dias: 10, condicion_pago: '70 % anticipo · 30 % contra despacho', precio_incluye_impuesto: true }
await post('fabricante', `cotizaciones/${n}/responder`, {}, { ...R, escalas: [] }, { ...R, escalas: [{ desde: 1, precio: 0 }] }, { ...R, escalas: [{ desde: 5, precio: 2 }, { desde: 5, precio: 1 }] }, { ...R, escalas: [{ desde: 500, precio: 2 }] }, { ...R, plazo_dias: 400, validez_dias: 0, condicion_pago: 'x' },
  { ...R, escalas: Array.from({ length: 6 }, (_, i) => ({ desde: i + 1, precio: 1 })) }, R, R)
await post('fabricante', `cotizaciones/${n + 1}/responder`, { ...R, precio_incluye_impuesto: false, escalas: [{ desde: 150, precio: 4.44 }, { desde: 1, precio: 6 }] })
await post('fabricante', `cotizaciones/${n + 2}/responder`, { ...R, condicion_pago: '100 % anticipo' })
await post('comprador', `cotizaciones/${n}/responder`, R)
await ver('comprador', `cotizaciones/${n}`, `cotizaciones/${n + 1}`); await ver('fabricante', `cotizaciones/${n}`)
await post('comprador', `cotizaciones/${n}/contraoferta`, {}, { precio: 0 }, { precio: 4, comentario: 'mi correo es ana@x.com' }, { precio: '4.05', comentario: 'Por volumen' }, { precio: 4 })
await post('comprador', `cotizaciones/${n}/aceptar`, { modalidad: 'A' })
await ver('fabricante', `cotizaciones/${n}`)
await post('fabricante', `cotizaciones/${n}/contraoferta/resolver`, {}, { aceptar: true }, { aceptar: true })
await post('comprador', `cotizaciones/${n + 1}/contraoferta`, { precio: 4.1 }); await post('fabricante', `cotizaciones/${n + 1}/contraoferta/resolver`, { aceptar: false })
await ver('comprador', `cotizaciones/${n}`)
await post('comprador', `cotizaciones/${n}/aceptar`, {}, { modalidad: 'C' }, { modalidad: 'A' }, { modalidad: 'A' })
await post('comprador', `cotizaciones/${n + 1}/aceptar`, { modalidad: 'B' }); await post('comprador', `cotizaciones/${n + 2}/rechazar`, undefined, undefined); await post('comprador', 'cotizaciones/5/aceptar', { modalidad: 'B' })
await post('comprador', `cotizaciones/${n + 3}/anular`, { motivo: 'Prueba' }); await post('admin', `cotizaciones/${n + 3}/anular`, {}, { motivo: 'x' }, { motivo: 'Producto descontinuado' }, { motivo: 'Producto descontinuado' }); await post('admin', `cotizaciones/${n}/anular`, { motivo: 'Producto descontinuado' })
for (const q of ['comprador', 'fabricante', 'admin']) await ver(q, 'cotizaciones', `cotizaciones/${n + 1}`, `cotizaciones/${n + 3}`)

// --- Carrito ---
await sql("UPDATE productos SET estado = 'Publicado' WHERE id IN (2, 3)")
await post('comprador', 'carrito', {}, { producto_id: 1 }, { producto_id: 1, cantidad: 5 }, { producto_id: 4, cantidad: 100 }, { producto_id: 1, cantidad: 400, indicaciones: 'Uno', solicita_muestra: 1 }, { producto_id: 1, variantes: V }, { producto_id: 2, cantidad: 60 }, { producto_id: 3, cantidad: 600 })
await post('admin', 'carrito', { producto_id: 1, cantidad: 400 })
const k = await dato('SELECT max(id) FROM carrito_items')
await ver('comprador', 'carrito'); await ver('fabricante', 'carrito')
for (const c of [{}, { cantidad: 1 }, { cantidad: 700 }, { indicaciones: 'Dos' }, { variantes: V }]) await hacer('comprador', 'PATCH', `carrito/${k}`, c)
await hacer('comprador', 'PATCH', 'carrito/99999', {}); await hacer('comprador', 'DELETE', 'carrito/99999')
await sql("UPDATE productos SET estado = 'Pausado' WHERE id = 3"); await ver('comprador', 'carrito')
await post('comprador', 'carrito/enviar', { items: [] }, { incoterm: 'x' }, { items: [99999] }, {}); await hacer('comprador', 'DELETE', `carrito/${k}`)
await sql('UPDATE planes SET limite_cotizaciones_mes = 1'); await post('comprador', 'carrito/enviar', {}); await ver('comprador', 'carrito', 'cotizaciones/uso'); await sql('UPDATE planes SET limite_cotizaciones_mes = NULL')
await post('comprador', 'carrito/enviar', { incoterm: 'CIF La Guaira', especificaciones: 'Todo junto', fecha_requerida: enDias(10) }, {})
await ver('comprador', 'mis-proveedores'); await ver('fabricante', 'mis-clientes'); await post('comprador', 'mis-proveedores/recompra/1', undefined); await post('comprador', 'mis-proveedores/recompra/99999', undefined)

// --- Muestras ---
const m = await dato('SELECT max(id) FROM muestras')
await post('fabricante', `muestras/${m}/accion`, {}, { accion: 'recibir' }, { accion: 'enviar' }, { accion: 'enviar', guia: 'www.x.com' }, { accion: 'enviar', guia: 'Olva 123456789' }, { accion: 'enviar', guia: 'Olva 1' })
await post('comprador', `muestras/${m}/accion`, { accion: 'aprobar' }, { accion: 'recibir' }, { accion: 'aprobar' }); await post('comprador', 'muestras/1/accion', { accion: 'rechazar' }); await post('admin', 'muestras/2/accion', { accion: 'recibir' }); await ver('fabricante', 'muestras')

// --- Órdenes ---
const o = await dato('SELECT max(id) - 2 FROM ordenes')
const partes = ['admin', 'comprador', 'fabricante']
for (const q of partes) await ver(q, `ordenes/${o}`, `ordenes/${o + 1}`, 'ordenes')
await post('admin', `ordenes/${o}/hitos`, {}, { numero: 9 }, { numero: 2 }, { numero: 1 }); await post('admin', `ordenes/${o}/terminos`, { acepto: true })
await post('comprador', `ordenes/${o}/terminos`, {}, { acepto: true }, { acepto: true })
await sql(`UPDATE ordenes SET hito_actual = 1 WHERE id IN (${o}, ${o + 1}); UPDATE orden_hitos SET fecha_real = now() WHERE numero = 1 AND orden_id IN (${o}, ${o + 1});
  INSERT INTO anticipos (codigo, comprador_id, orden_id, monto, referencia, referencia_clave, fecha_pago, estado, created_at, updated_at) SELECT 'AN-90' || id, comprador_id, id, 300, 'R' || id, 'R' || id, '2026-12-20', 'Comprometido', now(), now() FROM ordenes WHERE id IN (${o}, ${o + 1})`)
await post('fabricante', `ordenes/${o}/hitos`, { numero: 2 }); await post('fabricante', `ordenes/${o}/terminos`, { acepto: 'on' }); await post('comprador', `ordenes/${o}/hitos`, { numero: 2 })
await post('fabricante', `ordenes/${o}/hitos`, { numero: 2 }, { numero: 3 })
for (const c of [{}, { archivo: 'x' }, { archivo: archivo(Buffer.from('<?php'), 'a.jpg') }, { archivo: jpg('foto ñ.jpg') }, { archivo: pdf('informe.pdf') }, { archivo: archivo(video, 'v.mp4') }] as Campos[]) await enviar('fabricante', `ordenes/${o}/evidencias`, c)
await enviar('comprador', `ordenes/${o}/evidencias`, { archivo: jpg() }); await enviar('fabricante', 'ordenes/1/evidencias', { archivo: jpg() })
await post('finanzas', `ordenes/${o}/saldo`, { referencia: 'OP 1', monto: 900 }); await post('admin', `ordenes/${o}/hitos`, { numero: 4 }, { numero: 5 }, { numero: 6 })
for (const q of [...partes, 'finanzas']) await ver(q, `ordenes/${o}`)
await post('finanzas', `ordenes/${o}/saldo`, {}, { referencia: '---', monto: 9000 }, { referencia: 'x', monto: 1 }, { referencia: 'r-' + o, monto: 9000 }, { referencia: 'Op. 77-ß', monto: 9000 }, { referencia: 'OP2', monto: 9000 })
for (const q of partes) await ver(q, `ordenes/${o}`)
await post('finanzas', `ordenes/${o}/saldo/decision`, { accion: 'confirmar' }); await post('admin', `ordenes/${o}/saldo/decision`, {}, { accion: 'devolver' }, { accion: 'devolver', motivo: 'No llegó' }, { accion: 'confirmar' })
await post('admin', `ordenes/${o}/saldo`, { referencia: 'OP77SS', monto: 700 }); await post('admin', `ordenes/${o}/saldo/decision`, { accion: 'confirmar' })
await ver('comprador', `ordenes/${o}`)
await post('comprador', 'ordenes/2/calificacion', {}, { estrellas: 6 }, { estrellas: 4, comentario: 'Visita www.x.com' }, { estrellas: 4, comentario: 'Muy bien' }, { estrellas: 4 }); await post('comprador', 'ordenes/4/calificacion', { estrellas: 4 }); await post('fabricante', 'ordenes/1/calificacion', { estrellas: 4 })
for (const q of partes) await ver(q, 'planificacion')

// --- Casos ---
const MOTIVO = 'La tela llegó manchada'
for (const c of [{}, { tipo: 'Reclamo', motivo: 'corto' }, { tipo: 'Reclamo', motivo: 'Escríbeme a ana@x.com por favor' }, { tipo: 'Cancelación', motivo: MOTIVO }, { tipo: 'Reclamo', motivo: MOTIVO, asunto: 'x', prioridad: 'x', cantidad_afectada: '99999' },
  { tipo: 'Reclamo', motivo: MOTIVO, asunto: 'Otro', prioridad: 'Alta', cantidad_afectada: '5', evidencia: jpg('mancha.jpg') }, { tipo: 'Devolución', motivo: MOTIVO }] as Campos[]) await enviar('comprador', `ordenes/${o}/casos`, c)
await enviar('fabricante', `ordenes/${o}/casos`, { tipo: 'Devolución', motivo: MOTIVO }); await enviar('fabricante', `ordenes/${o}/casos`, { tipo: 'Reclamo', motivo: MOTIVO }); await enviar('comprador', `ordenes/${o + 1}/casos`, { tipo: 'Cancelación', motivo: 'Cambiaron mis planes de compra' }); await enviar('comprador', `ordenes/${o + 1}/casos`, { tipo: 'Cancelación', motivo: MOTIVO })
const c = await dato('SELECT max(id) - 3 FROM casos')
for (const q of partes) await ver(q, 'casos', `casos/${c}`, `casos/${c + 2}`, `casos/${c + 3}`, 'casos/opciones', 'casos?estado=en_curso', 'casos?estado=vencidos')
for (const x of [{}, { texto: 'mi whatsapp es 987654321' }, { texto: 'Revisen la foto', adjunto: jpg('dos.jpg') }, { texto: 'Hola', adjunto: archivo(Buffer.from('x'), 'a.txt') }] as Campos[]) await enviar('comprador', `casos/${c}/mensajes`, x)
await enviar('admin', `casos/${c}/mensajes`, { texto: 'Lo revisamos' }); await enviar('finanzas', `casos/${c}/mensajes`, { texto: 'Hola' })
await ver('comprador', `casos/${c}`); await ver('admin', `casos/${c}`)
const adj = await dato('SELECT max(id) FROM caso_mensajes WHERE adjunto_ruta IS NOT NULL'); await ver('comprador', `casos/adjuntos/${adj}`)
for (const x of [{ area_rol_id: 99999 }, {}, { area_rol_id: 1 }]) await hacer('admin', 'POST', `casos/${c}/analizar`, x)
await post('admin', `casos/${c}/cerrar`, {}, { estado: 'Resuelto', resolucion: 'x' }, { estado: 'Resuelto', resolucion: 'Se repone la mercadería' }, { estado: 'Resuelto', resolucion: 'Se repone la mercadería' }); await post('comprador', `casos/${c}/cerrar`, { estado: 'Resuelto', resolucion: 'Listo todo' })
await sql(`UPDATE ordenes SET hito_actual = 2 WHERE id = ${o + 1}`)
const y = c + 3
await post('admin', `casos/${y}/cerrar`, { estado: 'Resuelto', resolucion: 'Se cierra' }); await post('admin', `casos/${y}/cancelacion/aprobar`, { resolucion: 'De acuerdo con las partes' })
await post('comprador', `casos/${y}/cancelacion/responder`, { acepta: true }); await post('fabricante', `casos/${y}/cancelacion/responder`, {}, { acepta: true, comentario: 'Ya compré la tela' }, { acepta: false })
await sql(`INSERT INTO pagos_fabricante (orden_id, monto, concepto, referencia, fecha, created_at, updated_at) VALUES (${o + 1}, 100.55, 'Adelanto', 'T1', '2026-12-20', now(), now())`)
for (const q of partes) await ver(q, `casos/${y}`)
await post('admin', `casos/${y}/cancelacion/aprobar`, {}, { resolucion: 'De acuerdo con las partes' }, { resolucion: 'De acuerdo con las partes' })
await enviar('comprador', `ordenes/${o + 2}/casos`, { tipo: 'Cancelación', motivo: MOTIVO }); await post('admin', `casos/${y + 1}/cancelacion/rechazar`, { resolucion: 'No corresponde ahora' })
for (const q of partes) await ver(q, `ordenes/${o + 1}`, 'ordenes', 'casos', 'cotizaciones')
