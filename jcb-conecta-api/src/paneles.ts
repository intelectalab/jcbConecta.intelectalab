import type { FastifyRequest } from 'fastify'
import { ajustes, type Ajustes } from './ajustes.ts'
import { base, type Fila } from './base.ts'
import { vencido } from './casos.ts'
import { favoritosDe, imagenDe, PRODUCTOS, recomendados, tarjeta, tasaImpuesto, VISIBLE } from './catalogo.ts'
import { precioDeCotizacion } from './cotizaciones.ts'
import { aMonto, centavos, cociente, dolares, sumar } from './dinero.ts'
import { calificacionDe, calificaciones, type Tipo } from './empresas.ts'
import { dia, enTexto, hoy, sumarDias, sumarMeses } from './fechas.ts'
import { capacidad, CASO_EN_CURSO, etapa, hitoDe, LOGISTICA, ordenes, riesgo, saldoPorConfirmar, type Orden } from './ordenes.ts'
import { paginaDe, type Definicion, type Pedido } from './paginas.ts'
import { resumenReferidos } from './referidos.ts'

/**
 * Paneles (regla 5): Centro de control, Reportes e Inicio. Cada indicador tiene su regla aquí (secciones 4.1, 4.5 y 4.6 del análisis) y
 * usa las mismas funciones que su módulo, para que los dos muestren el mismo número. Las sumas se hacen en centavos.
 */
const total = (filas: Fila[], campo: string) => aMonto(sumar(filas, (f) => f[campo]))
/** Porcentaje entero; 0 si no hay sobre qué calcularlo. */
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0)
/** Últimos seis meses, con la suma de un campo o la cantidad de órdenes creadas en cada uno. */
function serie(lista: Orden[], campo?: string) {
  const primero = `${hoy().slice(0, 7)}-01`
  return [5, 4, 3, 2, 1, 0].map((n) => {
    const mes = sumarMeses(primero, -n).slice(0, 7)
    const suyas = lista.filter((o) => dia(o.created_at).startsWith(mes))
    return { mes, valor: campo ? total(suyas, campo) : suyas.length }
  })
}
/** Las fechas llegan vacías (sin límite) o como «AAAA-MM-DD». */
const entreFechas = (campo: string) => `($1::date IS NULL OR ${campo}::date >= $1) AND ($2::date IS NULL OR ${campo}::date <= $2)`
const COTIZACIONES = `SELECT q.id, q.codigo, q.estado, q.cantidad, q.precio_unitario, q.precio_incluye_impuesto, q.plazo_dias, q.fabricante_id, q.producto_id, q.created_at, q.respondida_at, f.razon_social AS fabricante, c.ciudad, p.nombre AS producto
  FROM cotizaciones q JOIN fabricantes f ON f.id = q.fabricante_id JOIN compradores c ON c.id = q.comprador_id JOIN productos p ON p.id = q.producto_id WHERE q.deleted_at IS NULL`

// --- Centro de control ------------------------------------------------------------------------------------------

interface Alerta { severidad: string; titulo: string; detalle: string; ruta: string; accion: string }
const areaDe = (a: Alerta) => `/${a.ruta.split(/[/?]/)[1]}`
/** Alertas por páginas (D-51). El área es la pantalla a la que lleva la alerta; su nombre lo pone la web con el menú. */
export const ALERTAS: Definicion<Alerta> = {
  filtros: { severidad: (a) => a.severidad, area: areaDe },
  texto: (a) => [a.titulo, a.detalle],
  tarjetas: { criticas: { prueba: (a) => a.severidad === 'alta' } },
}
/** Con pedido, las alertas llegan por páginas con su `lista`; sin él, completas. */
export async function centroControl(pedido: Pedido | null = null) {
  const [lista, cotizaciones, tasa, a, actividad] = await Promise.all([ordenes(base, 'o.cancelada_at IS NULL', [], [], 'o.id'), base.filas(`${COTIZACIONES} ORDER BY q.id`), tasaImpuesto(), ajustes(),
    base.filas('SELECT fecha, usuario, accion, modulo FROM bitacora ORDER BY fecha DESC, id DESC LIMIT 6')])
  const valor = sumar(lista, (o) => o.valor_mercaderia)
  const ingreso = sumar(lista, (o) => o.monto_jcb)
  const respondidas = cotizaciones.filter((q) => q.estado === 'Respondida')
  const [avisos, red, fase2] = await Promise.all([alertas(lista, cotizaciones, a), redDe(lista, cotizaciones, a), indicadoresFase2(lista, null, null)])
  const pagina = pedido && paginaDe(pedido, avisos, ALERTAS)
  // Lo pendiente de cada pantalla, primero las que tienen algo crítico (portada del Centro de control).
  const porArea = [...Map.groupBy(avisos, areaDe)].map(([ruta, l]) => ({ ruta, cantidad: l.length, criticas: l.filter((x) => x.severidad === 'alta').length })).sort((x, y) => y.criticas - x.criticas || y.cantidad - x.cantidad)
  return {
    por_area: porArea,
    indicadores: { valor_transado: aMonto(valor), ordenes: lista.length, ingreso_jcb: aMonto(ingreso), ingreso_pct: valor > 0 ? cociente(ingreso * 100, valor, 1) : 0,
      pipeline: aMonto(respondidas.reduce((t, q) => t + (precioDeCotizacion(q, tasa) ?? 0) * q.cantidad, 0)), por_aceptar: respondidas.length },
    alertas: pagina ? pagina.filas : avisos, ...(pagina && { lista: pagina.lista }), embudo: embudo(cotizaciones, lista), valor_por_mes: serie(lista, 'valor_mercaderia'), red, actividad, fase2,
  }
}
async function alertas(lista: Orden[], cotizaciones: Fila[], a: Ajustes): Promise<Alerta[]> {
  const [anticipos, casos, retenidos, cobros, publicidad, productos] = await Promise.all([
    base.filas("SELECT a.id, a.codigo, a.monto, a.estado, c.razon_social FROM anticipos a JOIN compradores c ON c.id = a.comprador_id WHERE a.estado IN ('Pendiente', 'En verificación') AND a.deleted_at IS NULL ORDER BY a.id"),
    base.filas('SELECT k.*, o.codigo AS orden FROM casos k JOIN ordenes o ON o.id = k.orden_id WHERE k.estado = ANY($1) AND k.deleted_at IS NULL ORDER BY k.plazo_at, k.id', [CASO_EN_CURSO]),
    base.una("SELECT count(*) AS n FROM chat_mensajes WHERE estado = 'Pendiente' AND deleted_at IS NULL"),
    base.filas(`SELECT k.codigo, k.monto, COALESCE(c.razon_social, f.razon_social, '') AS empresa FROM cobros k LEFT JOIN compradores c ON k.empresa_type = 'comprador' AND c.id = k.empresa_id AND c.deleted_at IS NULL
      LEFT JOIN fabricantes f ON k.empresa_type = 'fabricante' AND f.id = k.empresa_id AND f.deleted_at IS NULL WHERE k.concepto = 'membresia' AND k.estado = 'Pendiente' AND k.deleted_at IS NULL ORDER BY k.id`),
    base.filas(`SELECT k.codigo, e.nombre AS espacio, COALESCE(f.razon_social, '') AS fabricante FROM contrataciones_publicidad k JOIN espacios_publicidad e ON e.id = k.espacio_id LEFT JOIN fabricantes f ON f.id = k.fabricante_id AND f.deleted_at IS NULL
      WHERE k.estado = 'Solicitado' AND k.deleted_at IS NULL ORDER BY k.id`),
    base.filas("SELECT p.id, p.nombre, f.razon_social FROM productos p JOIN fabricantes f ON f.id = p.fabricante_id WHERE p.estado = 'En revisión' AND p.deleted_at IS NULL ORDER BY p.id")])
  const alerta = (severidad: string, titulo: string, detalle: string, ruta: string, accion: string) => ({ severidad, titulo, detalle, ruta, accion })
  const monto = (v: string) => dolares(centavos(v))
  const corto = (t: string) => ([...t].length > 90 ? `${[...t].slice(0, 90).join('').trimEnd()}...` : t)
  const todas = [
    ...anticipos.map((x) => alerta('alta', `Anticipo ${x.codigo} por verificar`, `${monto(x.monto)} · ${x.razon_social} · ${x.estado}`, `/advance-control?abrir=${x.id}`, 'Verificar')),
    ...lista.filter(saldoPorConfirmar).map((o) => alerta('alta', `Saldo de ${o.codigo} por confirmar`, `${monto(o.saldo_monto)} · ${o.comprador}`, '/advance-control', 'Confirmar')),
    ...cotizaciones.filter((q) => q.estado === 'Solicitada').map((q) => alerta('media', `Cotización ${q.codigo} sin responder`, `${q.fabricante} · solicitada el ${enTexto(q.created_at)}`, `/cotizaciones?abrir=${q.id}`, 'Ver')),
    ...lista.map((o) => ({ o, r: riesgo(o, a) })).filter(({ r }) => ['atrasada', 'riesgo'].includes(r.tipo))
      .map(({ o, r }) => alerta(r.tipo === 'atrasada' ? 'alta' : 'media', `Orden ${o.codigo} fuera de plan`, `${r.etiqueta} · ${o.fabricante} · ${etapa(o)}`, `/ordenes/${o.id}`, 'Abrir')),
    ...casos.map((k) => alerta(vencido(k) || k.tipo === 'Cancelación' ? 'alta' : 'media', `${k.tipo} ${k.codigo} en ${k.orden}${vencido(k) ? ' · plazo vencido' : ''}`, `${corto(k.motivo)} · responder hasta el ${enTexto(k.plazo_at)}`, `/casos/${k.id}`, 'Abrir')),
    ...(retenidos!.n ? [alerta('baja', `${retenidos!.n} mensaje(s) retenido(s) en el chat`, 'Pendientes de revisión por JCB', '/chat-revision', 'Revisar')] : []),
    ...cobros.map((k) => alerta('media', `Pago de membresía ${k.codigo} por verificar`, `${monto(k.monto)} · ${k.empresa}`, '/membresias', 'Verificar')),
    ...publicidad.map((k) => alerta('baja', `Publicidad ${k.codigo} por aprobar`, `${k.espacio} · ${k.fabricante}`, '/publicidad', 'Revisar')),
    ...productos.map((p) => alerta('baja', `Producto por moderar: ${p.nombre}`, p.razon_social, `/catalogo-videos?abrir=${p.id}`, 'Moderar')),
  ]
  return ['alta', 'media', 'baja'].flatMap((s) => todas.filter((x) => x.severidad === s))
}
function embudo(cotizaciones: Fila[], lista: Orden[]) {
  const etapas: [string, number][] = [['Solicitudes', cotizaciones.length], ['Cotizadas', cotizaciones.filter((q) => q.precio_unitario !== null).length], ['Aceptadas', cotizaciones.filter((q) => q.estado === 'Aceptada').length],
    ['Con anticipo confirmado', lista.filter((o) => ['Comprometido', 'Aplicado', 'Cerrado'].includes(o.anticipo?.estado)).length], ['En producción o más', lista.filter((o) => o.hito_actual >= 1).length], ['Entregadas', lista.filter((o) => o.hito_actual === 6).length]]
  return etapas.map(([nombre, cantidad], i) => ({ etapa: nombre, cantidad, pct_anterior: i === 0 ? null : pct(cantidad, etapas[i - 1]![1]) }))
}
/** Red de fabricantes: carga (igual que Planificación, E14), horas promedio de respuesta y % de hitos hechos en o antes de su fecha (P-21). */
async function redDe(lista: Orden[], cotizaciones: Fila[], a: Ajustes) {
  const fabricantes = await base.filas("SELECT f.id, f.razon_social, p.capacidad_mensual FROM fabricantes f JOIN planes p ON p.id = f.plan_id WHERE f.estado = 'Aprobado' AND f.deleted_at IS NULL ORDER BY f.razon_social, f.id")
  return fabricantes.map((f) => {
    const suyas = lista.filter((o) => o.fabricante_id === f.id)
    const c = capacidad(suyas, f.capacidad_mensual, a)
    const horas = cotizaciones.filter((q) => q.fabricante_id === f.id && q.respondida_at !== null).map((q) => (Date.parse(q.respondida_at) - Date.parse(q.created_at)) / 3_600_000)
    const hitos = suyas.flatMap((o) => o.hitos).filter((h) => h.fecha_real !== null)
    return { fabricante: f.razon_social, fabricante_id: f.id, carga: c.en_produccion, capacidad: c.capacidad, uso: c.uso, nivel: c.nivel, respuesta_horas: horas.length ? Math.round((horas.reduce((t, h) => t + h, 0) / horas.length) * 10) / 10 : null,
      cumplimiento: hitos.length ? pct(hitos.filter((h) => dia(h.fecha_real) <= h.fecha_plan).length, hitos.length) : null }
  })
}
/**
 * Indicadores de la Fase 2 (D-22, P-59, P-62). Con rango, los cobros y las consultas se filtran por su fecha; las órdenes ya llegan filtradas.
 * Cumplimiento = entregadas hasta su fecha comprometida (creación más el plazo) sobre las entregadas.
 */
async function indicadoresFase2(lista: Orden[], desde: string | null, hasta: string | null) {
  const entregadas = lista.filter((o) => hitoDe(o, 6)?.fecha_real)
  const aTiempo = entregadas.filter((o) => dia(hitoDe(o, 6)!.fecha_real) <= sumarDias(dia(o.created_at), o.plazo_dias ?? 0))
  const casos = lista.flatMap((o) => o.casos).filter((k) => CASO_EN_CURSO.includes(k.estado))
  const [cobros, consultas, otros] = await Promise.all([
    base.filas(`SELECT concepto, monto FROM cobros WHERE estado = 'Aprobado' AND deleted_at IS NULL AND ${entreFechas('resuelto_at')}`, [desde, hasta]),
    base.una(`SELECT count(*) AS consultas, count(*) FILTER (WHERE conocimiento_id IS NULL) AS sin_respuesta, count(*) FILTER (WHERE ticket_id IS NOT NULL) AS derivadas FROM consultas_asistente WHERE ${entreFechas('created_at')}`, [desde, hasta]),
    base.una(`SELECT (SELECT count(*) FROM consolidados WHERE estado IN ('En preparación', 'En tránsito') AND deleted_at IS NULL) AS consolidados,
      (SELECT count(*) FROM contrataciones_publicidad WHERE estado IN ('Aprobado', 'Activo') AND desde <= $1 AND hasta >= $1 AND deleted_at IS NULL) AS publicidad`, [hoy()])])
  const modalidad = (m: string) => { const suyas = lista.filter((o) => o.modalidad === m); return { ordenes: suyas.length, valor: total(suyas, 'valor_mercaderia') } }
  const cobrado = (concepto: string) => { const suyos = cobros.filter((k) => k.concepto === concepto); return { cantidad: suyos.length, monto: total(suyos, 'monto') } }
  return {
    cumplimiento: { pct: entregadas.length ? pct(aTiempo.length, entregadas.length) : null, a_tiempo: aTiempo.length, entregadas: entregadas.length }, reclamos: { abiertos: casos.length, vencidos: casos.filter(vencido).length },
    consolidados_en_curso: otros!.consolidados, modalidad: { A: modalidad('A'), B: modalidad('B') }, cobros: { membresia: cobrado('membresia'), publicidad: cobrado('publicidad') }, publicidad_activa: otros!.publicidad, asistente: consultas,
  }
}

// --- Reportes ---------------------------------------------------------------------------------------------------

/** Con rango opcional sobre la fecha de creación. Los indicadores no cuentan las canceladas; el detalle sí las muestra. */
export async function reportes(desde: string | null, hasta: string | null) {
  const [todas, cot, aprobados] = await Promise.all([ordenes(base, entreFechas('o.created_at'), [desde, hasta]),
    base.una(`SELECT count(*) AS n, count(*) FILTER (WHERE estado = 'Aceptada') AS aceptadas FROM cotizaciones WHERE deleted_at IS NULL AND ${entreFechas('created_at')}`, [desde, hasta]),
    base.filas("SELECT f.id, f.razon_social, p.nombre AS plan FROM fabricantes f JOIN planes p ON p.id = f.plan_id WHERE f.estado = 'Aprobado' AND f.deleted_at IS NULL ORDER BY p.orden, f.id")])
  const vigentes = todas.filter((o) => !o.cancelada_at)
  const [cal, fase2] = await Promise.all([calificaciones(aprobados.map((f) => f.id)), indicadoresFase2(vigentes, desde, hasta)])
  return {
    indicadores: { volumen: total(vigentes, 'valor_mercaderia'), ordenes: vigentes.length, ingreso_jcb: total(vigentes, 'monto_jcb'), canceladas: todas.length - vigentes.length, conversion: pct(cot!.aceptadas, cot!.n), cotizaciones: cot!.n,
      reclamos_en_curso: todas.flatMap((o) => o.casos).filter((k) => CASO_EN_CURSO.includes(k.estado)).length },
    ordenes_por_mes: serie(vigentes), fabricantes_por_plan: [...Map.groupBy(aprobados, (f) => f.plan as string)].map(([plan, l]) => ({ plan, cantidad: l.length })),
    modalidad: { A: fase2.modalidad.A.ordenes, B: fase2.modalidad.B.ordenes }, fase2,
    top_fabricantes: aprobados.map((f) => ({ fabricante: f.razon_social as string, ...cal.get(f.id)! })).filter((f) => f.promedio !== null).sort((a, b) => b.promedio! - a.promedio! || b.entregados - a.entregados).slice(0, 5),
    detalle: todas.map((o) => ({ codigo: o.codigo, fecha: dia(o.created_at), comprador: o.comprador, comprador_id: o.comprador_id, fabricante: o.fabricante, fabricante_id: o.fabricante_id, modalidad: o.modalidad,
      valor: Number(o.valor_mercaderia), monto_jcb: Number(o.monto_jcb), total: Number(o.total_comprador), etapa: etapa(o) })),
  }
}

// --- Inicio de comprador y fabricante ---------------------------------------------------------------------------

type Empresa = Fila & { tipo: Tipo; id: number }
const planDe = async (e: Empresa) => (await base.una('SELECT * FROM planes WHERE id = $1', [e.plan_id]))!

export async function inicioComprador(r: FastifyRequest, c: Empresa) {
  const [lista, respondidas, favoritos, tasa, plan, n, sugeridos, referidos] = await Promise.all([ordenes(base, 'o.comprador_id = $1 AND o.cancelada_at IS NULL', [c.id]),
    base.filas(`${COTIZACIONES} AND q.comprador_id = $1 AND q.estado = 'Respondida' ORDER BY q.id DESC`, [c.id]), favoritosDe(c.id), tasaImpuesto(), planDe(c),
    base.una(`SELECT (SELECT count(*) FROM cotizaciones WHERE comprador_id = $1 AND deleted_at IS NULL AND estado <> 'Anulada' AND created_at >= $2) AS usadas,
      (SELECT COALESCE(sum(monto), 0) FROM anticipos WHERE comprador_id = $1 AND deleted_at IS NULL AND estado IN ('Pendiente', 'En verificación', 'Confirmado', 'Comprometido')) AS anticipos`, [c.id, `${hoy().slice(0, 7)}-01`]),
    recomendados(r, c.id, 4), resumenReferidos(c)])
  const marcados = await base.filas(`${PRODUCTOS} AND ${VISIBLE} AND p.id = ANY($1) ORDER BY p.id LIMIT 3`, [[...favoritos]])
  return {
    tipo: 'comprador', empresa: { razon_social: c.razon_social, ciudad: c.ciudad, contacto: c.contacto },
    indicadores: { cotizaciones_mes: n!.usadas, limite: plan.limite_cotizaciones_mes, plan: plan.nombre, ordenes_en_curso: lista.filter((o) => o.hito_actual < 6).length, ordenes: lista.length, por_aceptar: respondidas.length, anticipos_activos: Number(n!.anticipos) },
    compras_por_mes: serie(lista, 'total_comprador'), favoritos: marcados.map((p) => tarjeta(r, p, tasa, favoritos)), recomendados: sugeridos,
    ordenes: lista.slice(0, 4).map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, logistica: LOGISTICA[o.hito_actual], hito: o.hito_actual })),
    por_aceptar: respondidas.slice(0, 5).map((q) => ({ id: q.id, codigo: q.codigo, producto: q.producto, producto_id: q.producto_id, precio: aMonto(precioDeCotizacion(q, tasa) ?? 0), plazo_dias: q.plazo_dias })), referidos,
  }
}
export async function inicioFabricante(r: FastifyRequest, f: Empresa) {
  const mes = `${hoy().slice(0, 7)}-01`
  const [lista, solicitudes, productos, plan, calificacion, referidos] = await Promise.all([ordenes(base, 'o.fabricante_id = $1', [f.id]), base.filas(`${COTIZACIONES} AND q.fabricante_id = $1 AND q.estado = 'Solicitada' ORDER BY q.id DESC`, [f.id]),
    base.filas(`SELECT p.id, p.nombre, (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id,
        (SELECT count(*) FROM producto_vistas v WHERE v.producto_id = p.id AND v.fecha >= $2) AS vistas, (SELECT count(*) FROM cotizaciones q WHERE q.producto_id = p.id AND q.created_at >= $2 AND q.deleted_at IS NULL) AS cotizaciones
      FROM productos p WHERE p.fabricante_id = $1 AND p.deleted_at IS NULL ORDER BY vistas DESC, cotizaciones DESC, p.id`, [f.id, mes]), planDe(f), calificacionDe(f.id), resumenReferidos(f)])
  return {
    tipo: 'fabricante', empresa: { razon_social: f.razon_social, rubro: f.rubro, punto_produccion: f.punto_produccion },
    indicadores: { solicitudes: solicitudes.length, ordenes_activas: lista.filter((o) => o.hito_actual < 6).length, ordenes: lista.length, productos: productos.length, limite_productos: plan.limite_productos, plan: plan.nombre, calificacion },
    ventas_por_mes: serie(lista, 'valor_mercaderia'), mas_vistos: productos.slice(0, 4).map(({ imagen_id, ...p }) => ({ ...p, imagen: imagenDe(r, imagen_id) })),
    solicitudes: solicitudes.slice(0, 5).map((q) => ({ id: q.id, codigo: q.codigo, producto: q.producto, producto_id: q.producto_id, cantidad: q.cantidad, ciudad: q.ciudad })),
    plan: { nombre: plan.nombre, video_max_segundos: plan.video_max_segundos, nivel_recomendacion: plan.nivel_recomendacion }, referidos,
  }
}
