import { base, grupo, insertar, transaccion } from './base.ts'
import { registrar } from './bitacora.ts'
import { crearHuella } from './cifrado.ts'
import { faltasDeClave } from './validar.ts'

/** Crea el primer administrador con ADMIN_INICIAL_CORREO, ADMIN_INICIAL_PASSWORD y ADMIN_INICIAL_NOMBRE. No cambia a uno que ya existe. */
export async function crearAdmin(correo = '', clave = '', nombre = 'Administrador JCB'): Promise<void> {
  if (!/^[^\s@]+@[^\s@]+$/.test(correo) || !clave) throw new Error('Define ADMIN_INICIAL_CORREO y ADMIN_INICIAL_PASSWORD.')
  if (faltasDeClave(clave).length) throw new Error('La contraseña no cumple las reglas: 10 caracteres o más, con letras, números y un símbolo.')
  if (await base.una('SELECT 1 FROM users WHERE email = $1', [correo])) throw new Error('Ya existe una cuenta con ese correo.')
  const huella = await crearHuella(clave)
  await transaccion(async (tx) => {
    const id = await insertar(tx, 'users', { name: nombre, email: correo, password: huella, rol_id: (await tx.una("SELECT id FROM roles WHERE clave = 'administrador'"))!.id, activo: true })
    await registrar(tx, { accion: `Creó el administrador inicial ${correo}`, modulo: 'Equipo', ip: '127.0.0.1', entidad: ['User', id] })
  })
}

if (import.meta.main) {
  const e = process.env
  try {
    await crearAdmin(e.ADMIN_INICIAL_CORREO, e.ADMIN_INICIAL_PASSWORD, e.ADMIN_INICIAL_NOMBRE)
    console.info('Administrador listo.')
  } catch (x) {
    console.error((x as Error).message)
    process.exitCode = 1
  }
  await grupo.end()
}
