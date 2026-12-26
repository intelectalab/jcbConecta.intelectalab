import { useState } from 'react'
import { useEliminarCuenta } from '../../hooks/useCuenta'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'
import Tarjeta from '../common/Tarjeta'

/** P-79: eliminar la cuenta de la empresa (borrado lógico; se conservan los trabajos anteriores). */
export default function EliminarCuenta() {
  const e = useEliminarCuenta()
  const [abierto, setAbierto] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [errores, setErrores] = useState({})
  const [ocupado, setOcupado] = useState(false)

  const cerrar = () => { setAbierto(false); setPassword(''); setConfirmacion(''); setErrores({}) }
  const eliminar = async () => {
    setOcupado(true); setErrores({})
    const r = await e.eliminar(password, confirmacion)
    setOcupado(false)
    if (!r.ok) setErrores(r.errores)
  }

  if (!e.datos) return null
  return (
    <Tarjeta titulo="Eliminar mi cuenta">
      <p className="text-sm text-texto-suave">
        Tu empresa deja de mostrarse y ya no podrás ingresar. Se conservan las órdenes, pagos y conversaciones de los trabajos que hiciste, como indica la <a className="text-primario hover:underline" href="/privacidad" target="_blank" rel="noreferrer">política de privacidad</a>.
      </p>
      {!e.datos.puede && (
        <div className="mt-3 rounded-control border border-borde bg-superficie-alt p-3 text-sm" role="status">
          <div className="font-medium">Antes de eliminarla debes cerrar:</div>
          <ul className="mt-1 list-disc pl-5 text-texto-suave">
            {e.datos.pendientes.map((p) => <li key={p.clave}>{p.cantidad} {p.texto}</li>)}
          </ul>
        </div>
      )}
      <div className="mt-3">
        <Boton variante="peligro" disabled={!e.datos.puede} onClick={() => setAbierto(true)}>Eliminar mi cuenta</Boton>
      </div>

      <Modal abierto={abierto} titulo="Eliminar mi cuenta" alCerrar={cerrar}
        pie={<Boton variante="peligro" cargando={ocupado} disabled={!password || confirmacion !== 'ELIMINAR'} onClick={eliminar}>Eliminar definitivamente</Boton>}>
        <p className="mb-3 text-sm">Esta acción no se puede deshacer desde la plataforma. Se cerrarán todas tus sesiones, también las de la app.</p>
        <div className="flex flex-col gap-3">
          <Campo etiqueta="Confirma con tu contraseña" type="password" autoComplete="current-password" value={password} onChange={(ev) => setPassword(ev.target.value)} error={errores.password} />
          <Campo etiqueta="Escribe ELIMINAR" value={confirmacion} onChange={(ev) => setConfirmacion(ev.target.value)} error={errores.confirmacion} />
        </div>
      </Modal>
    </Tarjeta>
  )
}
