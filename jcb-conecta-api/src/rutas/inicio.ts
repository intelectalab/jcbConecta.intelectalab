import { base } from '../base.ts'
import { paraBase } from '../fechas.ts'
import { nivelesDe } from '../permisos.ts'
import type { creadorDeRutas } from '../ruta.ts'
import { esInterno, type Usuario } from '../usuario.ts'
import { maximo, obligatorio, texto, uno, validar } from '../validar.ts'

/** Menú del rol, contadores y campana de avisos. */
export function rutasInicio({ privada }: ReturnType<typeof creadorDeRutas>): void {
  privada('menu', async ({ usuario }) => {
    const niveles = await nivelesDe(usuario)
    const filas = await base.filas(`SELECT rm.seccion, m.clave, COALESCE(NULLIF(rm.titulo, ''), m.nombre) AS titulo, m.ruta, m.icono
      FROM rol_modulo rm JOIN modulos m ON m.id = rm.modulo_id WHERE rm.rol_id = $1 AND m.activo AND m.clave = ANY($2)
      ORDER BY rm.orden_seccion NULLS FIRST, rm.orden NULLS FIRST`, [usuario.rol?.id ?? 0, [...niveles.keys()]])
    const secciones = new Map<string, object[]>()
    for (const { seccion, ...item } of filas) secciones.set(seccion, [...(secciones.get(seccion) ?? []), item])
    return { secciones: [...secciones].map(([seccion, items]) => ({ seccion, items })), inicio: filas[0]?.ruta ?? null }
  })

  privada('menu.contadores', async ({ usuario }) => contadores(usuario))

  privada('notificaciones.index', async ({ usuario }) => {
    const [n, items] = await Promise.all([
      base.una('SELECT count(*) AS n FROM notificaciones WHERE user_id = $1 AND leida_at IS NULL', [usuario.id]),
      base.filas('SELECT id, texto, enlace, leida_at, created_at FROM notificaciones WHERE user_id = $1 ORDER BY id DESC LIMIT 50', [usuario.id]),
    ])
    return { no_leidas: n!.n, items }
  })
  privada('notificaciones.leer-todas', async ({ usuario }) => {
    await base.ejecutar('UPDATE notificaciones SET leida_at = $2, updated_at = $2 WHERE user_id = $1 AND leida_at IS NULL', [usuario.id, paraBase()])
    return { message: 'Notificaciones marcadas como leídas.' }
  })
  // APP-7: el teléfono queda ligado a la sesión; si ya era de otra cuenta, pasa a la actual.
  privada('notificaciones.dispositivo', async ({ r, usuario, token }) => {
    const d = await validar(r.body, { token_push: [obligatorio, texto, maximo(255)], plataforma: [obligatorio, uno(['android', 'ios'])] })
    await base.ejecutar(`INSERT INTO dispositivos (user_id, token_acceso_id, token_push, plataforma, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $5)
      ON CONFLICT (token_push) DO UPDATE SET user_id = excluded.user_id, token_acceso_id = excluded.token_acceso_id, plataforma = excluded.plataforma, updated_at = excluded.updated_at`,
    [usuario.id, token.id, d.token_push, d.plataforma, paraBase()])
    return { message: 'Notificaciones activadas en este teléfono.' }
  })
}

/** Lo que espera una acción del usuario en cada módulo. Cada regla es la misma que usa la pantalla del módulo. */
const DE_COMPRADOR: Record<string, string> = {
  carrito: 'SELECT count(*) FROM carrito_items WHERE comprador_id = $1',
  mis_cotizaciones: "SELECT count(*) FROM cotizaciones WHERE comprador_id = $1 AND estado = 'Respondida' AND deleted_at IS NULL",
  ayuda: "SELECT count(*) FROM tickets WHERE empresa_type = 'comprador' AND empresa_id = $1 AND estado = 'Respondido' AND deleted_at IS NULL",
}
const DE_FABRICANTE: Record<string, string> = {
  solicitudes: "SELECT count(*) FROM cotizaciones WHERE fabricante_id = $1 AND estado = 'Solicitada' AND deleted_at IS NULL",
  ayuda: "SELECT count(*) FROM tickets WHERE empresa_type = 'fabricante' AND empresa_id = $1 AND estado = 'Respondido' AND deleted_at IS NULL",
}
const DE_JCB: Record<string, string> = {
  cotizaciones: "SELECT count(*) FROM cotizaciones WHERE estado = 'Solicitada' AND deleted_at IS NULL",
  advance: `SELECT (SELECT count(*) FROM anticipos WHERE estado IN ('Pendiente', 'En verificación') AND deleted_at IS NULL)
    + (SELECT count(*) FROM ordenes WHERE cancelada_at IS NULL AND saldo_registrado_at IS NOT NULL AND saldo_pagado_at IS NULL AND deleted_at IS NULL)`,
  recepcion: 'SELECT count(*) FROM ordenes WHERE hito_actual = 4 AND deleted_at IS NULL',
  chat_revision: `SELECT (SELECT count(*) FROM chat_mensajes WHERE estado = 'Pendiente' AND deleted_at IS NULL) + (SELECT count(*) FROM chat_apelaciones WHERE estado = 'Pendiente')`,
  catalogo_moderacion: "SELECT count(*) FROM productos WHERE estado = 'En revisión' AND deleted_at IS NULL",
  evaluacion: "SELECT count(*) FROM fabricantes WHERE estado = 'En revisión' AND deleted_at IS NULL",
  membresias: "SELECT count(*) FROM cobros WHERE concepto = 'membresia' AND estado = 'Pendiente' AND deleted_at IS NULL",
  publicidad: "SELECT count(*) FROM contrataciones_publicidad WHERE estado = 'Solicitado' AND deleted_at IS NULL",
  asistente: 'SELECT count(*) FROM consultas_asistente WHERE created_at >= $1 AND ticket_id IS NULL AND (conocimiento_id IS NULL OR util = false)',
  whatsapp: "SELECT count(*) FROM mensajes_whatsapp WHERE estado = 'Fallido' AND created_at >= $1",
  referidos: "SELECT count(*) FROM referidos WHERE estado IN ('Registrado', 'En evaluación') AND deleted_at IS NULL",
  ayuda: "SELECT count(*) FROM tickets WHERE estado = 'Abierto' AND deleted_at IS NULL",
}

async function contadores(u: Usuario): Promise<Record<string, number> | []> {
  const niveles = await nivelesDe(u)
  const reglas = u.empresa?.tipo === 'comprador' ? DE_COMPRADOR : u.empresa ? DE_FABRICANTE : esInterno(u) ? DE_JCB : {}
  const suyas = Object.entries(reglas).filter(([modulo]) => niveles.has(modulo))
  if (!suyas.length) return []
  const semana = paraBase(new Date(Date.now() - 7 * 86_400_000))
  // Una sola consulta: el menú se pide en cada pantalla.
  const parametro = u.empresa ? u.empresa.id : semana
  const tipo = u.empresa ? 'bigint' : 'timestamp'
  const f = await base.una(`SELECT $1::${tipo} IS NULL AS _, ${suyas.map(([m, sql]) => `(${sql.replaceAll('$1', `$1::${tipo}`)}) AS ${m}`).join(', ')}`, [parametro])
  const conAlgo = suyas.map(([m]) => [m, Number(f![m])] as const).filter(([, n]) => n > 0)
  return conAlgo.length ? Object.fromEntries(conAlgo) : []
}
