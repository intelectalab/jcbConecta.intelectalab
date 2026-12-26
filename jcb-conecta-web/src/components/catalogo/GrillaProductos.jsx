import EstadoVacio from '../common/EstadoVacio'
import TarjetaProducto from './TarjetaProducto'

export default function GrillaProductos({ productos, vacio, alAbrir, alFavorito }) {
  if (!productos?.length) return <EstadoVacio mensaje={vacio} />
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
      {productos.map((p) => <TarjetaProducto key={p.id} producto={p} alAbrir={alAbrir} alFavorito={alFavorito} />)}
    </div>
  )
}
