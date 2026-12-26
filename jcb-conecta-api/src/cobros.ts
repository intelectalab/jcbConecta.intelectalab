import { ajustes } from './ajustes.ts'
import { adjuntar, type Guardar } from './archivos.ts'
import { actualizar, base, insertar, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { aEntero, aMonto, centavos, cociente, dolares, porciento, sinImpuesto } from './dinero.ts'
import { empresa, type Tipo } from './empresas.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { hoy, paraBase } from './fechas.ts'
import type { Archivo } from './formulario.ts'
import { exigirOperacionNueva } from './ordenes.ts'
import { puede } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import { bloquear, codigo } from './secuencias.ts'
import type { Usuario } from './usuario.ts'

/**
 * Cobros por transferencia con voucher (F2-5, D-6), comunes a la membresía y a la publicidad.
 * Montos en US$ sin impuesto (regla 7). En soles se usa el último tipo de cambio registrado (P-44, D-8).
 */
export const MONEDAS = ['USD', 'PEN']
/** Datos bancarios de JCB para pagar por transferencia; vacío hasta que JCB los entregue. */
export const datosPago = () => process.env.PAGO_INSTRUCCIONES || null
export type EmpresaPaga = Fila & { id: number; tipo: Tipo }
export const empresaDe = async (c: Fila, tx: Base = base, bloquear = false): Promise<EmpresaPaga> => ({ ...await empresa(c.empresa_type, c.empresa_id, tx, bloquear), id: c.empresa_id, tipo: c.empresa_type })

export async function presentarPlanes(tipo: Tipo | null, id: number | null = null): Promise<Fila[]> {
  const [filas, a] = await Promise.all([base.filas(`SELECT id, tipo, nombre, precio_mensual, precio_incluye_impuesto, moneda, limite_cotizaciones_mes, limite_productos, video_max_segundos, nivel_recomendacion, recomendaciones, capacidad_mensual, descripcion
    FROM planes WHERE ($1::text IS NULL OR tipo = $1) AND ($2::bigint IS NULL OR id = $2) ORDER BY orden, id`, [tipo, id]), ajustes()])
  return filas.map((p) => ({ precio_sin_impuesto: sinImpuesto(p.precio_mensual, p.precio_incluye_impuesto, a.decimal('impuesto_tasa', '0')), ...p }))
}

const EN_USO = "k.deleted_at IS NULL AND k.estado IN ('Pendiente', 'Aprobado')"
/** Empresas distintas que usaron el cupón. */
export const USOS_CUPON = `(SELECT count(*) FROM cobros k WHERE k.cupon_id = c.id AND ${EN_USO}) AS usos, (SELECT count(DISTINCT k.empresa_type || '-' || k.empresa_id) FROM cobros k WHERE k.cupon_id = c.id AND ${EN_USO}) AS empresas,
  EXISTS (SELECT 1 FROM cobros k WHERE k.cupon_id = c.id AND k.deleted_at IS NULL) AS usado`
/** Cupón válido para la empresa (D-9) o error con el motivo. Con `tx`, el cupón queda bloqueado: no supera su número de usos. */
export async function cuponValido(e: EmpresaPaga, texto: string, tx?: Base): Promise<Fila> {
  const b = tx ?? base
  const cod = texto.trim().toUpperCase()
  if (tx) await tx.una('SELECT id FROM cupones WHERE codigo = $1 FOR UPDATE', [cod])
  const c = await b.una(`SELECT c.*, ${USOS_CUPON}, EXISTS (SELECT 1 FROM cobros k WHERE k.cupon_id = c.id AND ${EN_USO} AND k.empresa_type = $2 AND k.empresa_id = $3) AS suyo FROM cupones c WHERE c.codigo = $1 AND c.deleted_at IS NULL`, [cod, e.tipo, e.id])
  const error = !c?.activo ? 'El cupón no existe o no está activo.'
    : (c.desde && c.desde > hoy()) || (c.hasta && c.hasta < hoy()) ? 'El cupón no está vigente.'
      : c.aplica_a !== 'ambos' && c.aplica_a !== e.tipo ? 'El cupón no aplica a tu tipo de cuenta.'
        : c.suyo && !c.todos_los_cobros ? 'Ya usaste este cupón.'
          : !c.suyo && c.usos_maximos !== null && c.empresas >= c.usos_maximos ? 'El cupón ya alcanzó su número de usos.' : null
  if (error) throw errorValidacion({ cupon: error })
  return c!
}

export const tipoCambio = async (tx: Base = base): Promise<{ valor: number; fecha: string } | null> => {
  const t = await tx.una('SELECT valor, fecha FROM tipos_cambio WHERE fecha <= $1 ORDER BY fecha DESC LIMIT 1', [hoy()])
  return t ? { valor: Number(t.valor), fecha: t.fecha } : null
}
/** Montos del pago: precio, descuento del cupón, monto en US$ y, si es en soles, el tipo de cambio y el monto en soles. */
export async function calcularCobro(precio: number, cupon: Fila | null, moneda: string, tx: Base = base) {
  const descuento = cupon ? porciento(precio, cupon.porcentaje) : 0
  const monto = precio - descuento
  const tc = moneda === 'PEN' ? await tipoCambio(tx) : null
  if (moneda === 'PEN' && !tc) throw errorValidacion({ moneda: 'Por ahora solo se puede pagar en dólares.' })
  return { precio: aMonto(precio), descuento: aMonto(descuento), monto: aMonto(monto), moneda, tipo_cambio: tc?.valor ?? null, monto_moneda: tc ? cociente(BigInt(monto) * aEntero(tc.valor), 1_000_000, 2) : aMonto(monto),
    cupon: cupon ? { codigo: cupon.codigo, porcentaje: Number(cupon.porcentaje), descripcion: cupon.descripcion } : null }
}

export interface Pago { referencia: string; fecha_pago?: string | null; comprobante: Archivo }
/** Registra el cobro Pendiente con su voucher. Dos registros a la vez no pasan con el mismo número de operación (E71). */
export async function crearCobro(tx: Base, guardar: Guardar, e: EmpresaPaga, datos: Fila, pago: Pago, usuarioId: number): Promise<{ id: number; codigo: string }> {
  await bloquear(tx, 'AN')
  const clave = await exigirOperacionNueva(tx, pago.referencia)
  const cod = await codigo(tx, 'CB')
  const id = await insertar(tx, 'cobros', { ...datos, codigo: cod, empresa_type: e.tipo, empresa_id: e.id, medio: 'transferencia', estado: 'Pendiente', referencia: pago.referencia, referencia_clave: clave, fecha_pago: pago.fecha_pago ?? hoy(),
    ...await adjuntar(guardar, pago.comprobante, `cobros/${e.tipo}-${e.id}`, 'comprobante'), solicitado_por: usuarioId })
  return { id, codigo: cod }
}
/** «US$ 49.00» o «S/ 183.75 (US$ 49.00)». */
export const textoMonto = (m: { moneda: string; monto: number; monto_moneda: number }) =>
  (m.moneda === 'PEN' ? `S/ ${dolares(centavos(m.monto_moneda)).slice(4)} (${dolares(centavos(m.monto))})` : dolares(centavos(m.monto)))

export async function cobro(id: number): Promise<Fila> {
  const c = await base.una('SELECT * FROM cobros WHERE id = $1 AND deleted_at IS NULL', [id])
  if (!c) throw new ErrorApi(404, 'El registro no existe.')
  return c
}
/** El cobro bloqueado, si aún no se resolvió. */
export async function cobroPendiente(tx: Base, id: number): Promise<Fila> {
  const c = (await tx.una('SELECT * FROM cobros WHERE id = $1 FOR UPDATE', [id]))!
  if (c.estado !== 'Pendiente') throw errorValidacion({ cobro: `El cobro ${c.codigo} ya fue resuelto.` })
  return c
}
export const resolverCobro = (tx: Base, id: number, estado: string, nota: string | null, usuarioId: number, mas: Fila = {}) => actualizar(tx, 'cobros', id, { estado, nota, resuelto_por: usuarioId, resuelto_at: paraBase(), ...mas })
/** La empresa anula su cobro mientras está Pendiente: libera el cupón (D-9). */
export async function anularCobro(c: Contexto, cobro: Fila): Promise<void> {
  await transaccion(async (tx) => {
    await cobroPendiente(tx, cobro.id)
    await resolverCobro(tx, cobro.id, 'Anulado', 'Anulado por la empresa', c.usuario.id)
    await anotar(tx, c, `Anuló el cobro ${cobro.codigo}`, cobro.concepto === 'membresia' ? 'Membresías' : 'Publicidad', ['Cobro', cobro.id])
  })
}
/** Ve el voucher la empresa dueña o JCB con acceso a Membresías (o a Publicidad, si es de publicidad). */
export const puedeVerCobro = (u: Usuario, c: Fila) => (u.empresa ? u.empresa.tipo === c.empresa_type && u.empresa.id === c.empresa_id : puede(u, c.concepto === 'membresia' ? 'membresias' : 'publicidad'))

/** Cobros con los datos que muestran las pantallas. La condición sale del código. */
export async function presentarCobros(condicion: string, valores: unknown[] = []): Promise<Fila[]> {
  const filas = await base.filas(`SELECT c.*, COALESCE(k.razon_social, f.razon_social) AS empresa, p.nombre AS plan, pa.nombre AS plan_actual, cu.codigo AS cupon, u.name AS resuelto
    FROM cobros c LEFT JOIN compradores k ON c.empresa_type = 'comprador' AND k.id = c.empresa_id AND k.deleted_at IS NULL LEFT JOIN fabricantes f ON c.empresa_type = 'fabricante' AND f.id = c.empresa_id AND f.deleted_at IS NULL
    LEFT JOIN planes p ON p.id = c.plan_id LEFT JOIN planes pa ON pa.id = c.plan_actual_id LEFT JOIN cupones cu ON cu.id = c.cupon_id LEFT JOIN users u ON u.id = c.resuelto_por AND u.deleted_at IS NULL
    WHERE c.deleted_at IS NULL AND ${condicion}`, valores)
  return filas.map((c) => ({
    id: c.id, codigo: c.codigo, concepto: c.concepto, empresa: c.empresa, tipo: c.empresa_type === 'comprador' ? 'Comprador' : 'Fabricante', plan: c.plan, plan_actual: c.plan_actual, meses: c.meses, precio: Number(c.precio), descuento: Number(c.descuento),
    monto: Number(c.monto), cupon: c.cupon, moneda: c.moneda, tipo_cambio: c.tipo_cambio === null ? null : Number(c.tipo_cambio), monto_moneda: Number(c.monto_moneda), medio: c.medio, estado: c.estado, referencia: c.referencia, fecha_pago: c.fecha_pago,
    comprobante: c.comprobante_ruta !== null, nota: c.nota, vigente_desde: c.vigente_desde, vigente_hasta: c.vigente_hasta, fecha: c.created_at, resuelto_at: c.resuelto_at, resuelto_por: c.resuelto,
  }))
}
