import contrato from './contrato.json' with { type: 'json' }
import { base } from './base.ts'
import { ErrorApi } from './errores.ts'
import type { Usuario } from './usuario.ts'

export type Nivel = 'ver' | 'editar' | 'aprobar'
export const NIVELES: Nivel[] = ['ver', 'editar', 'aprobar']
/** Un fabricante aún no aprobado solo completa su expediente (E3). */
const MODULOS_SIN_APROBAR = ['verificacion', 'cuenta']

export interface RutaContrato { nombre: string; metodo: string; ruta: string; permiso: string | string[] | null; nivel: Nivel }
export const RUTAS = new Map((contrato.rutas as RutaContrato[]).map((r) => [r.nombre, r]))

/** Módulos que el usuario puede usar, con su nivel. El Administrador siempre aprueba. */
export async function nivelesDe(u: Usuario): Promise<Map<string, Nivel>> {
  if (u.niveles) return u.niveles
  const filas = await base.filas<{ clave: string; nivel: Nivel | null }>(
    'SELECT m.clave, rm.nivel FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id WHERE rm.rol_id = $1 AND m.activo', [u.rol?.id ?? 0])
  const limitado = u.empresa?.tipo === 'fabricante' && u.empresa.estado !== 'Aprobado'
  u.niveles = new Map(filas.filter((f) => !limitado || MODULOS_SIN_APROBAR.includes(f.clave))
    .map((f) => [f.clave, u.rol?.clave === 'administrador' ? 'aprobar' : (f.nivel ?? 'editar')]))
  return u.niveles
}

const alcanza = (tiene: Nivel | undefined, pide: Nivel) => tiene !== undefined && NIVELES.indexOf(tiene) >= NIVELES.indexOf(pide)

/** ¿Puede usar el módulo con al menos ese nivel? Los niveles se leen al entrar a la ruta. */
export function puede(u: Usuario, modulo: string, nivel: Nivel = 'ver'): boolean {
  if (!u.niveles) throw new Error('Los permisos de la persona no se leyeron.')
  return alcanza(u.niveles.get(modulo), nivel)
}

/** Aplica el permiso declarado de la ruta. Una ruta sin declarar se rechaza. */
export async function exigirPermiso(ruta: RutaContrato, u: Usuario | undefined): Promise<void> {
  if (ruta.permiso === null) throw new ErrorApi(403, 'Ruta no declarada en permisos.')
  if (ruta.permiso === 'publica') return
  if (ruta.permiso === 'autenticado') { if (u) await nivelesDe(u); return }
  const modulos = [ruta.permiso].flat()
  const niveles = u ? await nivelesDe(u) : new Map<string, Nivel>()
  if (modulos.some((m) => alcanza(niveles.get(m), ruta.nivel))) return
  throw new ErrorApi(403, modulos.some((m) => niveles.has(m))
    ? (ruta.nivel === 'aprobar' ? 'Esta acción requiere el nivel «Aprobar» en este módulo.' : 'Tu nivel en este módulo es solo de consulta.')
    : 'No tienes permiso para realizar esta acción.')
}
