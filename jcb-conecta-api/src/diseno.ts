import { conArchivos, reglasLogo } from './archivos.ts'
import { base, transaccion } from './base.ts'
import { anotar } from './bitacora.ts'
import { ErrorApi } from './errores.ts'
import { paraBase } from './fechas.ts'
import type { Archivo } from './formulario.ts'
import type { Contexto } from './ruta.ts'
import { esAdministrador } from './usuario.ts'
import { booleano, formato, si, uno, validar } from './validar.ts'

/** Diseño de la web para todas las personas (D-52). Lo que no se elige queda en null y sale del acento y la base. */
const COLORES = ['acento', 'base', 'lateral', 'boton', 'fondo'] as const
const LISTAS = { esquinas: ['rectas', 'suaves', 'redondeadas'], letra: ['compacta', 'normal', 'grande'] } as const
const HEX = /^#[0-9a-f]{6}$/i
const FORMATO = 'El color debe tener la forma #1b2430.'

export async function disenoVigente() {
  const d = await base.una('SELECT version, opciones, logo_ruta FROM diseno')
  return {
    version: (d?.version ?? 0) as number,
    ...Object.fromEntries([...COLORES, ...Object.keys(LISTAS)].map((k) => [k, d?.opciones[k] ?? null])),
    quitar_fondo: (d?.opciones.quitar_fondo ?? true) as boolean,
    // La versión en la dirección permite guardarlo en el navegador: un logo nuevo tiene otra dirección.
    logo: d?.logo_ruta ? `/publico/diseno/logo?v=${d.version}` : null,
  }
}
export const logoVigente = async () => (await base.una('SELECT logo_ruta FROM diseno'))?.logo_ruta as string | undefined

export function exigirDisenador(c: Contexto): void {
  if (!esAdministrador(c.usuario)) throw new ErrorApi(403, 'Solo un administrador puede cambiar el diseño.')
}

/** Reemplaza el diseño completo. «logo» trae uno nuevo; «mantener_logo» deja el actual; sin ninguno, vuelve el de JCB. */
export async function guardarDiseno(c: Contexto, cuerpo: unknown): Promise<void> {
  const d = await validar(cuerpo, {
    ...Object.fromEntries(COLORES.map((k) => [k, [formato(HEX)]])), ...Object.fromEntries(Object.entries(LISTAS).map(([k, v]) => [k, [uno(v)]])),
    quitar_fondo: [booleano], mantener_logo: [booleano], logo: reglasLogo,
  }, { mensajes: Object.fromEntries(COLORES.map((k) => [`${k}.regex`, FORMATO])) })
  const opciones: Record<string, unknown> = {}
  for (const k of [...COLORES, ...Object.keys(LISTAS)]) if (d[k]) opciones[k] = d[k]
  if (d.quitar_fondo != null) opciones.quitar_fondo = si(d.quitar_fondo)
  await conArchivos((guardar) => transaccion(async (tx) => {
    const nuevo = d.logo ? await guardar(d.logo as Archivo, 'diseno') : null
    await tx.ejecutar(`INSERT INTO diseno (opciones, logo_ruta, updated_by, updated_at) VALUES ($1, $2, $3, $4)
      ON CONFLICT (id) DO UPDATE SET version = diseno.version + 1, opciones = excluded.opciones, updated_by = excluded.updated_by, updated_at = excluded.updated_at,
        logo_ruta = CASE WHEN $5 AND excluded.logo_ruta IS NULL THEN diseno.logo_ruta ELSE excluded.logo_ruta END`,
    [JSON.stringify(opciones), nuevo, c.usuario.id, paraBase(), si(d.mantener_logo)])
    const propio = nuevo || si(d.mantener_logo) || Object.keys(opciones).some((k) => k !== 'quitar_fondo')
    await anotar(tx, c, propio ? `Cambió el diseño de la plataforma para todos${nuevo ? ', con un logo nuevo' : ''}` : 'Volvió al diseño JCB para todos', 'Configuración', ['Diseno', 1])
  }))
}
