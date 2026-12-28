import type { FastifyReply } from 'fastify'
import contrato from '../contrato.json' with { type: 'json' }
import { FORMULARIO_REGISTRO, reglasDocumento } from '../archivos.ts'
import { base } from '../base.ts'
import { guia } from '../empresas.ts'
import { ErrorApi } from '../errores.ts'
import { carta, nombreFormato, plantilla, terminos, type DatosCarta } from '../formatos.ts'
import { conFormulario, type Archivo } from '../formulario.ts'
import { entregarFijo, entregarPdf } from '../pdf.ts'
import { IDENTIFICADOR, invitacionVigente, registrar, tiposDocumento } from '../registro.ts'
import type { creadorDeRutas } from '../ruta.ts'
import { aceptado, booleano, correo, formato, lista, maximo, obligatorio, obligatorioCon, obligatorioCuando, obligatorioSi, si, texto, unico, uno, validar, type Regla } from '../validar.ts'

const PERSONA = contrato.documentos_persona
const FORMATOS = PERSONA.formato as Record<string, string>
const AYUDAS = PERSONA.ayuda as Record<string, string>
const POR_PAIS = PERSONA.por_pais as Record<string, string[]>
/** Se ofrecen al registrarse además de los obligatorios. Los demás se agregan después, en «Mi verificación». */
const OPCIONALES = ['foto_local']

export const TELEFONO = formato(/^\+?[0-9][0-9 ()-]{6,}$/)
const NUMERO_CUENTA = formato(/^[0-9][0-9-]{5,}$/)
const CCI = formato(/^\d{20}$/)
const MONEDA = uno(['PEN', 'USD'])
export const MENSAJES_CUENTA = {
  'telefono.regex': 'Escribe el teléfono con el código de país, por ejemplo +51 987 654 321.',
  'banco.required_with': 'Completa el banco.', 'cuenta_titular.required_with': 'Completa el titular de la cuenta.', 'cuenta_numero.required_with': 'Completa el número de cuenta.',
  'cuenta_moneda.required_with': 'Elige la moneda de la cuenta.', 'cuenta_numero.regex': 'El número de cuenta solo lleva números y guiones.', 'cuenta_cci.regex': 'El CCI tiene 20 dígitos.',
  'cuenta_detracciones.regex': 'La cuenta de detracciones solo lleva números y guiones.',
}
export const NOMBRES_CUENTA = { cuenta_titular: 'titular', cuenta_numero: 'número de cuenta', cuenta_cci: 'CCI', cuenta_moneda: 'moneda' }
const con = (campo: string) => obligatorioCon(...['banco', 'cuenta_titular', 'cuenta_numero', 'cuenta_cci'].filter((c) => c !== campo))
/** D-26: la cuenta es opcional en «Mi cuenta», pero si se escribe un dato se piden los demás. */
export const reglasCuenta: Record<string, Regla[]> = {
  banco: [con('banco'), texto, maximo(80)], cuenta_titular: [con('cuenta_titular'), texto, maximo(160)], cuenta_numero: [con('cuenta_numero'), texto, maximo(30), NUMERO_CUENTA],
  cuenta_cci: [texto, CCI], cuenta_moneda: [con('cuenta_moneda'), MONEDA],
  // Banco de la Nación: va aparte y no obliga a llenar la cuenta de pagos.
  cuenta_detracciones: [texto, maximo(20), NUMERO_CUENTA],
}

/** Crear cuenta (público), con sus formatos en PDF. */
export function rutasRegistro({ publica }: ReturnType<typeof creadorDeRutas>): void {
  publica('registro.opciones', async () => Object.fromEntries(await Promise.all((['comprador', 'fabricante'] as const).map(async (tipo) => [tipo, {
    pais: tipo === 'comprador' ? 'Venezuela' : 'Perú', identificador: IDENTIFICADOR[tipo], documentos_persona: POR_PAIS, ayuda_documento: AYUDAS,
    documentos: (await tiposDocumento(tipo)).filter((t) => t.obligatorio_registro || OPCIONALES.includes(t.clave))
      .map((t) => ({ clave: t.clave, nombre: t.nombre, obligatorio: t.obligatorio_registro, ...guia(t.clave) })),
  }]))), { limite: 'publica' })

  publica('registro.invitacion', async ({ ids }) => {
    const i = await invitacionVigente(ids[0]!)
    if (!i) throw new ErrorApi(404, 'La invitación no es válida o ya venció.')
    return { nombre: i.razon_social, rubro: i.rubro, correo: i.correo }
  }, { limite: 'publica', formas: { token: '^[^/]{1,200}$' } })

  publica('registro.store', async (c) => conFormulario(c.r, FORMULARIO_REGISTRO, async (cuerpo) => {
    const d = await validarRegistro(cuerpo)
    await registrar(c, d, (d.documentos ?? {}) as Record<string, Archivo>)
    c.respuesta.code(201)
    return { message: 'Solicitud enviada. JCB revisará tus datos y documentos. Te avisaremos por correo cuando tu cuenta esté activa.' }
  }), { limite: 'publica' })

  // --- PDF: términos, carta de responsabilidad (en blanco o con los datos ya escritos) y formatos para llenar. No guardan nada.
  const formato = (respuesta: FastifyReply, clave: string) => { const { nombre, hoja } = plantilla(clave); return entregarFijo(respuesta, nombre, hoja) }
  publica('registro.terminos', ({ respuesta }) => entregarFijo(respuesta, 'Terminos y condiciones', terminos()))
  publica('registro.carta', ({ respuesta }) => formato(respuesta, 'carta_responsabilidad'))
  publica('registro.plantilla', ({ respuesta, ids }) => formato(respuesta, ids[0]!), { formas: { clave: '^[a-z_]{1,60}$' } })
  publica('registro.carta.llena', ({ r, respuesta }) => conFormulario(r, FORMULARIO_REGISTRO, async (cuerpo) => {
    const d = await validarRegistro(cuerpo, false) as DatosCarta
    return entregarPdf(respuesta, nombreFormato(d.tipo === 'fabricante' ? 'carta_responsabilidad' : 'carta_comprador'), carta(d.tipo, d))
  }), { limite: 'publica' })
}

/** Datos personales y de la empresa (D-32). Solo el rubro es opcional; la cuenta bancaria la da solo el fabricante. */
function validarRegistro(cuerpo: unknown, enviar = true) {
  const d = (cuerpo ?? {}) as Record<string, unknown>
  const fabricante = d.tipo === 'fabricante'
  const documento = String(d.contacto_tipo_documento ?? '')
  const propio = (de: Record<string, string>) => (Object.hasOwn(de, documento) ? de[documento] : undefined)
  const pais = String(d.contacto_pais ?? '')
  return validar(cuerpo, {
    // La carta se pide antes de aceptar y de adjuntar los documentos.
    ...(enviar ? { acepta_terminos: [aceptado], acepta_datos: [aceptado], acepta_veracidad: [aceptado], codigo_referido: [texto, maximo(12)],
      // D-32: no hay autorregistro de fabricantes; JCB los invita.
      invitacion: [obligatorioCuando('tipo', 'fabricante'), texto, maximo(100)], documentos: [lista], 'documentos.*': reglasDocumento } : {}),
    tipo: [obligatorio, uno(['comprador', 'fabricante'])],
    contacto_pais: [obligatorio, uno(Object.keys(POR_PAIS))], contacto_tipo_documento: [obligatorio, uno(Object.hasOwn(POR_PAIS, pais) ? POR_PAIS[pais]! : [])],
    contacto_documento: [obligatorio, texto, maximo(30), formato(new RegExp(propio(FORMATOS) ?? '^[A-Za-z0-9-]{5,20}$'))],
    contacto_nombres: [obligatorio, texto, maximo(55)], contacto_apellidos: [obligatorio, texto, maximo(60)], contacto_cargo: [obligatorio, texto, maximo(80)], telefono: [obligatorio, texto, maximo(40), TELEFONO],
    // E92: la carta no dice si el correo ya tiene cuenta.
    correo: [obligatorio, correo, maximo(160), ...(enviar ? [unico((v) => base.una('SELECT 1 FROM users WHERE email = $1', [v]))] : [])],
    razon_social: [obligatorio, texto, maximo(160)], identificador: [obligatorio, texto, maximo(30), ...(fabricante ? [formato(/^(10|15|16|17|20)\d{9}$/)] : [])],
    rubro: [texto, maximo(120)], ciudad: [obligatorio, texto, maximo(80)], direccion: [obligatorio, texto, maximo(200)],
    ...(fabricante ? {
      banco: [obligatorio, texto, maximo(80)], cuenta_moneda: [obligatorio, MONEDA], cuenta_numero: [obligatorio, texto, maximo(30), NUMERO_CUENTA], cuenta_cci: [texto, CCI], sin_detracciones: [booleano],
      cuenta_detracciones: [obligatorioSi((x) => !si(x.sin_detracciones)), texto, maximo(20), NUMERO_CUENTA],
    } : {}),
  }, {
    mensajes: {
      'identificador.regex': 'El RUC tiene 11 dígitos y empieza con 10, 15, 16, 17 o 20.', 'contacto_documento.regex': propio(AYUDAS) ?? 'Revisa el número del documento.',
      'contacto_tipo_documento.in': 'Elige un documento del país indicado.', ...MENSAJES_CUENTA, 'cuenta_detracciones.required': 'Escribe la cuenta de detracciones o marca que no tienes.',
      'acepta_terminos.accepted': 'Debes leer y aceptar los términos y condiciones.', 'acepta_datos.accepted': 'Debes autorizar el uso de tus datos personales.',
      'acepta_veracidad.accepted': 'Debes declarar que los datos y documentos son verdaderos.', 'invitacion.required_if': 'Para registrarte como fabricante necesitas la invitación de JCB. Ábrela desde el enlace de tu correo.',
      'correo.unique': 'Ya existe una cuenta con ese correo.',
    },
    nombres: { identificador: fabricante ? 'RUC' : 'RIF', razon_social: 'razón social', direccion: 'dirección', 'documentos.*': 'documento', contacto_pais: 'país', contacto_tipo_documento: 'tipo de documento',
      contacto_documento: 'número de documento', contacto_nombres: 'nombres', contacto_apellidos: 'apellidos', contacto_cargo: 'cargo', telefono: 'teléfono', ...NOMBRES_CUENTA },
  })
}
