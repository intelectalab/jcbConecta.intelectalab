import { Search } from 'lucide-react'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import useBitacora from '../../hooks/useBitacora'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { fechaHora } from '../../utils/formato'

const COLUMNAS = [
  { clave: 'fecha', titulo: 'Fecha y hora', className: 'whitespace-nowrap', render: (b) => fechaHora(b.fecha) },
  { clave: 'usuario', titulo: 'Usuario', render: (b) => <><div>{b.usuario}</div>{b.correo && <div className="text-xs text-texto-suave">{b.correo}</div>}</> },
  { clave: 'accion', titulo: 'Acción' },
  { clave: 'modulo', titulo: 'Módulo', render: (b) => <Insignia tono="neutro">{b.modulo}</Insignia> },
]

/* La API pagina (25 por página) y solo busca por texto: módulo y usuario filtran la página cargada. */
const FILTROS = [
  { clave: 'modulo', etiqueta: 'Módulo', todos: 'Todos los módulos', valor: (b) => b.modulo },
  { clave: 'usuario', etiqueta: 'Usuario', todos: 'Todos los usuarios', valor: (b) => b.usuario },
]

export default function Bitacora() {
  const { datos, cargando, error, recargar, buscador, setPagina } = useBitacora()
  const f = useFiltrosLista(datos?.data, { filtros: FILTROS })
  const busqueda = (
    <label className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-texto-suave" aria-hidden />
      <input type="search" placeholder="Buscar acción, usuario o módulo" aria-label="Buscar en toda la bitácora" value={buscador.texto} onChange={(e) => buscador.setTexto(e.target.value)}
        className="h-9 w-full rounded-control border border-borde bg-superficie pl-8 pr-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" />
    </label>
  )
  return (
    <div>
      <EncabezadoPagina titulo="Bitácora de auditoría" descripcion="Registro cronológico e inmutable de las acciones relevantes de la plataforma."
        acciones={<BotonActualizar alActualizar={recargar} cargando={cargando} />} />
      {error ? <MensajeError mensaje={error} alReintentar={recargar} /> : (
        <>
          <div className="mb-1 flex flex-wrap items-center gap-2">{busqueda}</div>
          <BarraFiltros f={f} conBusqueda={false} servidor={{ activos: Boolean(buscador.texto), limpiar: () => buscador.setTexto('') }} />
          {datos?.data?.length > 0 && <p className="-mt-2 mb-3 text-xs text-texto-suave">Módulo y usuario filtran la página mostrada; la búsqueda recorre toda la bitácora.</p>}
          <Tabla columnas={COLUMNAS} filas={f.filtrados} cargando={cargando}
            vacio={buscador.aplicado || f.activos ? 'Ningún evento coincide con los filtros.' : 'Aún no hay eventos registrados.'}
            paginacion={datos} alCambiarPagina={setPagina} />
        </>
      )}
    </div>
  )
}
