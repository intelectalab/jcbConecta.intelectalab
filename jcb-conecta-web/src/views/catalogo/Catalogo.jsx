import { Search } from 'lucide-react'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import { Esqueleto } from '../../components/common/Cargando'
import Prenda from '../../components/vida/Prenda'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import { tarjetasProducto } from '../../components/catalogo/filtrosProductos'
import BannerPublicidad from '../../components/catalogo/BannerPublicidad'
import GrillaProductos from '../../components/catalogo/GrillaProductos'
import ModalesExploracion from '../../components/catalogo/ModalesExploracion'
import TarjetasProductos from '../../components/catalogo/TarjetasProductos'
import useCatalogo from '../../hooks/useCatalogo'
import useExploracion from '../../hooks/useExploracion'
import useFiltrosLista from '../../hooks/useFiltrosLista'

const CONTROL = 'h-9 rounded-control border border-borde bg-superficie px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'

/* Búsqueda, categoría, fabricante, precio y orden los aplica la API (devuelve todos los productos que cumplen).
   Las tarjetas filtran en el navegador la lista recibida. */
const SIN_FILTROS = []
const TARJETAS = tarjetasProducto('afines', 'favoritos', 'video', 'pedido_bajo')

export default function Catalogo() {
  const c = useCatalogo()
  const exp = useExploracion(c.marcarFavorito)
  const f = useFiltrosLista(c.datos ? c.productos : null, { filtros: SIN_FILTROS, tarjetas: TARJETAS })
  const opciones = c.datos
  const marcado = (v) => (v ? 'border-primario font-medium' : 'text-texto-suave')

  const controles = (
    <>
      <label className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-texto-suave" aria-hidden />
        <input type="search" className={`${CONTROL} w-full pl-8`} placeholder="Buscar producto o fabricante" aria-label="Buscar producto o fabricante"
          value={c.buscador.texto} onChange={(e) => c.buscador.setTexto(e.target.value)} />
      </label>
      <select className={`${CONTROL} max-w-full ${marcado(c.filtros.fabricante_id)}`} aria-label="Fabricante" value={c.filtros.fabricante_id} onChange={(e) => c.cambiar('fabricante_id', e.target.value)}>
        <option value="">Todos los fabricantes</option>{opciones?.fabricantes.map((x) => <option key={x.id} value={x.id}>{x.razon_social}</option>)}
      </select>
      <select className={`${CONTROL} ${marcado(c.filtros.precio_max)}`} aria-label="Precio máximo" value={c.filtros.precio_max} onChange={(e) => c.cambiar('precio_max', e.target.value)}>
        <option value="">Cualquier precio</option>{[5, 10, 15].map((x) => <option key={x} value={x}>Hasta US$ {x}</option>)}
      </select>
      <select className={CONTROL} aria-label="Ordenar" value={c.filtros.orden} onChange={(e) => c.cambiar('orden', e.target.value)}>
        <option value="recomendados">Más recomendados</option><option value="precio_asc">Menor precio</option><option value="precio_desc">Mayor precio</option>
      </select>
    </>
  )

  return (
    <div>
      <EncabezadoPagina titulo="Catálogo de fabricantes verificados"
        descripcion="Productos de manufactureros de Gamarra aprobados por JCB. El contacto directo del fabricante permanece protegido."
        acciones={<BotonActualizar alActualizar={c.recargar} cargando={c.cargando} />} />
      {c.error ? <MensajeError mensaje={c.error} alReintentar={c.recargar} /> : (
        <>
          <BannerPublicidad titulo="Publicidad" marcas={c.datos?.publicidad?.categoria ? [c.datos.publicidad.categoria] : c.datos?.publicidad?.banner} alVer={exp.verFabricante} />
          {opciones?.categorias.length > 0 && (
            <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Categorías">
              {opciones.categorias.map((x) => {
                const activa = String(c.filtros.categoria_id) === String(x.id)
                return (
                  <button key={x.id} type="button" aria-pressed={activa} onClick={() => c.cambiar('categoria_id', activa ? '' : x.id)}
                    className={`group flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-sm transition active:scale-95 ${activa ? 'border-primario bg-primario font-medium text-primario-texto' : 'border-borde bg-superficie hover:border-acento'}`}>
                    <Prenda categoria={x.nombre} className="size-9 rounded-full transition group-hover:scale-110" />{x.nombre}
                  </button>
                )
              })}
            </div>
          )}
          <TarjetasProductos tarjetas={TARJETAS} f={f} cargado={Boolean(c.datos)} />
          <BarraFiltros f={f} conBusqueda={false} extra={controles} servidor={{ activos: c.activos, limpiar: c.limpiar }} />
          {!c.datos ? <Esqueleto tarjetas filas={8} /> : (
            <GrillaProductos productos={f.filtrados} alAbrir={exp.abrir} alFavorito={exp.favorito}
              vacio={f.activos || c.activos ? 'Ningún producto coincide con los filtros.' : 'Aún no hay productos publicados.'} />
          )}
        </>
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
