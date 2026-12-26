import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import { useMiEmpresa } from '../../hooks/useMiEmpresa'
import { fecha } from '../../utils/formato'

function Dato({ etiqueta, children }) {
  return <div><div className="text-xs text-texto-suave">{etiqueta}</div><div className="text-sm">{children || '—'}</div></div>
}

export default function PerfilFabricante() {
  const e = useMiEmpresa()
  if (e.error) return <MensajeError mensaje={e.error} alReintentar={e.recargar} />
  if (!e.datos) return <Cargando />
  return (
    <div>
      <EncabezadoPagina titulo="Perfil del fabricante" />
      <Tarjeta>
        <div className="grid gap-4 sm:grid-cols-2">
          <Dato etiqueta="Razón social"><b>{e.datos.razon_social}</b></Dato>
          <Dato etiqueta="RUC">{e.datos.identificador}</Dato>
          <Dato etiqueta="Rubro">{e.datos.rubro}</Dato>
          <Dato etiqueta="Punto de producción">{e.datos.punto_produccion}</Dato>
          <Dato etiqueta="Estado"><Insignia>{e.datos.estado}</Insignia></Dato>
          <Dato etiqueta="Miembro desde">{fecha(e.datos.fecha_alta)}</Dato>
        </div>
      </Tarjeta>
    </div>
  )
}
