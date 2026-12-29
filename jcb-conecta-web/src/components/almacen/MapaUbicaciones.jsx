import ImagenProducto from '../vida/ImagenProducto'

/**
 * Mapa del almacén: una casilla por ubicación. ubicaciones: [{ id, codigo }]. guardado: [{ ubicacion, unidades, producto?, imagen? }] (varios por casilla).
 * alTocar(ubicacion). soloOcupadas: las vacías no responden (al consultar); al guardar, se puede elegir cualquiera.
 */
export default function MapaUbicaciones({ ubicaciones, guardado, elegida, alTocar, soloOcupadas = false }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {ubicaciones.map((u, i) => {
        const aqui = guardado.filter((g) => g.ubicacion === u.codigo)
        const unidades = aqui.reduce((t, g) => t + g.unidades, 0)
        const activa = elegida === u.codigo
        return (
          <button key={u.codigo} type="button" aria-pressed={activa} disabled={soloOcupadas && !aqui.length} onClick={() => alTocar(u)} style={{ '--i': i }}
            aria-label={`${u.codigo}: ${aqui.length ? `${unidades.toLocaleString('es-PE')} unidades, ${aqui.length} ${aqui.length === 1 ? 'pedido' : 'pedidos'}` : 'libre'}`}
            className={`entra relative flex aspect-square min-w-0 flex-col justify-end overflow-hidden rounded-tarjeta border-2 text-xs transition enabled:active:scale-95 ${activa ? 'border-acento ring-2 ring-acento/40' : aqui.length ? 'border-primario/25 hover:border-acento' : 'border-dashed border-borde enabled:hover:border-acento'} ${aqui.length ? 'bg-superficie-alt' : 'bg-superficie'}`}>
            {aqui[0]?.producto && <ImagenProducto src={aqui[0].imagen} nombre={aqui[0].producto} alt="" className="absolute inset-0 size-full" />}
            {aqui.length > 1 && <span className="absolute right-1 top-1 rounded-full bg-acento px-1.5 py-0.5 font-semibold text-acento-texto">{aqui.length}</span>}
            <span className={`relative w-full px-1 py-1 text-center font-semibold leading-tight ${aqui.length ? 'bg-primario/90 text-primario-texto' : 'my-auto text-texto-suave'}`}>
              <span className="block truncate">{u.codigo}</span>{aqui.length > 0 && <span className="block font-normal">{unidades.toLocaleString('es-PE')} u.</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
