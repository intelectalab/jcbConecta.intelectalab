import { entregar, FORMULARIO_DOCUMENTO, reglasDocumento } from '../archivos.ts'
import { actualizar, base, insertar, transaccion, type Fila } from '../base.ts'
import { anotar } from '../bitacora.ts'
import { VISIBLE } from '../catalogo.ts'
import { anularCobro, cobro, datosPago, MONEDAS, presentarCobros, presentarPlanes, puedeVerCobro, tipoCambio, USOS_CUPON, type EmpresaPaga } from '../cobros.ts'
import { empresa, existePlan, miEmpresa, planInicial, type Tipo } from '../empresas.ts'
import { ErrorApi, errorValidacion } from '../errores.ts'
import { enTexto, hoy, paraBase, sumarDias } from '../fechas.ts'
import { conFormulario } from '../formulario.ts'
import { aprobarCobro, calcularMembresia, crearEnlace, enlaceVigente, MESES, pagarEnlace, pagarMembresia, pagoPorVerificar, planPagado, planPorId, rechazarCobro } from '../membresias.ts'
import { aprobarPublicidad, calcularPublicidad, cambiarEspacio, cancelarPublicidad, contratacion, contrataciones, DIAS, DIAS_ADELANTE, espacio, espacios, ordenarPublicidad, rechazarPublicidad, solicitarPublicidad } from '../publicidad.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { booleano, desde, entero, entre, existe, fecha, formato, hasta, hastaHoy, maximo, noAntesDe, numerico, obligatorio, prohibido, si, texto, unico, uno, validar, type Datos, type Regla } from '../validar.ts'

const NOTA = { nombres: { nota: 'motivo' } }
const PLAN = { plan_id: [obligatorio, entero, existe(existePlan)], meses: [obligatorio, entero, uno(MESES.map(String))] }
const PAGO = { referencia: [obligatorio, texto, maximo(120)], fecha_pago: [fecha, hastaHoy], comprobante: [obligatorio, ...reglasDocumento] }
const CALCULO = { ...PLAN, moneda: [obligatorio, uno(MONEDAS)], cupon: [texto, maximo(30)] }
const NOMBRES_PAGO = { plan_id: 'plan', referencia: 'referencia del pago', fecha_pago: 'fecha del pago', comprobante: 'voucher' }
const TOKEN = { formas: { token: '^[A-Za-z0-9]{48}$' }, limite: 'publica' as const }
const conId = (tabla: 'espacios_publicidad' | 'categorias') => existe((id) => (/^\d{1,15}$/.test(String(id)) ? base.una(`SELECT 1 FROM ${tabla} WHERE id = $1`, [id]) : Promise.resolve(null)))

/** Membresías, cobros, cupones y tipo de cambio (JCB); Mi membresía, enlace de pago y publicidad. */
export function rutasMembresias({ privada, publica }: ReturnType<typeof creadorDeRutas>): void {
  // --- Planes y cobros (JCB)
  privada('membresias.planes', async () => {
    const [comprador, fabricante] = await Promise.all([presentarPlanes('comprador'), presentarPlanes('fabricante')])
    return { comprador, fabricante }
  })
  privada('membresias.planes.update', async (c) => {
    const p = await planPorId(c.id)
    const fab = p.tipo === 'fabricante'
    const solo = (suyo: boolean, ...reglas: Regla[]) => (suyo ? reglas : [prohibido, ...reglas.filter((r) => r !== obligatorio)])
    const d = await validar(c.r.body, { precio_mensual: [obligatorio, numerico, desde(0), hasta(100000)], precio_incluye_impuesto: [obligatorio, booleano], descripcion: [texto, maximo(255)], limite_cotizaciones_mes: solo(!fab, entero, desde(1), hasta(100000)),
      recomendaciones: solo(!fab, obligatorio, texto, maximo(40)), limite_productos: solo(fab, entero, desde(1), hasta(100000)), video_max_segundos: solo(fab, obligatorio, entero, desde(0), hasta(3600)), nivel_recomendacion: solo(fab, obligatorio, entero, entre(1, 3)),
      capacidad_mensual: solo(fab, entero, desde(1), hasta(10000000)) },
    { nombres: { precio_mensual: 'precio mensual', limite_cotizaciones_mes: 'cotizaciones al mes', limite_productos: 'límite de productos', video_max_segundos: 'duración máxima del video', nivel_recomendacion: 'nivel de recomendación', capacidad_mensual: 'capacidad mensual' } })
    await transaccion(async (tx) => {
      await actualizar(tx, 'planes', p.id, { ...d, precio_incluye_impuesto: si(d.precio_incluye_impuesto), updated_by: c.usuario.id })
      await anotar(tx, c, `Actualizó el plan ${p.nombre} (${p.tipo})`, 'Membresías', ['Plan', p.id])
    })
    return { message: `Plan ${p.nombre} actualizado.`, plan: (await presentarPlanes(null, p.id))[0] }
  })
  /** Cobros de membresía: los pendientes primero; los últimos 300. */
  privada('membresias.cobros', async () => {
    const [cobros, n] = await Promise.all([presentarCobros("c.concepto = 'membresia' ORDER BY c.estado = 'Pendiente' DESC, c.id DESC LIMIT 300"), base.una(`SELECT count(*) AS vigentes, count(*) FILTER (WHERE plan_hasta BETWEEN $1 AND $2) AS por_vencer
      FROM (SELECT plan_hasta FROM compradores WHERE deleted_at IS NULL UNION ALL SELECT plan_hasta FROM fabricantes WHERE deleted_at IS NULL) e WHERE plan_hasta IS NOT NULL`, [hoy(), sumarDias(hoy(), 7)])])
    return { cobros, ...n }
  })
  privada('membresias.cobros.aprobar', async (c) => {
    const k = await cobro(c.id)
    await aprobarCobro(c, k)
    return { message: `Cobro ${k.codigo} aprobado: plan aplicado.` }
  })
  privada('membresias.cobros.rechazar', async (c) => {
    const k = await cobro(c.id)
    await rechazarCobro(c, k, (await validar(c.r.body, { nota: [obligatorio, texto, maximo(255)] }, NOTA)).nota)
    return { message: `Cobro ${k.codigo} rechazado.` }
  })
  /** Voucher de un cobro: lo ve la empresa dueña o JCB con acceso a Membresías o a Publicidad. */
  privada('cobros.comprobante', async ({ r, respuesta, usuario, id }) => {
    const k = await cobro(id)
    if (!puedeVerCobro(usuario, k)) throw new ErrorApi(403, 'No tienes permiso para ver este voucher.')
    if (!k.comprobante_ruta) throw new ErrorApi(404, 'El cobro no tiene voucher.')
    return entregar(r, respuesta, k.comprobante_ruta, k.comprobante_mime, { nombre: k.comprobante_nombre })
  })
  /** Empresas a las que JCB puede mandar el enlace de pago, con su plan y vencimiento. */
  privada('membresias.empresas', async () => (await base.filas(`SELECT e.*, p.nombre AS plan FROM (SELECT id, 'comprador' AS tipo, razon_social, plan_id, plan_base_id, premio_hasta, plan_hasta FROM compradores WHERE deleted_at IS NULL AND estado = 'Activo'
      UNION ALL SELECT id, 'fabricante', razon_social, plan_id, plan_base_id, premio_hasta, plan_hasta FROM fabricantes WHERE deleted_at IS NULL AND estado = 'Aprobado') e JOIN planes p ON p.id = e.plan_id ORDER BY e.razon_social COLLATE "C", e.tipo, e.id`))
    .map((e) => ({ id: e.id, tipo: e.tipo, razon_social: e.razon_social, plan_id: planPagado(e), plan: e.plan, plan_hasta: e.plan_hasta })))
  privada('membresias.enlaces', async (c) => {
    const d = await validar(c.r.body, { tipo: [obligatorio, uno(['comprador', 'fabricante'])], empresa_id: [obligatorio, entero], ...PLAN })
    return enlace(c, { ...await empresa(d.tipo as Tipo, Number(d.empresa_id)), id: Number(d.empresa_id), tipo: d.tipo }, d)
  })

  // --- Cupones y tipo de cambio (JCB)
  privada('membresias.cupones', async () => (await base.filas(`SELECT c.*, ${USOS_CUPON} FROM cupones c WHERE c.deleted_at IS NULL ORDER BY c.activo DESC, c.codigo`)).map((c) => ({ id: c.id, codigo: c.codigo, descripcion: c.descripcion, porcentaje: Number(c.porcentaje), desde: c.desde, hasta: c.hasta,
    usos_maximos: c.usos_maximos, aplica_a: c.aplica_a, todos_los_cobros: c.todos_los_cobros, activo: c.activo, usos: c.usos, empresas: c.empresas, usado: c.usado })))
  privada('membresias.cupones.store', (c) => guardarCupon(c))
  privada('membresias.cupones.update', async (c) => guardarCupon(c, await cupon(c.id)))
  privada('membresias.cupones.destroy', async (c) => {
    const k = await cupon(c.id)
    // Un cupón con usos no se borra: se desactiva (D-9).
    if (k.usado) throw new ErrorApi(409, 'El cupón ya se usó: desactívalo en lugar de eliminarlo.')
    await transaccion(async (tx) => {
      await actualizar(tx, 'cupones', k.id, { deleted_at: paraBase() })
      await anotar(tx, c, `Eliminó el cupón ${k.codigo}`, 'Membresías', ['Cupon', k.id])
    })
    return { message: `Cupón ${k.codigo} eliminado. Lo puedes recuperar desde la Papelera.` }
  })
  privada('membresias.tipos-cambio', () => base.filas('SELECT t.id, t.fecha, t.valor::float8 AS valor, u.name AS registrado_por FROM tipos_cambio t LEFT JOIN users u ON u.id = t.registrado_por AND u.deleted_at IS NULL ORDER BY t.fecha DESC LIMIT 60'))
  privada('membresias.tipos-cambio.store', async (c) => {
    const d = await validar(c.r.body, { fecha: [obligatorio, fecha, hastaHoy], valor: [obligatorio, numerico, desde(0.5), hasta(100)] }, { nombres: { valor: 'tipo de cambio' } })
    await transaccion(async (tx) => {
      const t = (await tx.una(`INSERT INTO tipos_cambio (fecha, valor, registrado_por, created_at, updated_at) VALUES ($1, $2, $3, $4, $4)
        ON CONFLICT (fecha) DO UPDATE SET valor = EXCLUDED.valor, registrado_por = EXCLUDED.registrado_por, updated_at = EXCLUDED.updated_at RETURNING id, fecha, valor`, [d.fecha.slice(0, 10), d.valor, c.usuario.id, paraBase()]))!
      await anotar(tx, c, `Registró el tipo de cambio del ${enTexto(t.fecha)}: S/ ${t.valor}`, 'Membresías', ['TipoCambio', t.id])
    })
    return { message: 'Tipo de cambio registrado.' }
  })

  // --- Mi membresía
  privada('mi-membresia.show', async (c) => {
    const e = await miEmpresa(c) as EmpresaPaga
    const [pendiente, inicial, previo, planes, cobros, tc] = await Promise.all([pagoPorVerificar(e), planInicial(base, e.tipo).then((id) => planPorId(id)), e.plan_base_id ? planPorId(e.plan_base_id) : null, presentarPlanes(e.tipo),
      presentarCobros("c.concepto = 'membresia' AND c.empresa_type = $1 AND c.empresa_id = $2 ORDER BY c.id DESC LIMIT 50", [e.tipo, e.id]), tipoCambio()])
    return { plan_actual_id: e.plan_id, plan_pagado_id: planPagado(e), plan_hasta: e.plan_hasta, plan_inicial: inicial.nombre, premio_hasta: e.premio_hasta, plan_base: previo?.nombre ?? null, planes, cobro_pendiente: pendiente ?? null, cobros, meses: MESES, tipo_cambio: tc, pago: datosPago() }
  })
  /** Montos antes de pagar: precio por meses, descuento del cupón y monto en la moneda elegida. */
  privada('mi-membresia.calcular', async (c) => {
    const e = await miEmpresa(c) as EmpresaPaga
    const d = await validar(c.r.body, CALCULO, { nombres: NOMBRES_PAGO })
    return calcularMembresia(e, await planPorId(d.plan_id), Number(d.meses), d.moneda, d.cupon ?? null)
  })
  privada('mi-membresia.pagar', async (c) => {
    const e = await miEmpresa(c) as EmpresaPaga
    const k = await conFormulario(c.r, FORMULARIO_DOCUMENTO, async (cuerpo) => pagarMembresia(c, e, conMeses(await validar(cuerpo, { ...CALCULO, ...PAGO }, { nombres: NOMBRES_PAGO })) as Parameters<typeof pagarMembresia>[2]))
    c.respuesta.code(201)
    return { message: `Pago ${k.codigo} registrado. JCB activará el plan ${k.plan} al verificarlo.` }
  })
  privada('mi-membresia.anular', async (c) => {
    const e = await miEmpresa(c)
    const k = await cobro(c.id)
    if (k.empresa_type !== e.tipo || k.empresa_id !== e.id || k.concepto !== 'membresia') throw new ErrorApi(403, 'Ese cobro no es de tu empresa.')
    await anularCobro(c, k)
    return { message: `Pago ${k.codigo} anulado.` }
  })
  /** Para que pague otra persona de la empresa o su contador. */
  privada('mi-membresia.enlace', async (c) => enlace(c, await miEmpresa(c) as EmpresaPaga, await validar(c.r.body, PLAN)))

  // --- Página pública de pago (D-37)
  publica('pagar.show', async ({ ids }) => {
    const { enlace: l, e, plan } = await enlaceVigente(ids[0]!)
    const [usd, tc] = await Promise.all([calcularMembresia(e, plan, l.meses, 'USD', null), tipoCambio()])
    return { empresa: e.razon_social, plan: plan.nombre, meses: l.meses, expira_at: l.expira_at, montos: { USD: usd, ...(tc ? { PEN: await calcularMembresia(e, plan, l.meses, 'PEN', null) } : {}) }, pago: datosPago() }
  }, TOKEN)
  publica('pagar.store', async ({ r, respuesta, ids }) => {
    await enlaceVigente(ids[0]!)
    const codigo = await conFormulario(r, FORMULARIO_DOCUMENTO, async (cuerpo) => {
      const d = await validar(cuerpo, { moneda: [obligatorio, uno(MONEDAS)], ...PAGO }, { nombres: { referencia: 'número de operación', fecha_pago: 'fecha del pago', comprobante: 'voucher' } })
      return pagarEnlace(r, ids[0]!, d as Parameters<typeof pagarEnlace>[2])
    })
    respuesta.code(201)
    return { message: `Recibimos tu pago ${codigo}. JCB lo verificará y activará el plan.`, codigo }
  }, TOKEN)

  // --- Publicidad (JCB)
  privada('publicidad.index', async () => {
    const [lista, todos] = await Promise.all([contrataciones(null), espacios()])
    return { contrataciones: lista, espacios: todos }
  })
  privada('publicidad.espacios.update', async (c) => {
    const e = await espacio(c.id)
    const d = await validar(c.r.body, { nombre: [obligatorio, texto, maximo(120)], descripcion: [texto, maximo(255)], cupos: [obligatorio, entero, desde(1), hasta(20)], precio_dia: [obligatorio, numerico, desde(0), hasta(10000)], activo: [obligatorio, booleano] }, { nombres: { precio_dia: 'precio por día' } })
    await cambiarEspacio(c, e, { ...d, activo: si(d.activo) })
    return { message: `Espacio «${d.nombre}» actualizado.`, espacio: (await espacios('id = $2', e.id))[0] }
  })
  privada('publicidad.aprobar', async (c) => {
    const k = await contratacion(c.id)
    await aprobarPublicidad(c, k.id)
    return { message: `Publicidad ${k.codigo} aprobada.` }
  })
  privada('publicidad.rechazar', async (c) => {
    const k = await contratacion(c.id)
    await rechazarPublicidad(c, k.id, (await validar(c.r.body, { nota: [obligatorio, texto, maximo(255)] }, NOTA)).nota)
    return { message: `Publicidad ${k.codigo} rechazada.` }
  })
  privada('publicidad.orden', async (c) => {
    const k = await contratacion(c.id)
    const d = await validar(c.r.body, { orden: [entero, desde(1), hasta(99)] })
    const orden = d.orden == null ? null : Number(d.orden)
    await ordenarPublicidad(c, k, orden)
    return { message: orden ? `Orden de ${k.codigo}: ${orden}.` : `${k.codigo} rota con las demás.` }
  })

  // --- Mi publicidad (fabricante, D-12)
  privada('mi-publicidad.index', async (c) => {
    const f = await miEmpresa(c, 'fabricante')
    const [lista, activos, categorias, tc] = await Promise.all([contrataciones(f.id), espacios('activo'),
      base.filas(`SELECT id, nombre FROM categorias WHERE id IN (SELECT p.categoria_id FROM productos p JOIN fabricantes f ON f.id = p.fabricante_id AND f.deleted_at IS NULL WHERE p.deleted_at IS NULL AND ${VISIBLE} AND f.id = $1) ORDER BY orden, id`, [f.id]), tipoCambio()])
    return { contrataciones: lista, espacios: activos, categorias, dias: DIAS, dias_adelante: DIAS_ADELANTE, aprobado: f.estado === 'Aprobado', tipo_cambio: tc, pago: datosPago() }
  })
  const ESPACIO = { espacio_id: [obligatorio, entero, conId('espacios_publicidad')], dias: [obligatorio, entero, uno(DIAS.map(String))], moneda: [obligatorio, uno(MONEDAS)] }
  privada('mi-publicidad.calcular', async (c) => {
    await miEmpresa(c, 'fabricante')
    const d = await validar(c.r.body, ESPACIO)
    return calcularPublicidad(await espacio(d.espacio_id), Number(d.dias), d.moneda)
  })
  privada('mi-publicidad.store', async (c) => {
    const f = await miEmpresa(c, 'fabricante') as EmpresaPaga
    const codigo = await conFormulario(c.r, FORMULARIO_DOCUMENTO, async (cuerpo) => {
      const d = await validar(cuerpo, { ...ESPACIO, categoria_id: [entero, conId('categorias')], desde: [obligatorio, fecha], ...PAGO }, { nombres: { ...NOMBRES_PAGO, espacio_id: 'espacio', categoria_id: 'categoría', desde: 'fecha de inicio' } })
      return solicitarPublicidad(c, f, { ...d, dias: Number(d.dias) } as Parameters<typeof solicitarPublicidad>[2])
    })
    c.respuesta.code(201)
    return { message: `Solicitud ${codigo} enviada. JCB la activará al verificar el pago.` }
  })
  privada('mi-publicidad.cancelar', async (c) => {
    const f = await miEmpresa(c, 'fabricante')
    const k = await contratacion(c.id)
    if (k.fabricante_id !== f.id) throw new ErrorApi(403, 'Esa publicidad no es de tu empresa.')
    await cancelarPublicidad(c, k.id)
    return { message: `Publicidad ${k.codigo} cancelada.` }
  })
}

const conMeses = (d: Datos) => ({ ...d, meses: Number(d.meses) })
async function enlace(c: Contexto, e: EmpresaPaga, d: Datos) {
  const l = await crearEnlace(c, e, await planPorId(d.plan_id), Number(d.meses))
  c.respuesta.code(201)
  return { message: `Enlace de pago listo. Vence el ${enTexto(l.expira_at)}.`, url: l.url, expira_at: l.expira_at }
}
async function cupon(id: number): Promise<Fila> {
  const c = await base.una(`SELECT c.*, ${USOS_CUPON} FROM cupones c WHERE c.id = $1 AND c.deleted_at IS NULL`, [id])
  if (!c) throw new ErrorApi(404, 'El registro no existe.')
  return c
}
async function guardarCupon(c: Contexto, k?: Fila) {
  const cuerpo = (c.r.body ?? {}) as Datos
  const d = await validar({ ...cuerpo, codigo: String(cuerpo.codigo ?? '').trim().toUpperCase() }, {
    codigo: [obligatorio, texto, maximo(30), formato(/^[A-Z0-9_-]+$/), unico((v) => base.una('SELECT 1 FROM cupones WHERE codigo = $1 AND id <> $2', [v, k?.id ?? 0]))], descripcion: [obligatorio, texto, maximo(160)], porcentaje: [obligatorio, numerico, desde(1), hasta(100)],
    desde: [fecha], hasta: [fecha, noAntesDe('desde')], usos_maximos: [entero, desde(1), hasta(100000)], aplica_a: [obligatorio, uno(['comprador', 'fabricante', 'ambos'])], todos_los_cobros: [obligatorio, booleano], activo: [obligatorio, booleano],
  }, { mensajes: { 'codigo.regex': 'El código lleva solo letras, números, guion y guion bajo.' }, nombres: { porcentaje: 'descuento', usos_maximos: 'usos máximos', aplica_a: 'a quién aplica' } })
  if (k?.usado && (d.codigo !== k.codigo || Number(d.porcentaje) !== Number(k.porcentaje))) throw errorValidacion({ codigo: 'El cupón ya se usó: no se cambian su código ni su descuento. Crea uno nuevo.' })
  const datos = { ...d, todos_los_cobros: si(d.todos_los_cobros), activo: si(d.activo), updated_by: c.usuario.id }
  await transaccion(async (tx) => {
    const id = k ? k.id : await insertar(tx, 'cupones', { ...datos, created_by: c.usuario.id })
    if (k) await actualizar(tx, 'cupones', id, datos)
    await anotar(tx, c, `${k ? 'Actualizó' : 'Creó'} el cupón ${d.codigo}`, 'Membresías', ['Cupon', id])
  })
  if (!k) c.respuesta.code(201)
  return { message: `Cupón ${d.codigo} guardado.` }
}
