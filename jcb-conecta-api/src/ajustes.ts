import { base, type Base } from './base.ts'

/** Parámetros de negocio de «Configuración» y «Recomendaciones» (regla 5). Se leen de la base en cada solicitud. */
export interface Ajustes { numero(clave: string, porDefecto: number): number; decimal(clave: string, porDefecto: string): string; si(clave: string, porDefecto: boolean): boolean }

export async function ajustes(tx: Base = base): Promise<Ajustes> {
  const v = new Map((await tx.filas<{ clave: string; valor: string }>('SELECT clave, valor FROM configuracion')).map((f) => [f.clave, f.valor]))
  return {
    numero: (clave, d) => (v.has(clave) ? Number(v.get(clave)) : d),
    decimal: (clave, d) => v.get(clave) ?? d,
    si: (clave, d) => (v.has(clave) ? Number(v.get(clave)) !== 0 : d),
  }
}

/** Parámetros de una pantalla, agrupados. */
export async function agrupados(pantalla: string) {
  const grupos = new Map<string, object[]>()
  for (const { tipo, valor, minimo, maximo, ...p } of await base.filas('SELECT clave, valor, tipo, grupo, etiqueta, descripcion, minimo, maximo FROM configuracion WHERE pantalla = $1 ORDER BY orden, id', [pantalla])) {
    const tipado = tipo === 'booleano' ? Number(valor) !== 0 : tipo === 'texto' ? valor : Number(valor)
    grupos.set(p.grupo, [...(grupos.get(p.grupo) ?? []), { ...p, tipo, valor: tipado, minimo: minimo === null ? null : Number(minimo), maximo: maximo === null ? null : Number(maximo) }])
  }
  return [...grupos].map(([grupo, parametros]) => ({ grupo, parametros }))
}
