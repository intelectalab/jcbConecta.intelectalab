import { Mail, Plus, ShieldAlert, UserCheck, UserRound, UserRoundX, UserX } from 'lucide-react'
import { useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import Boton from '../../components/common/Boton'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import MatrizPermisos from '../../components/equipo/MatrizPermisos'
import ModalUsuario from '../../components/equipo/ModalUsuario'
import { useAuth } from '../../context/AuthContext'
import useEquipo from '../../hooks/useEquipo'
import useFiltrosLista from '../../hooks/useFiltrosLista'

/* Filtros y tarjetas dinámicas de la lista de usuarios internos (la API los envía todos). */
const ESTADO = (u) => (u.activo ? 'Activo' : 'Suspendido')
const FILTROS = [
  { clave: 'rol', etiqueta: 'Rol', todos: 'Todos los roles', valor: (u) => u.rol?.nombre },
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: ESTADO },
]
const TARJETAS = [
  { clave: 'activos', prueba: (u) => u.activo },
  { clave: 'suspendidos', prueba: (u) => !u.activo },
  { clave: 'sin_dos_pasos', prueba: (u) => u.activo && !u.dos_pasos_activo },
  { clave: 'sin_ingreso', prueba: (u) => u.activo && !u.ultimo_acceso_at },
]
const TEXTO = (u) => [u.nombre, u.correo, u.rol?.nombre]

export default function EquipoPermisos() {
  const equipo = useEquipo()
  const { usuario: yo } = useAuth()
  // E89: solo un Administrador cambia el equipo y los permisos.
  const administra = yo.rol?.clave === 'administrador'
  const [agregando, setAgregando] = useState(false)
  const [confirmar, setConfirmar] = useState(null)
  const f = useFiltrosLista(equipo.usuarios, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const cargado = !equipo.cargando || equipo.usuarios.length > 0
  const tarjeta = (clave) => ({ valor: cargado ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'usuario', titulo: 'Usuario', render: (u) => <><div className="font-medium">{u.nombre}</div><div className="text-xs text-texto-suave">{u.correo}</div></> },
    {
      clave: 'rol', titulo: 'Rol', render: (u) => (
        <select className="rounded-control border border-borde bg-superficie px-2 py-1 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={u.rol.id} disabled={u.id === yo.id || !administra}
          aria-label={`Rol de ${u.nombre}`} onChange={(e) => equipo.cambiarRol(u.id, Number(e.target.value))}>
          {equipo.roles.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
        </select>
      ),
    },
    { clave: 'estado', titulo: 'Estado', render: (u) => <Insignia>{ESTADO(u)}</Insignia> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (u) => u.id === yo.id ? null : (
        <div className="flex justify-end gap-2">
          <Boton variante="fantasma" tamano="sm" icono={Mail} onClick={() => equipo.reenviarAcceso(u.id)}>Reenviar acceso</Boton>
          {administra && <Boton variante="secundario" tamano="sm" onClick={() => setConfirmar(u)}>{u.activo ? 'Desactivar' : 'Activar'}</Boton>}
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Equipo y permisos"
        descripcion="Usuarios internos de JCB por área. Cada rol ve y usa solo los módulos que tiene asignados en la matriz de permisos, con nivel Ver, Editar o Aprobar."
        acciones={<><BotonActualizar alActualizar={equipo.recargar} cargando={equipo.cargando} />{administra && <Boton icono={Plus} onClick={() => setAgregando(true)}>Agregar usuario</Boton>}</>} />
      {equipo.error ? <MensajeError mensaje={equipo.error} alReintentar={equipo.recargar} /> : (
        <>
          <div>
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <TarjetaIndicador etiqueta="Activos" icono={UserCheck} detalle="Pueden ingresar" {...tarjeta('activos')} />
              <TarjetaIndicador etiqueta="Suspendidos" icono={UserX} detalle="Sin acceso" {...tarjeta('suspendidos')} />
              <TarjetaIndicador etiqueta="Sin dos pasos" icono={ShieldAlert} detalle="Activos sin verificación en dos pasos" {...tarjeta('sin_dos_pasos')} />
              <TarjetaIndicador etiqueta="Nunca ingresaron" icono={UserRoundX} detalle="Activos sin primer ingreso" {...tarjeta('sin_ingreso')} />
            </div>
            <BarraFiltros f={f} placeholder="Buscar nombre o correo" />
            <Tabla portada={() => ({ icono: UserRound })} columnas={columnas} filas={f.filtrados} cargando={equipo.cargando}
              vacio={f.activos ? 'Ningún usuario coincide con los filtros.' : 'Aún no hay usuarios internos.'} />
          </div>
          <MatrizPermisos matriz={equipo.matriz} editable={administra} alCambiar={equipo.cambiarNivel} />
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
