import { dato, hacer, sql } from './nucleo.ts'

const varios = (quien: string, metodo: string, ruta: string, cuerpos: (object | undefined)[]) => cuerpos.reduce((p: Promise<unknown>, c) => p.then(() => hacer(quien, metodo, ruta, c)), Promise.resolve())
const post = (quien: string, ruta: string, ...cuerpos: (object | undefined)[]) => varios(quien, 'POST', ruta, cuerpos.length ? cuerpos : [undefined])
const put = (quien: string, ruta: string, ...cuerpos: (object | undefined)[]) => varios(quien, 'PUT', ruta, cuerpos)
const ver = (quien: string, ...rutas: string[]) => rutas.reduce((p: Promise<unknown>, r) => p.then(() => hacer(quien, 'GET', r)), Promise.resolve())
const TODOS = ['admin', 'finanzas', 'comprador', 'fabricante']

// --- Paneles, bitácora y búsqueda ---
for (const q of TODOS) await ver(q, 'centro-control', 'reportes', 'inicio', 'bitacora', 'buscar?q=polo', 'buscar?q=oc-', 'buscar?q=ct-000', 'buscar?q=a', 'buscar', 'cuenta/eliminar')
await ver('admin', 'reportes?desde=2026-12-20&hasta=2026-12-24', 'reportes?desde=2026-12-24', 'reportes?hasta=2026-12-01', 'reportes?desde=2026-12-24&hasta=2026-12-01', 'reportes?desde=x', 'bitacora?q=anticipo&por_pagina=10&page=2', 'bitacora?por_pagina=10&page=12', 'bitacora?por_pagina=10&page=9999', 'bitacora?por_pagina=5', 'buscar?q=confeccion', 'buscar?q=algod%C3%B3n')
await ver('comprador', 'publico/privacidad')

// --- Configuración, impuestos y feriados ---
for (const q of TODOS) await ver(q, 'configuracion', 'tributos', 'feriados')
await put('admin', 'configuracion', {}, { valores: [] }, { valores: { no_existe: 1 } }, { valores: { comision_a: 'x' } }, { valores: { comision_a: 9999 } }, { valores: { riesgo_dias_atraso: 2.5 } }, { valores: { filtro_chat: 'quizas' } }, { valores: { capacidad_umbral_medio: 90, capacidad_umbral_alto: 80 } }, { valores: { capacidad_umbral_medio: 99 } },
  { valores: { comision_a: 7.5, riesgo_dias_atraso: '4', filtro_chat: false } }, { valores: { comision_a: 7.5, filtro_chat: true } }, { valores: { comision_a: '' } })
await put('comprador', 'configuracion', { valores: { comision_a: 1 } }); await put('admin', 'recomendaciones', {}, { valores: { peso_plan: 25, comision_a: 1 } }, { valores: { peso_plan: -1 } }, { valores: { otro: 1 } }); await ver('admin', 'recomendaciones', 'centro-control')
const T = { pais: 'Perú', nombre: 'IGV de prueba', tasa: 18, base: 'cif', nota: 'Referencial', activo: true }
await post('admin', 'tributos', {}, { ...T, pais: 'Chile', base: 'x', tasa: 300 }, { ...T, tasa: null }, T, T, { ...T, pais: 'Venezuela', tasa: '12.5678', activo: 0, nota: '' }); const t = await dato('SELECT max(id) - 1 FROM tributos')
await put('admin', `tributos/${t}`, {}, { ...T, tasa: 16 }, { ...T, activo: false, tasa: null }); await put('admin', 'tributos/99999', T); await ver('admin', 'tributos')
await post('admin', 'feriados', {}, { fecha: 'x', descripcion: 'A' }, { fecha: '2027-01-01', descripcion: 'Año Nuevo de prueba' }, { fecha: '2027-01-01', descripcion: 'Otro' }, { fecha: '2027-03-15', descripcion: 'Prueba' }); await ver('admin', 'feriados?anio=2027', 'feriados?anio=abc')
const f = await dato("SELECT id FROM feriados WHERE fecha = '2027-03-15'"); await varios('admin', 'DELETE', `feriados/${f}`, [undefined, undefined])

// --- Equipo y permisos ---
for (const q of TODOS) await ver(q, 'equipo', 'equipo/permisos')
const rol = (clave: string) => dato(`SELECT id FROM roles WHERE clave = '${clave}'`)
const [admin, finanzas, comprador] = await Promise.all([rol('administrador'), rol('finanzas'), rol('comprador')])
const U = { nombre: 'Persona de Prueba', correo: 'nueva.persona@prueba.local', rol_id: finanzas }
await post('admin', 'equipo', {}, { ...U, correo: 'x', rol_id: comprador }, U, U, { ...U, correo: 'NUEVA.persona@prueba.local' }, { ...U, correo: 'otra.persona@prueba.local', rol_id: admin })
const [u1, u2, yo, ajeno] = await Promise.all([dato('SELECT max(id) - 1 FROM users'), dato('SELECT max(id) FROM users'), dato("SELECT min(u.id) FROM users u JOIN roles r ON r.id = u.rol_id WHERE r.clave = 'administrador'"), dato('SELECT min(id) FROM users WHERE comprador_id IS NOT NULL')])
await varios('admin', 'PATCH', `equipo/${u1}`, [{}, { rol_id: 9999 }, { activo: 'x' }, { rol_id: admin }, { rol_id: admin }, { rol_id: finanzas, activo: false }, { activo: true }]); await varios('admin', 'PATCH', `equipo/${yo}`, [{ rol_id: finanzas }, { activo: false }, { activo: true }]); await varios('admin', 'PATCH', `equipo/${u2}`, [{ activo: 0 }]); await varios('admin', 'PATCH', `equipo/${ajeno}`, [{ activo: 1 }]); await varios('admin', 'PATCH', 'equipo/99999', [{ activo: 1 }])
for (const id of [u1, ajeno, 99999]) await post('admin', `equipo/${id}/reenviar-acceso`)
await put('admin', 'equipo/permisos', {}, { rol_id: comprador, modulo: 'x', nivel: 'x' }, { rol_id: admin, modulo: 'reportes', nivel: 'ver' }, { rol_id: finanzas, modulo: 'catalogo', nivel: 'ver' }, { rol_id: finanzas, modulo: 'bitacora', nivel: 'ver' }, { rol_id: finanzas, modulo: 'bitacora', nivel: 'editar' }, { rol_id: finanzas, modulo: 'bitacora', nivel: 'editar' }, { rol_id: finanzas, modulo: 'configuracion', nivel: null }, { rol_id: finanzas, modulo: 'bitacora', nivel: null })
await ver('admin', 'equipo', 'equipo/permisos')

// --- Referidos ---
for (const q of TODOS) await ver(q, 'referidos', 'recomienda')
const R = { nombre: 'Textiles Recomendados', tipo: 'Comprador', contacto: 'Ana' }
await post('comprador', 'recomienda', {}, { ...R, tipo: 'x' }, R, { ...R, nombre: 'TEXTILES recomendados' }, { nombre: 'Taller Nuevo', tipo: 'Fabricante' }); await post('fabricante', 'recomienda', { nombre: 'Taller Amigo', tipo: 'Fabricante' }); await post('admin', 'recomienda', R)
const r = await dato('SELECT max(id) - 2 FROM referidos')
for (const [id, estados] of [[r, ['x', 'Calificado', 'Registrado', 'En evaluación', 'Calificado', 'Rechazado']], [r + 1, ['Rechazado']], [r + 2, ['Registrado', 'En evaluación', 'Calificado']], [99999, ['Registrado']]] as [number, string[]][]) await post('admin', `referidos/${id}/estado`, {}, ...estados.map((estado) => ({ estado })))
const premios = (await sql('SELECT id FROM premios WHERE deleted_at IS NULL ORDER BY orden, id'))[0]!.rows.map((x) => Number(x.id))
await post('comprador', 'recomienda/canje', {}, { premio_id: 99999 }, ...premios.map((premio_id) => ({ premio_id })))
await put('admin', 'referidos/configuracion', { premios: [{ id: 99999, puntos: 0 }] }, { valores: { ref_puntos_comprador: 'x' } }, { valores: { ref_puntos_comprador: 120, comision_a: 1 }, premios: premios.map((id) => ({ id, puntos: 10 })) })
for (const q of ['comprador', 'fabricante']) await post(q, 'recomienda/canje', ...premios.map((premio_id) => ({ premio_id })), { premio_id: premios[0] })
for (const q of TODOS) await ver(q, 'referidos', 'recomienda', 'inicio')

// --- Papelera ---
const ENTIDADES = ['compradores', 'fabricantes', 'cupones', 'conocimiento', 'usuarios', 'productos', 'fotos_producto', 'variantes_producto', 'documentos_empresa', 'feriados', 'otra']
for (const q of TODOS) await ver(q, 'papelera', 'papelera/feriados', 'papelera/productos')
// Un producto sin órdenes ni cotizaciones se borra en Laravel y en Node; los demás registros se dejan borrados en las dos bases.
await sql(`UPDATE producto_imagenes SET deleted_at = '2026-12-01 10:00:00' WHERE id = (SELECT min(id) FROM producto_imagenes WHERE deleted_at IS NULL)`)
await sql(`UPDATE producto_variantes SET deleted_at = '2026-12-01 10:00:00' WHERE id = (SELECT min(id) FROM producto_variantes WHERE deleted_at IS NULL)`)
await sql(`UPDATE empresa_documentos SET deleted_at = '2026-12-01 10:00:00' WHERE id = (SELECT min(id) FROM empresa_documentos WHERE deleted_at IS NULL)`)
await sql(`UPDATE conocimiento SET deleted_at = '2026-12-01 10:00:00' WHERE id = 1`); await sql(`UPDATE users SET deleted_at = '2026-12-01 10:00:00' WHERE id = ${u1}`)
await sql("UPDATE productos SET deleted_at = '2026-12-02 10:00:00' WHERE id = 2"); await sql("UPDATE producto_imagenes SET deleted_at = '2026-12-02 10:00:00' WHERE producto_id = 2 AND deleted_at IS NULL"); await sql("UPDATE producto_variantes SET deleted_at = '2026-12-02 10:00:00' WHERE producto_id = 2 AND deleted_at IS NULL")
for (const e of ENTIDADES) await ver('admin', `papelera/${e}`, `papelera/${e}?q=a`)
const TABLAS: Record<string, string> = { conocimiento: 'conocimiento', usuarios: 'users', fotos_producto: 'producto_imagenes', variantes_producto: 'producto_variantes', productos: 'productos', documentos_empresa: 'empresa_documentos', feriados: 'feriados' }
for (const [e, tabla] of Object.entries(TABLAS)) {
  const borrados = (await sql(`SELECT id FROM ${tabla} WHERE deleted_at IS NOT NULL ORDER BY id`))[0]!.rows.map((x) => Number(x.id))
  for (const id of borrados.slice(0, 6)) await post('admin', `papelera/${e}/${id}/restaurar`)
  await post('admin', `papelera/${e}/${borrados[0] ?? 1}/restaurar`)
}
await post('admin', 'papelera/otra/1/restaurar'); await post('finanzas', 'papelera/feriados/1/restaurar')

// --- Eliminar la cuenta ---
const CLAVE = { password: 'clave-de-comparacion', confirmacion: 'ELIMINAR' }
const { crearHuella } = await import('../../src/cifrado.ts')
await sql(`UPDATE users SET password = '${await crearHuella(CLAVE.password)}'`)
for (const q of TODOS) await varios(q, 'DELETE', 'cuenta', [{}, { ...CLAVE, password: 'x' }, { ...CLAVE, confirmacion: 'eliminar' }])
for (const q of TODOS) await varios(q, 'DELETE', 'cuenta', [CLAVE])
await sql("UPDATE ordenes SET cancelada_at = '2026-12-20 10:00:00'"); await sql("UPDATE casos SET estado = 'Resuelto'"); await sql("UPDATE anticipos SET estado = 'Cerrado'"); await sql("UPDATE solicitudes_pago_fabricante SET estado = 'Rechazado'")
for (const q of ['comprador', 'fabricante']) { await ver(q, 'cuenta/eliminar'); await varios(q, 'DELETE', 'cuenta', [CLAVE]); await ver(q, 'cuenta/eliminar') }
await ver('admin', 'papelera/compradores', 'papelera/fabricantes', 'papelera/usuarios')
const [c1, f1, u3] = await Promise.all([dato('SELECT max(id) FROM compradores WHERE deleted_at IS NOT NULL'), dato('SELECT max(id) FROM fabricantes WHERE deleted_at IS NOT NULL'), dato('SELECT max(id) FROM users WHERE deleted_at IS NOT NULL AND comprador_id IS NOT NULL')])
await post('admin', `papelera/usuarios/${u3}/restaurar`); await post('admin', `papelera/compradores/${c1}/restaurar`); await post('admin', `papelera/fabricantes/${f1}/restaurar`); await ver('admin', 'papelera/compradores', 'compradores', 'fabricantes', 'bitacora')
