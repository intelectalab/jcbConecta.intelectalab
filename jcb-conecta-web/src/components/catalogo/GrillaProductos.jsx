import EstadoVacio from '../common/EstadoVacio'
import TarjetaProducto from './TarjetaProducto'

export default function GrillaProductos({ productos, vacio, alAbrir, alFavorito, conEstado, acciones }) {
  if (!productos?.length) return <EstadoVacio mensaje={vacio} />
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:gap-4 xl:grid-cols-4">
      {productos.map((p, i) => <TarjetaProducto key={p.id} indice={i} producto={p} alAbrir={alAbrir} alFavorito={alFavorito} conEstado={conEstado} acciones={acciones?.(p)} />)}
    </div>
  )
}
