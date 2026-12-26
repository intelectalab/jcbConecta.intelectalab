import { useEffect, useState } from 'react'
import { abrirTerminos, datosInvitacion, descargarCarta, enviarRegistro, opcionesRegistro } from '../services/registro'
import { erroresCampos, mensajeError } from '../utils/errores'

/** D-32: datos personales de quien representa a la empresa y datos de la empresa, en el orden que pidió JCB. */
const PERSONA = { contacto_pais: '', contacto_tipo_documento: '', contacto_documento: '', contacto_nombres: '', contacto_apellidos: '', contacto_cargo: '', telefono: '', correo: '' }
const EMPRESA = { identificador: '', razon_social: '', direccion: '', ciudad: '', rubro: '' }
const CUENTA = { banco: '', cuenta_moneda: '', cuenta_numero: '', cuenta_cci: '', cuenta_detracciones: '', sin_detracciones: false }
const OPCIONALES = ['rubro', 'cuenta_cci', 'sin_detracciones']
const ACEPTACIONES = { acepta_terminos: false, acepta_datos: false, acepta_veracidad: false }
const paso = (campos, n) => Object.fromEntries(Object.keys(campos).map((k) => [k, n]))
const PASO_DE_CAMPO = { tipo: 0, invitacion: 0, ...paso(PERSONA, 1), ...paso(EMPRESA, 2), ...paso(CUENTA, 2), documentos: 3, ...paso(ACEPTACIONES, 3) }
export const PASO_FINAL = 4

/** Lógica de "Crear cuenta": pasos, datos, carta, documentos, aceptaciones y envío. */
export default function useRegistro(tokenInvitacion, codigoReferido = null) {
  const [opciones, setOpciones] = useState(null)
  const [invitacion, setInvitacion] = useState(null)
  const [pasoActual, setPaso] = useState(0)
  const [datos, setDatos] = useState({ tipo: 'comprador', ...PERSONA, contacto_pais: 'Venezuela', ...EMPRESA, ...CUENTA })
  const [archivos, setArchivos] = useState({})
  const [acepta, setAcepta] = useState(ACEPTACIONES)
  const [terminosAbiertos, setTerminosAbiertos] = useState(false)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => { opcionesRegistro().then(setOpciones).catch((e) => setMensaje(mensajeError(e))) }, [])
  useEffect(() => {
    if (!tokenInvitacion) return
    datosInvitacion(tokenInvitacion)
      .then((d) => { setInvitacion(d); setDatos((x) => ({ ...x, tipo: 'fabricante', contacto_pais: 'Perú', razon_social: d.nombre, rubro: d.rubro === 'Por definir' ? '' : d.rubro, correo: d.correo })) })
      .catch((e) => setMensaje(mensajeError(e)))
  }, [tokenInvitacion])

  const config = opciones?.[datos.tipo]
  const esFabricante = datos.tipo === 'fabricante'
  // La invitación llena datos del formulario: se espera a que cargue para no pisar lo que se escriba.
  const cargando = !opciones || Boolean(tokenInvitacion && !invitacion && !mensaje)
  // Los fabricantes ingresan solo por invitación de JCB.
  const faltaInvitacion = esFabricante && !invitacion
  const documentosPersona = config?.documentos_persona?.[datos.contacto_pais] ?? []
  const tipoDocumento = documentosPersona.includes(datos.contacto_tipo_documento) ? datos.contacto_tipo_documento : documentosPersona[0] ?? ''

  const cambiar = (campo, valor) => {
    setDatos((d) => ({ ...d, [campo]: valor, ...(campo === 'sin_detracciones' && valor ? { cuenta_detracciones: '' } : {}) }))
    setErrores((e) => ({ ...e, [campo]: undefined }))
  }
  const cambiarTipo = (tipo) => { setDatos((d) => ({ ...d, tipo, contacto_pais: tipo === 'fabricante' ? 'Perú' : 'Venezuela' })); setArchivos({}); setMensaje(null) }

  /** Lo que recibe la API: sin los datos de la cuenta si es comprador. */
  const completos = () => {
    const campos = { ...datos, contacto_tipo_documento: tipoDocumento, sin_detracciones: datos.sin_detracciones ? '1' : '0' }
    if (!esFabricante) Object.keys(CUENTA).forEach((k) => delete campos[k])
    return Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v.trim()]))
  }

  const validarPaso = () => {
    const d = completos()
    const e = {}
    const requeridos = { 1: PERSONA, 2: esFabricante ? { ...EMPRESA, ...CUENTA } : EMPRESA }[pasoActual]
    Object.keys(requeridos ?? {}).forEach((c) => { if (!d[c] && !OPCIONALES.includes(c) && !(c === 'cuenta_detracciones' && datos.sin_detracciones)) e[c] = 'Este dato es obligatorio.' })
    if (pasoActual === 1) {
      if (d.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo)) e.correo = 'Escribe un correo válido.'
      if (d.telefono && !/^\+?[0-9][0-9 ()-]{6,}$/.test(d.telefono)) e.telefono = 'Escribe el teléfono con el código de país, por ejemplo +51 987 654 321.'
      if (tipoDocumento === 'DNI' && d.contacto_documento && !/^\d{8}$/.test(d.contacto_documento)) e.contacto_documento = config.ayuda_documento.DNI
    }
    if (pasoActual === 2 && esFabricante) {
      if (d.identificador && !/^(10|15|16|17|20)\d{9}$/.test(d.identificador)) e.identificador = 'El RUC tiene 11 dígitos y empieza con 10, 15, 16, 17 o 20.'
      if (d.cuenta_cci && !/^\d{20}$/.test(d.cuenta_cci)) e.cuenta_cci = 'El CCI tiene 20 dígitos.'
    }
    if (Object.keys(e).length) setMensaje('Revisa los datos marcados.')
    setErrores(e)
    return !Object.keys(e).length
  }

  const siguiente = () => { setMensaje(null); if (validarPaso()) setPaso((p) => p + 1) }
  const atras = () => { setMensaje(null); setErrores({}); setPaso((p) => Math.max(0, p - 1)) }

  /** La API señala qué corregir: se vuelve al paso donde está ese dato. */
  const mostrarError = (err) => {
    const campos = erroresCampos(err)
    setErrores(campos)
    setMensaje(mensajeError(err))
    const primero = Object.keys(campos)[0]?.split('.')[0]
    if (primero && PASO_DE_CAMPO[primero] !== undefined) setPaso(PASO_DE_CAMPO[primero])
  }

  const carta = () => { setMensaje(null); return descargarCarta(completos()).catch(mostrarError) }
  const verTerminos = () => abrirTerminos().then(() => setTerminosAbiertos(true)).catch((e) => setMensaje(mensajeError(e)))

  const enviar = async () => {
    const faltan = config.documentos.filter((d) => d.obligatorio && !archivos[d.clave])
    if (faltan.length) { setMensaje('Falta adjuntar: ' + faltan.map((d) => d.nombre).join(', ') + '.'); return }
    if (Object.values(acepta).includes(false)) { setMensaje('Marca las tres aceptaciones para enviar tu solicitud.'); return }
    setEnviando(true); setMensaje(null); setErrores({})
    const fd = new FormData()
    Object.entries(completos()).forEach(([k, v]) => fd.append(k, v))
    Object.keys(ACEPTACIONES).forEach((k) => fd.append(k, '1'))
    if (tokenInvitacion) fd.append('invitacion', tokenInvitacion)
    // Recomienda y gana: el código del enlace ?ref= queda ligado a quien recomendó.
    if (codigoReferido) fd.append('codigo_referido', codigoReferido)
    Object.entries(archivos).forEach(([clave, archivo]) => archivo && fd.append(`documentos[${clave}]`, archivo))
    try {
      await enviarRegistro(fd)
      setPaso(PASO_FINAL)
    } catch (err) { mostrarError(err) } finally { setEnviando(false) }
  }

  return { cargando, opciones, config, invitacion, faltaInvitacion, esFabricante, documentosPersona, tipoDocumento, paso: pasoActual, datos, cambiar, cambiarTipo, archivos, setArchivos,
    acepta, setAcepta, terminosAbiertos, verTerminos, carta, errores, mensaje, enviando, siguiente, atras, enviar }
}
