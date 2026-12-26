import { RotateCcw, Search } from 'lucide-react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import usePapelera from '../../hooks/usePapelera'
import { fechaHora } from '../../utils/formato'

/* La API pagina (20 por página) y solo busca por texto: la fecha de borrado filtra la página cargada. */
const DIA = 24 * 60 * 60 * 1000
const PERIODOS = [
  { value: 'Últimos 7 días', label: 'Borrados en los últimos 7 días' },
  { value: 'Últimos 30 días', label: 'Borrados en los últimos 30 días' },
  { value: 'Hace más de 30 días', label: 'Borrados hace más de 30 días' },
]
const periodo = (r) => {
  const dias = (Date.now() - new Date(r.borrado_at).getTime()) / DIA
  return dias <= 7 ? PERIODOS[0].value : dias <= 30 ? PERIODOS[1].value : PERIODOS[2].value
}
const FILTROS = [{ clave: 'periodo', etiqueta: 'Fecha de borrado', todos: 'Cualquier fecha de borrado', valor: periodo, opciones: PERIODOS }]

export default function Papelera() {
  const p = usePapelera()
  const f = useFiltrosLista(p.registros.datos?.data, { filtros: FILTROS })
  const columnas = [
    { clave: 'titulo', titulo: 'Registro', render: (r) => <><div className="font-medium">{r.titulo}</div>{r.detalle && <div className="text-xs text-texto-suave">{r.detalle}</div>}</> },
    { clave: 'borrado_at', titulo: 'Borrado el', render: (r) => fechaHora(r.borrado_at) },
    { clave: 'acciones', titulo: '', className: 'text-right', render: (r) => <Boton variante="secundario" tamano="sm" icono={RotateCcw} onClick={() => p.restaurar(r.id)}>Restaurar</Boton> },
  ]
  const busqueda = (
    <label className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-texto-suave" aria-hidden />
      <input type="search" placeholder="Buscar en esta sección" aria-label="Buscar en la papelera" value={p.buscador.texto} onChange={(e) => p.buscador.setTexto(e.target.value)}
        className="h-9 w-full rounded-control border border-borde bg-superficie pl-8 pr-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" />
    </label>
  )
  return (
    <div>
      <EncabezadoPagina titulo="Papelera" descripcion="Registros borrados. Al restaurar un registro vuelven con él los datos que se borraron junto a él."
        acciones={<BotonActualizar alActualizar={p.registros.recargar} cargando={p.registros.cargando} />} />
      {p.entidades.error && <MensajeError mensaje={p.entidades.error} alReintentar={p.entidades.recargar} />}
      {p.entidades.datos?.length === 0 && <EstadoVacio mensaje="No tienes acceso a ninguna sección de la papelera." />}
      {p.entidades.datos?.length > 0 && (
        <>
          <Pestanas opciones={p.entidades.datos.map((e) => ({ clave: e.clave, etiqueta: e.etiqueta }))} activa={p.entidad} alCambiar={p.setEntidad} />
          {p.registros.error ? <MensajeError mensaje={p.registros.error} alReintentar={p.registros.recargar} /> : (
            <>
              <div className="mb-1 flex flex-wrap items-center gap-2">{busqueda}</div>
              <BarraFiltros f={f} conBusqueda={false} servidor={{ activos: Boolean(p.buscador.texto), limpiar: () => p.buscador.setTexto('') }} />
              <Tabla columnas={columnas} filas={f.filtrados} cargando={p.registros.cargando}
                vacio={p.buscador.aplicado || f.activos ? 'Ningún registro coincide con los filtros.' : 'La papelera está vacía.'}
                paginacion={p.registros.datos} alCambiarPagina={p.setPagina} />
            </>
          )}
        </>
      )}
    </div>
  )
}
