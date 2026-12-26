import { useState } from 'react'
import { erroresCampos, mensajeError } from '../../utils/errores'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

const VACIO = { nombre: '', rubro: '', correo: '' }

export default function ModalInvitar({ abierto, alCerrar, alInvitar }) {
  const [d, setD] = useState(VACIO)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cerrar = () => { setD(VACIO); setErrores({}); setMensaje(null); alCerrar() }
  const enviar = async () => {
    setEnviando(true); setErrores({}); setMensaje(null)
    try { await alInvitar(d); cerrar() } catch (e) { setErrores(erroresCampos(e)); setMensaje(mensajeError(e)) } finally { setEnviando(false) }
  }
  return (
    <Modal abierto={abierto} titulo="Invitar fabricante" alCerrar={cerrar}
      pie={<><Boton variante="secundario" onClick={cerrar}>Cancelar</Boton><Boton cargando={enviando} onClick={enviar}>Enviar invitación</Boton></>}>
      <p className="mb-3 text-sm text-texto-suave">Se enviará un enlace de registro. El fabricante completa sus datos y JCB aprueba su ingreso.</p>
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Nombre del taller / empresa" value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} error={errores.nombre} />
        <Campo etiqueta="Rubro principal" placeholder="Ej.: polos, jeans, lencería…" value={d.rubro} onChange={(e) => setD({ ...d, rubro: e.target.value })} error={errores.rubro} />
        <Campo etiqueta="Correo de contacto" type="email" placeholder="correo@empresa.pe" value={d.correo} onChange={(e) => setD({ ...d, correo: e.target.value })} error={errores.correo} />
        {mensaje && !Object.keys(errores).length && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
      </div>
    </Modal>
  )
}
