import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import useBitacora from '../../hooks/useBitacora'
import { fechaHora } from '../../utils/formato'

const COLUMNAS = [
  { clave: 'fecha', titulo: 'Fecha y hora', className: 'whitespace-nowrap', render: (b) => fechaHora(b.fecha) },
  { clave: 'usuario', titulo: 'Usuario' },
  { clave: 'accion', titulo: 'Acción' },
  { clave: 'modulo', titulo: 'Módulo', render: (b) => <Insignia tono="neutro">{b.modulo}</Insignia> },
]

export default function Bitacora() {
  const { datos, cargando, error, recargar, buscador, setPagina } = useBitacora()
  return (
    <div>
      <EncabezadoPagina titulo="Bitácora de auditoría" descripcion="Registro cronológico e inmutable de las acciones relevantes de la plataforma."
        acciones={<>
          <input type="search" placeholder="Filtrar eventos…" aria-label="Filtrar eventos" value={buscador.texto} onChange={(e) => buscador.setTexto(e.target.value)}
            className="h-10 w-64 rounded-control border border-borde bg-superficie px-3 text-sm" />
          <BotonActualizar alActualizar={recargar} cargando={cargando} />
        </>} />
      {error ? <MensajeError mensaje={error} alReintentar={recargar} /> : (
        <Tabla columnas={COLUMNAS} filas={datos?.data} cargando={cargando}
          vacio={buscador.aplicado ? 'Ningún evento coincide con el filtro.' : 'Aún no hay eventos registrados.'}
          paginacion={datos} alCambiarPagina={setPagina} />
      )}
    </div>
  )
}
