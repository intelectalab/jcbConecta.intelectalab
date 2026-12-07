import { useState } from 'react'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'
import Selector from '../common/Selector'
import { erroresCampos, mensajeError } from '../../utils/errores'

/** Agregar usuario interno: nombre, correo y rol. El usuario recibe un enlace para crear su contraseña. */
export default function ModalUsuario({ abierto, roles, alCerrar, alGuardar }) {
  const [datos, setDatos] = useState({ nombre: '', correo: '', rol_id: null })
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const cerrar = () => { setDatos({ nombre: '', correo: '', rol_id: null }); setErrores({}); setMensaje(null); alCerrar() }

  const guardar = async () => {
    setGuardando(true); setErrores({}); setMensaje(null)
    try { await alGuardar(datos); cerrar() } catch (e) { setErrores(erroresCampos(e)); setMensaje(mensajeError(e)) } finally { setGuardando(false) }
  }

  return (
    <Modal abierto={abierto} titulo="Agregar usuario interno" alCerrar={cerrar}
      pie={<><Boton variante="secundario" onClick={cerrar}>Cancelar</Boton><Boton cargando={guardando} onClick={guardar}>Agregar</Boton></>}>
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Nombre" value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} error={errores.nombre} />
        <Campo etiqueta="Correo" type="email" value={datos.correo} onChange={(e) => setDatos({ ...datos, correo: e.target.value })} error={errores.correo} />
        <Campo etiqueta="Rol" error={errores.rol_id}>
          <Selector opciones={roles.map((r) => ({ value: r.id, label: r.nombre }))} valor={datos.rol_id} alCambiar={(v) => setDatos({ ...datos, rol_id: v })} />
        </Campo>
        <p className="text-xs text-texto-suave">Le enviaremos un correo para que cree su contraseña. Al ingresar configurará la verificación en dos pasos.</p>
        {mensaje && !Object.keys(errores).length && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
      </div>
    </Modal>
  )
}
