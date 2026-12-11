import { useState } from 'react'
import CambiarContrasena from '../../components/cuenta/CambiarContrasena'
import DatosEmpresa from '../../components/cuenta/DatosEmpresa'
import EliminarCuenta from '../../components/cuenta/EliminarCuenta'
import DireccionesEntrega from '../../components/cuenta/DireccionesEntrega'
import PerfilUsuario from '../../components/cuenta/PerfilUsuario'
import PlanActual from '../../components/cuenta/PlanActual'
import PreferenciasNotificacion from '../../components/cuenta/PreferenciasNotificacion'
import SesionesActivas from '../../components/cuenta/SesionesActivas'
import TarjetaPrivacidad from '../../components/cuenta/TarjetaPrivacidad'
import VerificacionDosPasos from '../../components/cuenta/VerificacionDosPasos'
import Cargando from '../../components/common/Cargando'
import MensajeError from '../../components/common/MensajeError'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Pestanas from '../../components/common/Pestanas'
import { useAuth } from '../../context/AuthContext'
import { useMiEmpresa } from '../../hooks/useMiEmpresa'

function PerfilEmpresa() {
  const e = useMiEmpresa()
  if (e.error) return <MensajeError mensaje={e.error} alReintentar={e.recargar} />
  if (!e.datos) return <Cargando />
  return <DatosEmpresa empresa={e.datos} alGuardar={e.recargar} />
}

function PlanEmpresa() {
  const e = useMiEmpresa()
  if (e.error) return <MensajeError mensaje={e.error} alReintentar={e.recargar} />
  return e.datos ? <PlanActual plan={e.datos.plan} /> : <Cargando />
}

export default function MiCuenta() {
  const { usuario } = useAuth()
  const tipoEmpresa = usuario.empresa?.tipo
  const pestanas = [
    { clave: 'perfil', etiqueta: 'Perfil' },
    { clave: 'notificaciones', etiqueta: 'Notificaciones' },
    { clave: 'seguridad', etiqueta: 'Seguridad' },
    ...(tipoEmpresa === 'comprador' ? [{ clave: 'direcciones', etiqueta: 'Direcciones de entrega' }] : []),
    ...(tipoEmpresa ? [{ clave: 'plan', etiqueta: 'Plan' }] : []),
  ]
  const [pestana, setPestana] = useState('perfil')
  // Al cambiar la contraseña se cierran las otras sesiones: se vuelve a montar la lista.
  const [versionSesiones, setVersionSesiones] = useState(0)

  return (
    <div>
      <EncabezadoPagina titulo="Mi cuenta y seguridad" descripcion="Datos de la empresa, notificaciones y acceso." />
      <Pestanas opciones={pestanas} activa={pestana} alCambiar={setPestana} />
      <div className="flex flex-col gap-4">
        {pestana === 'perfil' && <>{tipoEmpresa && <PerfilEmpresa />}<PerfilUsuario /></>}
        {pestana === 'notificaciones' && <PreferenciasNotificacion />}
        {pestana === 'seguridad' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <CambiarContrasena alCambiar={() => setVersionSesiones((v) => v + 1)} />
            <div className="flex flex-col gap-4"><VerificacionDosPasos /><SesionesActivas key={versionSesiones} /></div>
            {tipoEmpresa && <div className="lg:col-span-2"><EliminarCuenta /></div>}
          </div>
        )}
        {pestana === 'direcciones' && <DireccionesEntrega />}
        {pestana === 'plan' && <PlanEmpresa />}
        <TarjetaPrivacidad />
      </div>
    </div>
  )
}
