import { ajustes } from './ajustes.ts'
import { base, type Base } from './base.ts'
import { errorValidacion } from './errores.ts'

/**
 * Filtro de datos de contacto directo (teléfono, correo, canales externos y enlaces). Se aplica a todo texto libre
 * que vea la contraparte (P-36) y se activa en Configuración. E59: lo que se detecta es exactamente lo que se oculta.
 */
const OCULTO = '[dato oculto]'
const FECHAS = /\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}([/.-])\d{1,2}\1(?:\d{4}|\d{2})\b/g
const DOMINIOS = 'com|net|org|info|biz|shop|store|online|pe|ve|co|gob|edu'
/** También son palabras («la tela.me gusta»): solo cuentan como enlace si sigue una barra. */
const CON_RUTA = 'me|es|io|ly|app|site|link|gl|page'
const PROVEEDORES = 'gmail|hotmail|outlook|yahoo|icloud|proton(?:mail)?|live'
const NUMERO = '(?:cero|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)'
// \w y \b de JavaScript no cuentan las letras con tilde: se escriben con sus categorías.
const L = '\\p{L}\\p{N}_'
const FIN = `(?![${L}])`
const PUNTO = '(?:\\s*\\.\\s*|\\s+(?:punto|dot)\\s+|\\s*[(\\[]\\s*(?:punto|dot|\\.)\\s*[)\\]]\\s*)'
const ARROBA = '(?:\\s*@\\s*|\\s+arroba\\s+|\\s*[(\\[]\\s*(?:at|arroba|@)\\s*[)\\]]\\s*)'
const TELEFONO = new RegExp(`(?<![${L},.])\\+?\\(?\\p{Nd}(?:[\\s().\\-]*\\p{Nd}){7,}(?![${L}])`, 'gu')
const r = (s: string) => new RegExp(s, 'giu')

const ES_NUMERO = 'Número de teléfono / WhatsApp'
/** El orden importa: primero los datos completos y al final las palabras sueltas. */
const REGLAS: [motivo: string, expresiones: RegExp[]][] = [
  ['Correo electrónico', [
    // «una arroba de algodón» no es un correo: tras la arroba debe venir un dominio o un proveedor conocido.
    r(`[${L}.+\\-]+${ARROBA}[${L}\\-]+(?:${PUNTO}[${L}\\-]+)*${PUNTO}(?:${DOMINIOS})${FIN}`),
    r(`[${L}.+\\-]+${ARROBA}(?:${PROVEEDORES})${FIN}`),
    r(`[${L}.+\\-]+@[${L}\\-]+\\.[${L}.]+`),
  ]],
  ['Enlace externo', [
    r('(?:https?:\\/\\/|www\\.)\\S+'),
    r(`(?<![${L}@.])(?:[a-z0-9\\-]+\\.)+(?:(?:${DOMINIOS})${FIN}(?:\\/\\S*)?|(?:${CON_RUTA})\\/\\S+)`),
  ]],
  [ES_NUMERO, [r(`(?<![${L}])${NUMERO}(?:[\\s,.\\-]+(?:y\\s+)?${NUMERO}){5,}${FIN}`)]],
  ['Canal de contacto externo', [
    r(`(?<![${L}])(?:ll[aá]m(?:a|e)(?:me|nos)|escr[ií]b(?:e|a)(?:me|nos)\\s+(?:al|a\\s+mi|por))${FIN}`),
    r(`(?<![${L}])(?:whats\\s?app|wh?ats?ap+|[gw]u?[aá]t?sap+|wsp|wpp|telegram|instagram|insta|facebook|messenger|tik\\s?tok)${FIN}`),
  ]],
]

/** Primer motivo encontrado y texto con los datos ocultos. */
export function revisar(original: string, permitirNumeros = false): { motivo: string | null; texto: string } {
  let motivo: string | null = null
  let texto = original
  for (const [nombre, expresiones] of REGLAS) {
    if (permitirNumeros && nombre === ES_NUMERO) continue
    for (const e of expresiones) {
      const nuevo = texto.replace(e, OCULTO)
      if (nuevo !== texto) { motivo ??= nombre; texto = nuevo }
    }
  }
  if (!permitirNumeros) {
    // Las fechas se apartan con una marca para que no se unan a otros números ni se pierdan al ocultar.
    const fechas: string[] = []
    const sinFechas = texto.replace(FECHAS, (f) => `\u{E000}${fechas.push(f) - 1}\u{E001}`)
    const nuevo = sinFechas.replace(TELEFONO, OCULTO)
    if (nuevo !== sinFechas) {
      motivo ??= ES_NUMERO
      texto = nuevo.replace(/\u{E000}(\d+)\u{E001}/gu, (_, i) => fechas[Number(i)]!)
    }
  }
  // «Escríbeme al 900…» son dos datos seguidos: queda una sola marca.
  return { motivo, texto: texto.replace(/\[dato oculto\](?:[\s,:.-]*\[dato oculto\])+/g, OCULTO) }
}

/** Para formularios: rechaza los campos con datos de contacto. */
export async function exigirSinContacto(campos: Record<string, unknown>, permitirNumeros = false, tx: Base = base): Promise<void> {
  if (!(await ajustes(tx)).si('filtro_chat', true)) return
  const errores: Record<string, string> = {}
  for (const [campo, v] of Object.entries(campos)) {
    const motivo = typeof v === 'string' && v ? revisar(v, permitirNumeros).motivo : null
    if (motivo) errores[campo] = `No incluyas datos de contacto directo (${motivo}). Usa el chat protegido de la plataforma.`
  }
  if (Object.keys(errores).length) throw errorValidacion(errores)
}
