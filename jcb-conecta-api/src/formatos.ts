import type { Content } from 'pdfmake/interfaces.js'
import contrato from './contrato.json' with { type: 'json' }
import { config } from './config.ts'
import { ErrorApi } from './errores.ts'
import { compromisos, firmas, llenar, negrita, parrafo, recuadro, seccion, tabla, type Hoja } from './pdf.ts'

/** Formatos del registro de empresas (D-26, D-30, D-32) y términos. Textos preliminares: JCB debe validarlos con su asesor legal. */
const jcb = config.jcb.razon_social
const PIE = 'Formato de JCB CONECTA. Llénalo con letra clara, fírmalo, escanéalo o tómale una foto legible y adjúntalo en «Documentos» al crear tu cuenta, o después en «Mi verificación» o con tu contacto de JCB. No cambies el texto del formato.'
const raya = (n: number) => '_'.repeat(n)

export interface DatosCarta { tipo: 'comprador' | 'fabricante'; contacto_nombres: string; contacto_apellidos: string; contacto_tipo_documento: string; contacto_documento: string; contacto_cargo: string; razon_social: string; identificador: string; direccion: string; ciudad: string }
const COMPROMISOS = {
  fabricante: [
    'Los productos que publico son originales y de procedencia lícita, y cumplen las normas peruanas de comercio, tributos y etiquetado, y las sanitarias cuando corresponda.',
    'Soy titular de las marcas, los diseños y las imágenes que uso, o cuento con autorización vigente para usarlos.',
    'Cuento con la capacidad de producción o el stock que publico, y lo mantendré actualizado.',
    'Entregaré la cantidad, la calidad, las tallas y los colores acordados en cada orden, dentro del plazo que confirme en mi cotización.',
    'Si no puedo cumplir una orden, total o parcialmente, avisaré de inmediato por la plataforma y asumiré la responsabilidad que corresponda.',
    'La información y los documentos que presento son verdaderos, y los mantendré vigentes. Acepto que JCB los verifique y visite mi local.',
    `Mantendré indemne a ${jcb} frente a reclamos, denuncias o sanciones que se originen en mis productos, en el uso de las marcas o en la falsedad de esta declaración.`],
  comprador: [
    'Represento a la empresa indicada y tengo facultades para comprar en su nombre.',
    `El dinero con el que pago tiene origen lícito. Si paga un tercero, lo informaré a ${jcb} antes de hacerlo.`,
    'Los datos y los comprobantes de pago que registro son verdaderos.',
    'Revisaré los productos, las cantidades y las condiciones antes de aceptar una orden.',
    'Pagaré el saldo en el plazo acordado, y acepto que mi mercadería no salga mientras esté pendiente.',
    'Presentaré mis reclamos dentro del plazo y por la plataforma.',
    'Acordaré mis compras dentro de la plataforma, sin desviarlas fuera de ella.'],
}
/** Carta de responsabilidad: con datos sale llena, para firmar; sin datos, en blanco. */
export function carta(tipo: 'comprador' | 'fabricante', d?: DatosCarta): Hoja {
  const fabricante = tipo === 'fabricante'
  const nombre = d && `${d.contacto_nombres} ${d.contacto_apellidos}`
  return { titulo: 'Carta de responsabilidad de servicios', subtitulo: d ? 'Para firmar' : 'Modelo para firmar', pie: 'Carta de JCB CONECTA. Escribe la ciudad y la fecha, fírmala, escanéala o tómale una foto legible y adjúntala en «Documentos» al crear tu cuenta.', cuerpo: [
    { text: `Ciudad y fecha: ${raya(45)}`, margin: [0, 14, 0, 8] }, parrafo('Señores\n', negrita(jcb), '\nPresente.'), parrafo('Referencia: ', negrita('carta de responsabilidad de servicios')),
    parrafo('Yo, ', negrita(nombre ?? raya(52)), `, con ${d?.contacto_tipo_documento ?? (fabricante ? 'DNI / CE' : 'cédula / pasaporte')} n.º ${d?.contacto_documento ?? raya(18)}, ${d?.contacto_cargo ?? raya(24)} y representante de la empresa `, negrita(d?.razon_social ?? raya(50)),
      `, con ${fabricante ? 'RUC' : 'RIF'} n.º ${d?.identificador ?? raya(18)} y dirección en ${d ? `${d.direccion}, ${d.ciudad}` : raya(60)}, declaro y me comprometo a lo siguiente:`),
    tabla(['', ''], COMPROMISOS[tipo].map((t, i) => [String(i + 1), t]), undefined, [22, '*']), firmas('Firma del representante legal', d ? `${nombre} · ${d.contacto_cargo}` : 'Nombre y cargo')] }
}

const empresa = (identificador: string): Content[] => [seccion('Datos de la empresa'), llenar([['Razón social', '', identificador, ''], ['Representante legal', '', 'Documento n.º', '']])]
const formato = (titulo: string, subtitulo: string, cuerpo: Content[], firmante = 'Firma del representante legal'): Hoja => ({ titulo, subtitulo, tamano: 9.5, pie: PIE, cuerpo: [...cuerpo, firmas(firmante, 'Nombre, cargo y fecha', 60)] })
const referencias = (identificador: string, para: string) => formato('Referencias comerciales', `Formato para el ${para}`, [...empresa(identificador),
  parrafo('Presento estas empresas como referencia. Les pedí permiso para dar sus datos y autorizo a JCB a contactarlas para verificar esta información.'),
  ...[1, 2, 3].flatMap((n) => [seccion(`Referencia ${n}`), llenar([['Empresa', '', 'Ciudad y país', ''], ['Persona de contacto', '', 'Cargo', ''], ['Teléfono', '', 'Correo', ''], ['Relación', '[   ] Cliente    [   ] Proveedor', 'Trabajan juntos desde', ''], ['Qué compra o vende', '']], 21)])])
const FORMATOS: Record<string, () => Hoja> = {
  carta_responsabilidad: () => carta('fabricante'), carta_comprador: () => carta('comprador'), referencias_fabricante: () => referencias('RUC', 'fabricante'), referencias_comprador: () => referencias('RIF', 'comprador'),
  registro_marca: () => formato('Autorización de uso de marca', 'Formato para el titular de la marca', [
    { text: ['Este formato lo llena y lo firma ', negrita('el titular de la marca'), ', cuando no es la empresa que se registra en JCB CONECTA. Adjunta también el certificado de registro de Indecopi.'], margin: [0, 12, 0, 0] },
    seccion('Titular de la marca'), llenar([['Nombre o razón social', '', 'DNI / CE / RUC', ''], ['Representante legal', '', 'Documento n.º', ''], ['Teléfono', '', 'Correo', '']]),
    seccion('Marca'), llenar([['Nombre de la marca', '', 'Certificado n.º', ''], ['Clase', '', 'Vigente hasta', '']]), seccion('Empresa autorizada'), llenar([['Razón social', '', 'RUC', '']]),
    seccion('Autorización'), compromisos(['Autorizo a la empresa indicada a fabricar y vender productos con la marca, y a mostrar la marca, el logo y las imágenes de sus productos en JCB CONECTA.',
      `La autorización vale desde el ____ /____ /________ hasta el ____ /____ /________ y para estos productos:\n\n${raya(86)}`, 'Declaro que soy titular de la marca y que el registro está vigente.', `Si retiro la autorización antes de esa fecha, avisaré por escrito a la empresa y a ${jcb}.`])], 'Firma del titular de la marca o su representante'),
  declaracion_cumplimiento: () => formato('Declaración de cumplimiento', 'Formato para firmar', [...empresa('RUC'), seccion('Declaración'), parrafo('En nombre de la empresa, declaro que:'), compromisos([
    'Está inscrita y activa ante SUNAT, y emite comprobantes de pago por sus ventas.', 'Cumple las normas laborales y de seguridad y salud en el trabajo. No emplea trabajo infantil ni trabajo forzoso.',
    'Cuenta con los permisos municipales y de seguridad que exige su local.', 'Sus prendas llevan una etiqueta con datos verdaderos de composición, talla, país de fabricación y cuidado.',
    'Sus insumos y productos tienen origen lícito y puede mostrar los comprobantes de compra si JCB los pide.', 'No ofrece ni entrega dinero, regalos o favores para obtener ventajas en la plataforma.',
    'Cumple las reglas de JCB CONECTA: conversa y acuerda dentro de la plataforma, y no desvía operaciones fuera de ella.', `Avisará a ${jcb} si algo de lo declarado cambia, y acepta que se verifique.`]), seccion('Excepciones u observaciones'), recuadro(80)]),
  muestras_producto: () => formato('Ficha de muestras de producto', 'Formato para el fabricante', [...empresa('RUC'),
    parrafo('Llena una ficha por producto. Agrega después de esta hoja las fotos de cada uno (de frente, de espalda y de la etiqueta), con el número de la ficha.'),
    ...[1, 2, 3, 4, 5].map((n) => llenar([[{ text: `Producto ${n}`, bold: true }, '', 'Marca', ''], ['Tela y composición', '', 'Gramaje', ''], ['Tallas', '', 'Colores', ''], ['Pedido mínimo', '', 'Producción al mes', '']], 17))]),
}
/** D-30: formato en blanco de un documento, para llenar, firmar y adjuntar. No lleva datos de nadie. */
export function plantilla(clave: string): { nombre: string; hoja: Hoja } {
  if (!Object.hasOwn(FORMATOS, clave)) throw new ErrorApi(404, 'Ese documento no tiene formato.')
  return { nombre: nombreFormato(clave), hoja: FORMATOS[clave]!() }
}
export const nombreFormato = (clave: string) => (contrato.documentos_empresa as unknown as Record<string, { formato: string }>)[clave]!.formato

/** D-32: resume las reglas que la plataforma ya aplica. Si cambia el texto, sube también «terminos_version» en el contrato. */
const TERMINOS: [string, string[]][] = [
  ['Quiénes participan', [`La plataforma une a compradores y fabricantes. ${jcb} verifica a las empresas, respalda cada operación y administra los pagos entre las partes.`, 'Toda cuenta nueva la revisa una persona de JCB. Nadie compra ni vende antes de esa aprobación. Los fabricantes ingresan solo por invitación.']],
  ['Datos y documentos', ['Quien registra la empresa declara que la representa y que sus datos y documentos son verdaderos y están vigentes.', 'JCB puede pedir información, observar documentos o suspender una cuenta, e indicará el motivo.']],
  ['Cotizaciones y órdenes', ['Al aceptar una cotización se crea una orden. El precio, la cantidad, el plazo y la modalidad quedan fijos desde ese momento.', 'La producción empieza cuando JCB confirma el anticipo y ambas partes aceptan los términos de la orden.']],
  ['Pagos', ['Los pagos se hacen a JCB y se registran con su comprobante. Un número de operación se usa una sola vez.', 'La mercadería no sale ni se entrega mientras la orden tenga un saldo pendiente.', 'JCB paga al fabricante por la orden según lo acordado y nunca antes de recibir el dinero del comprador.']],
  ['Comunicación', ['Los acuerdos, mensajes y pagos se hacen dentro de la plataforma. No se comparten teléfonos, correos ni otros datos de contacto durante la operación.', 'JCB puede revisar una conversación para resolver un reclamo o cuando el sistema retiene un mensaje, y queda registrado.']],
  ['Reclamos y cancelaciones', ['Los reclamos se presentan por la plataforma, dentro del plazo que indica cada orden. JCB escucha a ambas partes y decide.', 'Si la producción ya empezó, una cancelación requiere la aceptación del fabricante y se descuenta lo que ya se le pagó.']],
  ['Cuenta y datos personales', ['Cada usuario cuida su contraseña y responde por lo que se haga con su cuenta.', 'El uso de los datos personales se explica en la política de privacidad, que se acepta por separado.']],
]
export const terminos = (): Hoja => ({ titulo: 'Términos y condiciones', subtitulo: `Versión ${contrato.terminos_version}`, tamano: 9.5, pie: `Términos y condiciones de la plataforma, versión ${contrato.terminos_version}. Documento preliminar, sujeto a la revisión legal de JCB.`,
  cuerpo: TERMINOS.flatMap(([titulo, textos], i) => [seccion(`${i + 1}. ${titulo}`), ...textos.map((t) => parrafo(t))]) })
