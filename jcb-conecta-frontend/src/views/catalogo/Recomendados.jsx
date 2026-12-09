import BarraFiltros from '../../components/common/BarraFiltros'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import { FILTRO_CATEGORIA, FILTRO_FABRICANTE, TEXTO_PRODUCTO, tarjetasProducto } from '../../components/catalogo/filtrosProductos'
import GrillaProductos from '../../components/catalogo/GrillaProductos'
import ModalesExploracion from '../../components/catalogo/ModalesExploracion'
import TarjetasProductos from '../../components/catalogo/TarjetasProductos'
import useExploracion from '../../hooks/useExploracion'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useRecomendados } from '../../hooks/useCatalogo'

/* La API devuelve todos los productos visibles ordenados por afinidad: se filtran en el navegador. */
const FILTROS = [FILTRO_CATEGORIA, FILTRO_FABRICANTE]
const TARJETAS = tarjetasProducto('afines', 'favoritos', 'video', 'pedido_bajo')

export default function Recomendados() {
  const r = useRecomendados()
  const exp = useExploracion((id, v) => r.setDatos((l) => l.map((p) => (p.id === id ? { ...p, favorito: v } : p))))
  const f = useFiltrosLista(r.datos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO_PRODUCTO })
  return (
    <div>
      <EncabezadoPagina titulo="Recomendados para ti" descripcion="Ordenados según tus compras previas, la calificación del fabricante y el nivel de su plan." />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : (
        <>
          <TarjetasProductos tarjetas={TARJETAS} f={f} cargado={Boolean(r.datos)} />
          <BarraFiltros f={f} placeholder="Buscar producto o fabricante" />
          {!r.datos ? <Cargando /> : (
            <GrillaProductos productos={f.filtrados} alAbrir={exp.abrir} alFavorito={exp.favorito}
              vacio={f.activos ? 'Ningún producto coincide con los filtros.' : 'Aún no hay productos publicados.'} />
          )}
        </>
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
