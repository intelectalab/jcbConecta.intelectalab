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
import { useFavoritos } from '../../hooks/useCatalogo'

/* La API devuelve todos los favoritos (sin puntaje de recomendación): se filtran en el navegador. */
const FILTROS = [FILTRO_CATEGORIA, FILTRO_FABRICANTE]
const TARJETAS = tarjetasProducto('video', 'pedido_bajo', 'economicos')

export default function Favoritos() {
  const r = useFavoritos()
  const exp = useExploracion((id, v) => r.setDatos((l) => (v ? l : l.filter((p) => p.id !== id))))
  const f = useFiltrosLista(r.datos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO_PRODUCTO })
  return (
    <div>
      <EncabezadoPagina titulo="Mis favoritos" descripcion="Productos que guardaste para cotizar más adelante." />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : (
        <>
          <TarjetasProductos tarjetas={TARJETAS} f={f} cargado={Boolean(r.datos)} />
          <BarraFiltros f={f} placeholder="Buscar producto o fabricante" />
          {!r.datos ? <Cargando /> : (
            <GrillaProductos productos={f.filtrados} alAbrir={exp.abrir} alFavorito={exp.favorito}
              vacio={f.activos ? 'Ningún favorito coincide con los filtros.' : 'Aún no guardaste favoritos. Toca el corazón en cualquier producto del catálogo.'} />
          )}
        </>
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
