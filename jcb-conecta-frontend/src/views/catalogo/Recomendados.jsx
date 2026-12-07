import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import GrillaProductos from '../../components/catalogo/GrillaProductos'
import ModalesExploracion from '../../components/catalogo/ModalesExploracion'
import useExploracion from '../../hooks/useExploracion'
import { useRecomendados } from '../../hooks/useCatalogo'

export default function Recomendados() {
  const r = useRecomendados()
  const exp = useExploracion((id, v) => r.setDatos((l) => l.map((p) => (p.id === id ? { ...p, favorito: v } : p))))
  return (
    <div>
      <EncabezadoPagina titulo="Recomendados para ti" descripcion="Ordenados según tus compras previas, la calificación del fabricante y el nivel de su plan." />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : !r.datos ? <Cargando /> : (
        <GrillaProductos productos={r.datos} vacio="Aún no hay productos publicados." alAbrir={exp.abrir} alFavorito={exp.favorito} />
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
