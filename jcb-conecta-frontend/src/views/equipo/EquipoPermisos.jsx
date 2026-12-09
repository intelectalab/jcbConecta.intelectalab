import { Mail, Plus } from 'lucide-react'
import { useState } from 'react'
import BotonActualizar from '../../components/common/BotonActualizar'
import Boton from '../../components/common/Boton'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import MatrizPermisos from '../../components/equipo/MatrizPermisos'
import ModalUsuario from '../../components/equipo/ModalUsuario'
import { useAuth } from '../../context/AuthContext'
import useEquipo from '../../hooks/useEquipo'

export default function EquipoPermisos() {
  const equipo = useEquipo()
  const { usuario: yo } = useAuth()
  const [agregando, setAgregando] = useState(false)
  const [confirmar, setConfirmar] = useState(null)

  const columnas = [
    { clave: 'usuario', titulo: 'Usuario', render: (u) => <><div className="font-medium">{u.nombre}</div><div className="text-xs text-texto-suave">{u.correo}</div></> },
    {
      clave: 'rol', titulo: 'Rol', render: (u) => (
        <select className="rounded-control border border-borde bg-superficie px-2 py-1 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={u.rol.id} disabled={u.id === yo.id}
          aria-label={`Rol de ${u.nombre}`} onChange={(e) => equipo.cambiarRol(u.id, Number(e.target.value))}>
          {equipo.roles.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
        </select>
      ),
    },
    { clave: 'estado', titulo: 'Estado', render: (u) => <Insignia>{u.activo ? 'Activo' : 'Suspendido'}</Insignia> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (u) => u.id === yo.id ? null : (
        <div className="flex justify-end gap-2">
          <Boton variante="fantasma" tamano="sm" icono={Mail} onClick={() => equipo.reenviarAcceso(u.id)}>Reenviar acceso</Boton>
          <Boton variante="secundario" tamano="sm" onClick={() => setConfirmar(u)}>{u.activo ? 'Desactivar' : 'Activar'}</Boton>
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Equipo y permisos"
        descripcion="Usuarios internos de JCB por área. Cada rol ve y usa solo los módulos que tiene asignados en la matriz de permisos, con nivel Ver, Editar o Aprobar."
        acciones={<><BotonActualizar alActualizar={equipo.recargar} cargando={equipo.cargando} /><Boton icono={Plus} onClick={() => setAgregando(true)}>Agregar usuario</Boton></>} />
      {equipo.error ? <MensajeError mensaje={equipo.error} alReintentar={equipo.recargar} /> : (
        <>
          <Tabla columnas={columnas} filas={equipo.usuarios} cargando={equipo.cargando} vacio="Aún no hay usuarios internos." />
          <MatrizPermisos matriz={equipo.matriz} alCambiar={equipo.cambiarNivel} />
        </>
      )}
      <ModalUsuario abierto={agregando} roles={equipo.roles} alCerrar={() => setAgregando(false)} alGuardar={equipo.agregar} />
      <ConfirmarAccion abierto={Boolean(confirmar)} titulo={confirmar?.activo ? 'Desactivar usuario' : 'Activar usuario'}
        mensaje={confirmar?.activo ? `«${confirmar?.nombre}» no podrá ingresar y se cerrarán sus sesiones.` : `«${confirmar?.nombre}» podrá volver a ingresar.`}
        peligro={confirmar?.activo} textoConfirmar={confirmar?.activo ? 'Desactivar' : 'Activar'}
        alCerrar={() => setConfirmar(null)}
        alConfirmar={async () => { await equipo.cambiarEstado(confirmar.id, !confirmar.activo); setConfirmar(null) }} />
    </div>
  )
}
