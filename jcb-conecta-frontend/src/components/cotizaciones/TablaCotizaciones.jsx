import { ImageOff } from 'lucide-react'
import { fecha, monto } from '../../utils/formato'
import Insignia from '../common/Insignia'
import Tabla from '../common/Tabla'

/** Tabla de cotizaciones. ver: 'jcb' | 'comprador' | 'fabricante' (oculta la columna de la propia empresa). */
export default function TablaCotizaciones({ filas, cargando, ver, alAbrir, vacio }) {
  const columnas = [
    { clave: 'n', titulo: 'N.º', render: (q) => <button type="button" className="text-left" onClick={() => alAbrir(q.id)}><b className="text-primario">{q.codigo}</b><div className="text-xs text-texto-suave">{fecha(q.fecha)}</div></button> },
    ...(ver !== 'comprador' ? [{ clave: 'comprador', titulo: 'Comprador', render: (q) => <>{q.comprador}<div className="text-xs text-texto-suave">{q.ciudad}</div></> }] : []),
    ...(ver !== 'fabricante' ? [{ clave: 'fabricante', titulo: 'Fabricante' }] : []),
    {
      clave: 'producto', titulo: 'Producto', render: (q) => (
        <div className="flex items-center gap-2">
          {q.imagen ? <img src={q.imagen} alt="" className="size-9 rounded-control object-cover" /> : <span className="flex size-9 items-center justify-center rounded-control bg-superficie-alt"><ImageOff className="size-4 text-texto-suave" aria-hidden /></span>}
          <span>{q.producto}{q.solicita_muestra && <span className="block"><Insignia tono="neutro">Con muestra</Insignia></span>}</span>
        </div>
      ),
    },
    { clave: 'cantidad', titulo: 'Cant.' },
    { clave: 'precio', titulo: 'Precio ofertado', render: (q) => (q.precio != null ? <>{monto(q.precio)}<div className="text-xs text-texto-suave">{q.plazo_dias} días</div></> : '—') },
    { clave: 'estado', titulo: 'Estado', render: (q) => <><Insignia>{q.estado}</Insignia>{q.contraoferta_pendiente && <div className="mt-1 text-xs text-aviso">Contraoferta pendiente</div>}{q.orden && <div className="mt-1 text-xs">Orden {q.orden}</div>}</> },
  ]
  return <Tabla columnas={columnas} filas={filas} cargando={cargando} vacio={vacio} />
}
