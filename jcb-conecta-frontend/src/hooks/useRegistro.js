import { useEffect, useState } from 'react'
import { datosInvitacion, enviarRegistro, opcionesRegistro } from '../services/registro'
import { erroresCampos, mensajeError } from '../utils/errores'

const VACIO = { tipo: 'comprador', razon_social: '', identificador: '', rubro: '', punto_produccion: '', ciudad: '', contacto: '', correo: '' }
const PASO_DE_CAMPO = { tipo: 0, razon_social: 1, identificador: 1, rubro: 1, punto_produccion: 1, ciudad: 1, contacto: 1, correo: 1, documentos: 2, acepta: 3 }

/** Lógica de "Crear cuenta": pasos, datos, documentos y envío. */
export default function useRegistro(tokenInvitacion, codigoReferido = null) {
  const [opciones, setOpciones] = useState(null)
  const [invitacion, setInvitacion] = useState(null)
  const [paso, setPaso] = useState(0)
  const [datos, setDatos] = useState(VACIO)
  const [archivos, setArchivos] = useState({})
  const [acepta, setAcepta] = useState(false)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => { opcionesRegistro().then(setOpciones).catch((e) => setMensaje(mensajeError(e))) }, [])
  useEffect(() => {
    if (!tokenInvitacion) return
    datosInvitacion(tokenInvitacion)
      .then((d) => { setInvitacion(d); setDatos((x) => ({ ...x, tipo: 'fabricante', razon_social: d.nombre, rubro: d.rubro === 'Por definir' ? '' : d.rubro, correo: d.correo })) })
      .catch((e) => setMensaje(mensajeError(e)))
  }, [tokenInvitacion])

  const config = opciones?.[datos.tipo]
  const cambiar = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }))
  const cambiarTipo = (tipo) => { setDatos((d) => ({ ...d, tipo })); setArchivos({}) }

  const validarPaso = () => {
    const e = {}
    if (paso === 1) {
      const requeridos = ['razon_social', 'identificador', 'ciudad', 'contacto', 'correo', ...(datos.tipo === 'fabricante' ? ['rubro', 'punto_produccion'] : [])]
      requeridos.forEach((c) => { if (!datos[c]?.trim()) e[c] = 'Este dato es obligatorio.' })
      if (datos.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) e.correo = 'Escribe un correo válido.'
      if (Object.keys(e).length) setMensaje('Completa todos los datos de la empresa.')
    }
    if (paso === 2) {
      const faltan = config.documentos.filter((d) => d.obligatorio && !archivos[d.clave])
      if (faltan.length) { e.documentos = 'Falta adjuntar: ' + faltan.map((d) => d.nombre).join(', ') + '.'; setMensaje(e.documentos) }
    }
    setErrores(e)
    return !Object.keys(e).length
  }

  const siguiente = () => { setMensaje(null); if (validarPaso()) setPaso((p) => p + 1) }
  const atras = () => { setMensaje(null); setErrores({}); setPaso((p) => Math.max(0, p - 1)) }

  const enviar = async () => {
    if (!acepta) { setMensaje('Debes aceptar los términos y la política de privacidad.'); return }
    setEnviando(true); setMensaje(null); setErrores({})
    const fd = new FormData()
    Object.entries(datos).forEach(([k, v]) => { if (!['rubro', 'punto_produccion'].includes(k) || datos.tipo === 'fabricante') fd.append(k, v) })
    fd.append('acepta', '1')
    if (tokenInvitacion) fd.append('invitacion', tokenInvitacion)
    // Recomienda y gana: el código del enlace ?ref= queda ligado a quien recomendó.
    if (codigoReferido) fd.append('codigo_referido', codigoReferido)
    Object.entries(archivos).forEach(([clave, archivo]) => archivo && fd.append(`documentos[${clave}]`, archivo))
    try {
      await enviarRegistro(fd)
      setPaso(4)
    } catch (err) {
      const campos = erroresCampos(err)
      setErrores(campos)
      setMensaje(mensajeError(err))
      const primero = Object.keys(campos)[0]?.split('.')[0]
      if (primero && PASO_DE_CAMPO[primero] !== undefined) setPaso(PASO_DE_CAMPO[primero])
    } finally { setEnviando(false) }
  }

  return { opciones, config, invitacion, paso, datos, cambiar, cambiarTipo, archivos, setArchivos, acepta, setAcepta, errores, mensaje, enviando, siguiente, atras, enviar }
}
