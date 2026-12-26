import { base, type Base } from './base.ts'
import { config } from './config.ts'
import type { Nivel } from './permisos.ts'

export interface Empresa { tipo: 'comprador' | 'fabricante'; id: number; razon_social: string; estado: string }
export interface Rol { id: number; clave: string; nombre: string; tipo: string }
export interface Usuario {
  id: number; name: string; email: string; password: string; activo: boolean
  two_factor_secret: string | null; two_factor_confirmado_at: string | null; two_factor_ultimo_paso: number | null
  whatsapp: string | null; whatsapp_aceptado_at: string | null
  rol: Rol | null; empresa: Empresa | null
  niveles?: Map<string, Nivel>
}

const CONSULTA = `SELECT u.id, u.name, u.email, u.password, u.activo, u.two_factor_secret, u.two_factor_confirmado_at, u.two_factor_ultimo_paso,
    u.whatsapp, u.whatsapp_aceptado_at,
    CASE WHEN r.id IS NOT NULL THEN json_build_object('id', r.id, 'clave', r.clave, 'nombre', r.nombre, 'tipo', r.tipo) END AS rol,
    CASE WHEN c.id IS NOT NULL THEN json_build_object('tipo', 'comprador', 'id', c.id, 'razon_social', c.razon_social, 'estado', c.estado)
         WHEN u.comprador_id IS NULL AND f.id IS NOT NULL THEN json_build_object('tipo', 'fabricante', 'id', f.id, 'razon_social', f.razon_social, 'estado', f.estado)
    END AS empresa
  FROM users u LEFT JOIN roles r ON r.id = u.rol_id
  LEFT JOIN compradores c ON c.id = u.comprador_id AND c.deleted_at IS NULL
  LEFT JOIN fabricantes f ON f.id = u.fabricante_id AND f.deleted_at IS NULL
  WHERE u.deleted_at IS NULL AND `

export const usuarioPorId = (id: number, tx: Base = base) => tx.una<Usuario>(`${CONSULTA} u.id = $1`, [id])
/** La columna no distingue mayúsculas: «Ana@x.pe» y «ana@x.pe» son la misma cuenta. */
export const usuarioPorCorreo = (correo: string, tx: Base = base) => tx.una<Usuario>(`${CONSULTA} u.email = $1`, [correo])

export const esInterno = (u: Usuario) => u.rol?.tipo === 'interno'
export const esAdministrador = (u: Usuario) => u.rol?.clave === 'administrador'
/** D-24: cuenta de prueba compartida, listada en DOS_PASOS_EXCEPTUADOS. */
export const exceptuado = (u: Usuario) => config.seguridad.dosPasosExceptuados.includes(u.email.toLowerCase())
export const dosPasosObligatorio = (u: Usuario) => esInterno(u) && !exceptuado(u)
export const requiereDosPasos = (u: Usuario) => !exceptuado(u) && (esInterno(u) || u.two_factor_confirmado_at !== null)
