import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useDirecciones } from '../../hooks/useMiEmpresa'
import { erroresCampos } from '../../utils/errores'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Cargando from '../common/Cargando'
import EstadoVacio from '../common/EstadoVacio'
import Insignia from '../common/Insignia'
import Modal from '../common/Modal'
import Tarjeta from '../common/Tarjeta'

export default function DireccionesEntrega() {
  const r = useDirecciones()
  const [nueva, setNueva] = useState(null)
  const [errores, setErrores] = useState({})

  const guardar = async () => {
    setErrores({})
    try { await r.agregar(nueva); setNueva(null) } catch (e) { setErrores(erroresCampos(e)) }
  }

  return (
    <Tarjeta titulo="Direcciones de entrega / consignatarios" acciones={<Boton tamano="sm" icono={Plus} onClick={() => setNueva({ nombre: '', direccion: '' })}>Agregar</Boton>}>
      {!r.datos ? <Cargando /> : !r.datos.length ? <EstadoVacio mensaje="Sin direcciones" /> : (
        <ul className="divide-y divide-borde">
          {r.datos.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-2">
              <div><div className="text-sm font-medium">{d.nombre}</div><div className="text-xs text-texto-suave">{d.direccion || 'Sin dirección'}</div></div>
              {d.principal ? <Insignia tono="info">Principal</Insignia> : <Boton variante="secundario" tamano="sm" onClick={() => r.principal(d.id)}>Hacer principal</Boton>}
            </li>
          ))}
        </ul>
      )}
      <Modal abierto={Boolean(nueva)} titulo="Nueva dirección" alCerrar={() => setNueva(null)}
        pie={<><Boton variante="secundario" onClick={() => setNueva(null)}>Cancelar</Boton><Boton onClick={guardar}>Guardar</Boton></>}>
        <div className="flex flex-col gap-3">
          <Campo etiqueta="Nombre" value={nueva?.nombre ?? ''} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} error={errores.nombre} />
          <Campo etiqueta="Dirección y ciudad" value={nueva?.direccion ?? ''} onChange={(e) => setNueva({ ...nueva, direccion: e.target.value })} error={errores.direccion} />
        </div>
      </Modal>
    </Tarjeta>
  )
}
