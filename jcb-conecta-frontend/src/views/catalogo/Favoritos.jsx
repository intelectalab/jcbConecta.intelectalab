import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import GrillaProductos from '../../components/catalogo/GrillaProductos'
import ModalesExploracion from '../../components/catalogo/ModalesExploracion'
import useExploracion from '../../hooks/useExploracion'
import { useFavoritos } from '../../hooks/useCatalogo'

export default function Favoritos() {
  const r = useFavoritos()
  const exp = useExploracion((id, v) => r.setDatos((l) => (v ? l : l.filter((p) => p.id !== id))))
  return (
    <div>
      <EncabezadoPagina titulo="Mis favoritos" descripcion="Productos que guardaste para cotizar más adelante." />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : !r.datos ? <Cargando /> : (
        <GrillaProductos productos={r.datos} vacio="Aún no guardaste favoritos. Toca el corazón en cualquier producto del catálogo."
          alAbrir={exp.abrir} alFavorito={exp.favorito} />
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
