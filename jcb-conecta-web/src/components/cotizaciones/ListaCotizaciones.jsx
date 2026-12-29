import { Esqueleto } from '../common/Cargando'
import EstadoVacio from '../common/EstadoVacio'
import Paginacion from '../common/Paginacion'
import { GRILLA } from '../vida/TarjetaVisual'
import TarjetaCotizacion from './TarjetaCotizacion'

/** Cotizaciones en tarjetas, para los tres roles (D-60). ver: 'jcb' | 'comprador' | 'fabricante'. alAnular: solo JCB con nivel «Aprobar» (E44). */
export default function ListaCotizaciones({ filas, cargando, ver, alAbrir, alPdf, alAnular, vacio, paginacion, alCambiarPagina }) {
  if (cargando && !filas?.length) return <Esqueleto tarjetas />
  if (!filas?.length) return <EstadoVacio mensaje={vacio} />
  return (
    <>
      <div className={`${GRILLA} ${cargando ? 'opacity-70' : ''}`}>{filas.map((q, i) => <TarjetaCotizacion key={q.id} q={q} rol={ver} indice={i} alAbrir={alAbrir} alPdf={alPdf} alAnular={alAnular} />)}</div>
      <Paginacion paginacion={paginacion} alCambiar={alCambiarPagina} />
    </>
  )
}
