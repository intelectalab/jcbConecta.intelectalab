import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import GrillaProductos from '../../components/catalogo/GrillaProductos'
import ModalesExploracion from '../../components/catalogo/ModalesExploracion'
import useCatalogo from '../../hooks/useCatalogo'
import useExploracion from '../../hooks/useExploracion'

const control = 'h-10 rounded-control border border-borde bg-superficie px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'

export default function Catalogo() {
  const c = useCatalogo()
  const exp = useExploracion(c.marcarFavorito)
  const opciones = c.datos

  return (
    <div>
      <EncabezadoPagina titulo="Catálogo de fabricantes verificados"
        descripcion="Productos de manufactureros de Gamarra aprobados por JCB. El contacto directo del fabricante permanece protegido."
        acciones={<BotonActualizar alActualizar={c.recargar} cargando={c.cargando} />} />
      <div className="mb-3 flex flex-wrap gap-2">
        <input type="search" className={`${control} w-64`} placeholder="Buscar producto o fabricante…" aria-label="Buscar producto o fabricante"
          value={c.buscador.texto} onChange={(e) => c.buscador.setTexto(e.target.value)} />
        <select className={control} aria-label="Ordenar" value={c.filtros.orden} onChange={(e) => c.cambiar('orden', e.target.value)}>
          <option value="recomendados">Más recomendados</option><option value="precio_asc">Menor precio</option><option value="precio_desc">Mayor precio</option>
        </select>
        <select className={control} aria-label="Precio máximo" value={c.filtros.precio_max} onChange={(e) => c.cambiar('precio_max', e.target.value)}>
          <option value="">Cualquier precio</option>{[5, 10, 15].map((x) => <option key={x} value={x}>Hasta US$ {x}</option>)}
        </select>
        <select className={control} aria-label="Fabricante" value={c.filtros.fabricante_id} onChange={(e) => c.cambiar('fabricante_id', e.target.value)}>
          <option value="">Todos los fabricantes</option>{opciones?.fabricantes.map((f) => <option key={f.id} value={f.id}>{f.razon_social}</option>)}
        </select>
        <label className={`${control} inline-flex cursor-pointer items-center gap-2`}>
          <input type="checkbox" checked={c.filtros.solo_favoritos} onChange={(e) => c.cambiar('solo_favoritos', e.target.checked)} />Favoritos
        </label>
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Categorías">
        {[{ id: '', nombre: 'Todas' }, ...(opciones?.categorias ?? [])].map((cat) => (
          <button key={cat.id} type="button" role="tab" aria-selected={String(c.filtros.categoria_id) === String(cat.id)}
            onClick={() => c.cambiar('categoria_id', cat.id)}
            className={`rounded-full border px-3 py-1 text-sm ${String(c.filtros.categoria_id) === String(cat.id) ? 'border-primario bg-primario text-primario-texto' : 'border-borde bg-superficie'}`}>
            {cat.nombre}
          </button>
        ))}
      </div>
      {c.error ? <MensajeError mensaje={c.error} alReintentar={c.recargar} /> : !c.datos ? <Cargando /> : (
        <GrillaProductos productos={c.productos} vacio="Sin resultados con estos filtros" alAbrir={exp.abrir} alFavorito={exp.favorito} />
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
