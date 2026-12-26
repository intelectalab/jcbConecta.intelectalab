import { CheckCircle2, Clock, ImageOff, PauseCircle, XCircle } from 'lucide-react'
import { useState } from 'react'
import FichaProducto from '../../components/catalogo/FichaProducto'
import BarraFiltros from '../../components/common/BarraFiltros'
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
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { useModeracion } from '../../hooks/useCatalogoAdmin'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { duracion, monto } from '../../utils/formato'
import { PRODUCTO } from '../../utils/estados'
import { NombreEmpresa } from '../../components/vida/Enlaces'

/* Filtros y tarjetas dinámicas de «Todos los productos» (la API los envía todos). */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (p) => p.estado, opciones: Object.values(PRODUCTO).map((e) => ({ value: e, label: e })) },
  { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (p) => p.fabricante },
  { clave: 'categoria', etiqueta: 'Categoría', todos: 'Todas las categorías', valor: (p) => p.categoria },
]
const TARJETAS = [
  { clave: 'en_revision', prueba: (p) => p.estado === PRODUCTO.EN_REVISION },
  { clave: 'publicados', prueba: (p) => p.estado === PRODUCTO.PUBLICADO },
  { clave: 'rechazados', prueba: (p) => p.estado === PRODUCTO.RECHAZADO },
  { clave: 'pausados', prueba: (p) => p.estado === PRODUCTO.PAUSADO },
]
const TEXTO = (p) => [p.nombre, p.categoria, p.fabricante]

function Miniatura({ src }) {
  return src ? <img src={src} alt="" className="size-10 rounded-control object-cover" />
    : <span className="flex size-10 items-center justify-center rounded-control bg-superficie-alt"><ImageOff className="size-4 text-texto-suave" aria-hidden /></span>
}

export default function CatalogoVideos() {
  const r = useModeracion()
  const [ficha, setFicha] = useState(null)
  const [rechazo, setRechazo] = useState(null)
  const [motivo, setMotivo] = useState('')
  const f = useFiltrosLista(r.datos?.productos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const moderar = async (id, decision, mot) => {
    if (await r.moderar(id, decision, mot)) { setFicha(null); setRechazo(null) }
  }

  const columnas = [
    { clave: 'p', titulo: 'Producto', render: (p) => <button type="button" onClick={() => setFicha(p.id)} className="flex items-center gap-3 text-left"><Miniatura src={p.imagen} /><span><span className="block font-medium">{p.nombre}</span><span className="text-xs text-texto-suave">{p.categoria}</span></span></button> },
    { clave: 'fabricante', titulo: 'Fabricante', render: (p) => <NombreEmpresa tipo="fabricante" id={p.fabricante_id}>{p.fabricante}</NombreEmpresa> },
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
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TarjetaIndicador etiqueta="En revisión" icono={Clock} detalle="Por moderar" {...tarjeta('en_revision')} />
          <TarjetaIndicador etiqueta="Publicados" icono={CheckCircle2} detalle="Visibles para compradores" {...tarjeta('publicados')} />
          <TarjetaIndicador etiqueta="Rechazados" icono={XCircle} detalle="El fabricante debe corregir" {...tarjeta('rechazados')} />
          <TarjetaIndicador etiqueta="Pausados" icono={PauseCircle} detalle="Ocultos del catálogo" {...tarjeta('pausados')} />
        </div>
        <BarraFiltros f={f} placeholder="Buscar producto, categoría o fabricante" />
        <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando}
          vacio={f.activos ? 'Ningún producto coincide con los filtros.' : 'Aún no hay productos.'} />
      </Tarjeta>
      <FichaProducto id={ficha} admin alCerrar={() => setFicha(null)} pie={accionesModeracion} />
      <Modal abierto={Boolean(rechazo)} titulo="Rechazar producto" alCerrar={() => setRechazo(null)}
        pie={<><Boton variante="secundario" onClick={() => setRechazo(null)}>Cancelar</Boton><Boton variante="peligro" onClick={() => moderar(rechazo, 'rechazar', motivo || null)}>Rechazar</Boton></>}>
        <Campo etiqueta="Motivo (lo verá el fabricante)" como="textarea" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </Modal>
    </div>
  )
}
