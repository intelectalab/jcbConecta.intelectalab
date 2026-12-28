import type { FastifyRequest } from 'fastify'
import { base, parecido, transaccion, type Base, type Fila } from './base.ts'
import { anotar } from './bitacora.ts'
import { ErrorApi, errorValidacion } from './errores.ts'
import { paraBase } from './fechas.ts'
import { paginar } from './paginar.ts'
import { puede, type Nivel } from './permisos.ts'
import type { Contexto } from './ruta.ts'
import type { Usuario } from './usuario.ts'

/**
 * Papelera y borrado lógico en cascada (regla 3): los hijos se borran con la misma fecha del padre, y al restaurarlo vuelven solo los
 * que se borraron con esa fecha.
 */
type Hijo = [tabla: string, condicion: string, conAutor: boolean]
const deEmpresa = (tipo: string): Hijo[] => [['empresa_documentos', `documentable_type = '${tipo}' AND documentable_id = $1`, true], ['users', `${tipo}_id = $1`, true]]
const HIJOS: Record<string, Hijo[]> = {
  compradores: [...deEmpresa('comprador'), ['direcciones_entrega', 'comprador_id = $1', true]], fabricantes: [...deEmpresa('fabricante'), ['fabricante_evaluaciones', 'fabricante_id = $1', false]],
  productos: [['producto_imagenes', 'producto_id = $1', false], ['producto_variantes', 'producto_id = $1', false]],
}
export async function borrarConHijos(tx: Base, tabla: keyof typeof HIJOS | 'users', id: number): Promise<void> {
  const ahora = paraBase()
  await tx.ejecutar(`UPDATE ${tabla} SET deleted_at = $2, updated_at = $2 WHERE id = $1`, [id, ahora])
  for (const [hija, condicion] of HIJOS[tabla] ?? []) await tx.ejecutar(`UPDATE ${hija} SET deleted_at = $2, updated_at = $2 WHERE ${condicion} AND deleted_at IS NULL`, [id, ahora])
}

interface Entidad { etiqueta: string; modulo: string; tabla: string; clase: string; titulo: string; detalle?: string; buscar?: string; con?: string; autor: boolean; motivo?: (tx: Base, f: Fila) => Promise<string | null> }
const hay = async (tx: Base, sql: string, valores: unknown[]) => Boolean(await tx.una(`${sql} LIMIT 1`, valores))
const DE_PRODUCTO = 'LEFT JOIN productos p ON p.id = t.producto_id'
const sinProducto = async (tx: Base, f: Fila) => !(await hay(tx, 'SELECT 1 FROM productos WHERE id = $1 AND deleted_at IS NULL', [f.producto_id]))
const MAX_IMAGENES = 4
/** Entidades que aparecen en la papelera. «modulo» es el permiso que se exige; «motivo» impide restaurar con ese mensaje (E33). */
const ENTIDADES: Record<string, Entidad> = {
  compradores: { etiqueta: 'Compradores', modulo: 'compradores', tabla: 'compradores', clase: 'Comprador', titulo: 't.razon_social', detalle: 't.rif', autor: true },
  fabricantes: { etiqueta: 'Fabricantes', modulo: 'fabricantes', tabla: 'fabricantes', clase: 'Fabricante', titulo: 't.razon_social', detalle: 't.ruc', autor: true },
  cupones: { etiqueta: 'Cupones', modulo: 'membresias', tabla: 'cupones', clase: 'Cupon', titulo: 't.codigo', detalle: 't.descripcion', autor: true },
  conocimiento: { etiqueta: 'Respuestas del asistente', modulo: 'asistente', tabla: 'conocimiento', clase: 'Conocimiento', titulo: 't.pregunta', autor: true },
  usuarios: { etiqueta: 'Usuarios', modulo: 'equipo', tabla: 'users', clase: 'User', titulo: 't.name', detalle: 't.email', autor: true,
    motivo: async (tx, f) => {
      for (const [tipo, tabla, pantalla] of [['comprador', 'compradores', 'Compradores'], ['fabricante', 'fabricantes', 'Fabricantes']]) {
        if (f[`${tipo}_id`] && await hay(tx, `SELECT 1 FROM ${tabla} WHERE id = $1 AND deleted_at IS NOT NULL`, [f[`${tipo}_id`]])) return `Su empresa está eliminada: restaura el ${tipo} en «${pantalla}» y vuelve con sus usuarios.`
      }
      return null
    } },
  productos: { etiqueta: 'Productos', modulo: 'catalogo_moderacion', tabla: 'productos', clase: 'Producto', titulo: 't.nombre', autor: true },
  fotos_producto: { etiqueta: 'Fotos de productos', modulo: 'catalogo_moderacion', tabla: 'producto_imagenes', clase: 'ProductoImagen', titulo: "concat('Foto ', t.orden, ' de «', p.nombre, '»')", buscar: 'p.nombre', con: DE_PRODUCTO, autor: false,
    motivo: async (tx, f) => {
      if (await sinProducto(tx, f)) return 'Restaura primero el producto.'
      return (await tx.una('SELECT count(*) AS n FROM producto_imagenes WHERE producto_id = $1 AND deleted_at IS NULL', [f.producto_id]))!.n >= MAX_IMAGENES ? `El producto ya tiene ${MAX_IMAGENES} fotos. Quita una antes de restaurar esta.` : null
    } },
  variantes_producto: { etiqueta: 'Variantes de productos', modulo: 'catalogo_moderacion', tabla: 'producto_variantes', clase: 'ProductoVariante', titulo: "concat(t.color, ' / ', t.talla, ' de «', p.nombre, '»')", buscar: 'p.nombre', con: DE_PRODUCTO, autor: false,
    motivo: async (tx, f) => (await sinProducto(tx, f) ? 'Restaura primero el producto.'
      : await hay(tx, 'SELECT 1 FROM producto_variantes WHERE producto_id = $1 AND color = $2 AND talla = $3 AND deleted_at IS NULL', [f.producto_id, f.color, f.talla]) ? `El producto ya tiene la variante ${f.color} / ${f.talla}.` : null) },
  documentos_empresa: { etiqueta: 'Documentos de empresas', modulo: 'fabricantes', tabla: 'empresa_documentos', clase: 'EmpresaDocumento', titulo: "concat(d.nombre, ': ', t.nombre_original)", detalle: 'COALESCE(c.razon_social, f.razon_social)', buscar: 't.nombre_original', autor: true,
    con: `LEFT JOIN tipos_documento d ON d.id = t.tipo_documento_id LEFT JOIN compradores c ON t.documentable_type = 'comprador' AND c.id = t.documentable_id LEFT JOIN fabricantes f ON t.documentable_type = 'fabricante' AND f.id = t.documentable_id`,
    motivo: async (tx, f) => (!(await hay(tx, `SELECT 1 FROM ${f.documentable_type === 'comprador' ? 'compradores' : 'fabricantes'} WHERE id = $1 AND deleted_at IS NULL`, [f.documentable_id])) ? 'Restaura primero la empresa.'
      : await hay(tx, 'SELECT 1 FROM empresa_documentos WHERE documentable_type = $1 AND documentable_id = $2 AND tipo_documento_id = $3 AND deleted_at IS NULL', [f.documentable_type, f.documentable_id, f.tipo_documento_id]) ? 'La empresa ya tiene un documento vigente de este tipo.' : null) },
  feriados: { etiqueta: 'Feriados', modulo: 'configuracion', tabla: 'feriados', clase: 'Feriado', titulo: "concat(to_char(t.fecha, 'DD/MM/YYYY'), ' · ', t.descripcion)", buscar: 't.descripcion', autor: true,
    motivo: async (tx, f) => (await hay(tx, 'SELECT 1 FROM feriados WHERE fecha = $1 AND deleted_at IS NULL', [f.fecha]) ? 'Ya hay un feriado vigente en esa fecha.' : null) },
}
/** Las que la persona puede ver, según el módulo de cada una. */
export const entidadesDe = (u: Usuario) => Object.entries(ENTIDADES).filter(([, e]) => puede(u, e.modulo)).map(([clave, e]) => ({ clave, etiqueta: e.etiqueta }))
function entidad(u: Usuario, clave: string, nivel: Nivel = 'ver'): Entidad {
  const e = Object.hasOwn(ENTIDADES, clave) ? ENTIDADES[clave] : undefined
  if (!e) throw new ErrorApi(404, 'La entidad no existe en la papelera.')
  if (!puede(u, e.modulo)) throw new ErrorApi(403, 'No tienes permiso para ver esta parte de la papelera.')
  if (!puede(u, e.modulo, nivel)) throw new ErrorApi(403, `Tu nivel en ${e.etiqueta} es solo de consulta.`)
  return e
}
export function listarPapelera(r: FastifyRequest, u: Usuario, clave: string, q: string | null) {
  const e = entidad(u, clave)
  return paginar(r, 20, `t.id, ${e.titulo} AS titulo, ${e.detalle ?? 'NULL'} AS detalle, t.deleted_at AS borrado_at`,
    `FROM ${e.tabla} t ${e.con ?? ''} WHERE t.deleted_at IS NOT NULL AND ($1::text IS NULL OR ${parecido(e.buscar ?? e.titulo, 1)})`, 't.deleted_at DESC, t.id', [q ? `%${q}%` : null])
}
export async function restaurar(c: Contexto, clave: string, id: number): Promise<void> {
  const e = entidad(c.usuario, clave, 'editar')
  await transaccion(async (tx) => {
    const f = await tx.una(`SELECT * FROM ${e.tabla} WHERE id = $1 AND deleted_at IS NOT NULL FOR UPDATE`, [id])
    if (!f) throw new ErrorApi(404, 'El registro no existe.')
    const motivo = await e.motivo?.(tx, f)
    if (motivo) throw errorValidacion({ id: motivo })
    // Una foto cuyo lugar ya ocupó otra vuelve al final.
    if (clave === 'fotos_producto') {
      await tx.ejecutar(`UPDATE producto_imagenes i SET orden = (SELECT max(orden) + 1 FROM producto_imagenes WHERE producto_id = i.producto_id AND deleted_at IS NULL)
        WHERE i.id = $1 AND EXISTS (SELECT 1 FROM producto_imagenes v WHERE v.producto_id = i.producto_id AND v.orden = i.orden AND v.deleted_at IS NULL)`, [id])
    }
    const vuelve = (conAutor: boolean) => `deleted_at = NULL, updated_at = $2${conAutor ? ', updated_by = $3' : ''}`
    const valores = (conAutor: boolean) => [id, paraBase(), ...(conAutor ? [c.usuario.id] : [])]
    for (const [hija, condicion, autor] of HIJOS[e.tabla] ?? []) {
      await tx.ejecutar(`UPDATE ${hija} SET ${vuelve(autor)} WHERE ${condicion} AND deleted_at = (SELECT deleted_at FROM ${e.tabla} WHERE id = $1)`, valores(autor))
    }
    await tx.ejecutar(`UPDATE ${e.tabla} SET ${vuelve(e.autor)} WHERE id = $1`, valores(e.autor))
    const { titulo } = (await tx.una(`SELECT ${e.titulo} AS titulo FROM ${e.tabla} t ${e.con ?? ''} WHERE t.id = $1`, [id]))!
    await anotar(tx, c, `Restauró de la papelera: ${e.etiqueta} «${titulo}»`, 'Papelera', [e.clase, id])
  })
}
