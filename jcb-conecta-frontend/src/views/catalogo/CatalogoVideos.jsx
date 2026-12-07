import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import FichaProducto from '../../components/catalogo/FichaProducto'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import { useModeracion } from '../../hooks/useCatalogoAdmin'
import { duracion, monto } from '../../utils/formato'
import { PRODUCTO } from '../../utils/estados'

function Miniatura({ src }) {
  return src ? <img src={src} alt="" className="size-10 rounded-control object-cover" />
    : <span className="flex size-10 items-center justify-center rounded-control bg-superficie-alt"><ImageOff className="size-4 text-texto-suave" aria-hidden /></span>
}

export default function CatalogoVideos() {
  const r = useModeracion()
  const [ficha, setFicha] = useState(null)
  const [rechazo, setRechazo] = useState(null)
  const [motivo, setMotivo] = useState('')

  const moderar = async (id, decision, mot) => {
    if (await r.moderar(id, decision, mot)) { setFicha(null); setRechazo(null) }
  }

  const columnas = [
    { clave: 'p', titulo: 'Producto', render: (p) => <button type="button" onClick={() => setFicha(p.id)} className="flex items-center gap-3 text-left"><Miniatura src={p.imagen} /><span><span className="block font-medium">{p.nombre}</span><span className="text-xs text-texto-suave">{p.categoria}</span></span></button> },
    { clave: 'fabricante', titulo: 'Fabricante' },
    { clave: 'precio', titulo: 'Precio', render: (p) => monto(p.precio) },
    { clave: 'pedido_minimo', titulo: 'MOQ' },
    { clave: 'video', titulo: 'Video', render: (p) => duracion(p.video_segundos) },
    { clave: 'estado', titulo: 'Estado', render: (p) => <Insignia>{p.estado}</Insignia> },
  ]

  const accionesModeracion = (f) => f?.estado === PRODUCTO.EN_REVISION && (
    <><Boton variante="secundario" onClick={() => { setMotivo(''); setRechazo(f.id) }}>Rechazar</Boton><Boton onClick={() => moderar(f.id, 'publicar')}>Publicar</Boton></>
  )

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Catálogo y videos" descripcion="Moderación de productos y videos antes de publicarlos a los compradores."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      <Tarjeta titulo="Pendientes de moderación" acciones={<Insignia tono="aviso">{r.datos?.pendientes.length ?? 0}</Insignia>}>
        {!r.datos?.pendientes.length ? <EstadoVacio mensaje="Todo el catálogo está moderado" /> : (
          <ul className="divide-y divide-borde">
            {r.datos.pendientes.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                <Miniatura src={p.imagen} />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setFicha(p.id)}>
                  <div className="font-medium">{p.nombre}</div>
                  <div className="text-xs text-texto-suave">{p.fabricante} · {monto(p.precio)} · video {duracion(p.video_segundos)}</div>
                </button>
                <Boton tamano="sm" onClick={() => moderar(p.id, 'publicar')}>Publicar</Boton>
                <Boton variante="secundario" tamano="sm" onClick={() => { setMotivo(''); setRechazo(p.id) }}>Rechazar</Boton>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
      <Tarjeta titulo="Todos los productos">
        <Tabla columnas={columnas} filas={r.datos?.productos} cargando={r.cargando} vacio="Aún no hay productos." />
      </Tarjeta>
      <FichaProducto id={ficha} admin alCerrar={() => setFicha(null)} pie={accionesModeracion} />
      <Modal abierto={Boolean(rechazo)} titulo="Rechazar producto" alCerrar={() => setRechazo(null)}
        pie={<><Boton variante="secundario" onClick={() => setRechazo(null)}>Cancelar</Boton><Boton variante="peligro" onClick={() => moderar(rechazo, 'rechazar', motivo || null)}>Rechazar</Boton></>}>
        <Campo etiqueta="Motivo (lo verá el fabricante)" como="textarea" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </Modal>
    </div>
  )
}
