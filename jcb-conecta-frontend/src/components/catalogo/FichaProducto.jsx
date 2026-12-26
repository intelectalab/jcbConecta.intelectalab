import { ChevronLeft, ChevronRight, ClipboardList, Heart, ImageOff, Layers, Lock, Ruler, Tag, Video } from 'lucide-react'
import { useState } from 'react'
import useFicha from '../../hooks/useFicha'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import { Calificacion } from '../common/Estrellas'
import Insignia from '../common/Insignia'
import Modal from '../common/Modal'
import SolicitarCotizacion from '../cotizaciones/SolicitarCotizacion'
import { EscalasPrecio, Seccion, TablaStock, VideoProducto } from './SeccionesFicha'
import TarjetaProducto from './TarjetaProducto'
import { PRODUCTO } from '../../utils/estados'

function Galeria({ imagenes, nombre }) {
  const [actual, setActual] = useState(0)
  if (!imagenes.length) {
    return <div className="flex aspect-[4/3] items-center justify-center rounded-tarjeta bg-superficie-alt text-texto-suave"><ImageOff className="size-10" aria-hidden /></div>
  }
  const mover = (d) => setActual((i) => (i + d + imagenes.length) % imagenes.length)
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <img src={imagenes[actual].url} alt={`${nombre}, foto ${actual + 1} de ${imagenes.length}`} className="aspect-[4/3] w-full rounded-tarjeta object-cover" />
        {imagenes.length > 1 && (
          <>
            <button type="button" onClick={() => mover(-1)} aria-label="Foto anterior" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-superficie/90 p-1.5 shadow hover:bg-superficie"><ChevronLeft className="size-5" /></button>
            <button type="button" onClick={() => mover(1)} aria-label="Foto siguiente" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-superficie/90 p-1.5 shadow hover:bg-superficie"><ChevronRight className="size-5" /></button>
            <span className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 py-0.5 text-xs text-white">{actual + 1} / {imagenes.length}</span>
          </>
        )}
      </div>
      {imagenes.length > 1 && (
        <div className="flex gap-2">
          {imagenes.map((img, i) => (
            <button key={img.id} type="button" onClick={() => setActual(i)} aria-label={`Vista ${i + 1}`}
              className={`size-14 overflow-hidden rounded-control border-2 ${i === actual ? 'border-primario' : 'border-transparent'}`}>
              <img src={img.url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Ficha del producto. admin: carga la ficha de JCB en lugar de la del catálogo.
 * esComprador habilita favoritos y el perfil del fabricante.
 */
export default function FichaProducto({ id, admin = false, alCerrar, esComprador = false, alFavorito, alVerFabricante, alAbrir, pie }) {
  const { ficha: f, setFicha } = useFicha(id, admin, alCerrar)
  // La cantidad que escribe el comprador resalta su escala de precio (V2). Se guarda con el producto: al abrir otro, vuelve al mínimo.
  const [elegida, setElegida] = useState({ id: null, cantidad: null })

  const favorito = async () => {
    const r = await alFavorito(f.id)
    if (r) setFicha({ ...f, favorito: r.favorito })
  }

  return (
    <Modal abierto={Boolean(id)} titulo={f?.nombre ?? 'Producto'} alCerrar={alCerrar} ancho="max-w-4xl" pie={pie?.(f)}>
      {!f ? <Cargando /> : (
        <div className="flex flex-col gap-5">
          {/* E48: galería e información lado a lado y alineadas arriba; el video va debajo, a todo el ancho. */}
          <div className="grid items-start gap-5 md:grid-cols-2">
            <Galeria imagenes={f.imagenes} nombre={f.nombre} />
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2"><Insignia tono="neutro">{f.categoria}</Insignia>{f.estado !== PRODUCTO.PUBLICADO && <Insignia>{f.estado}</Insignia>}</div>
                {esComprador && <Boton variante="secundario" tamano="sm" icono={Heart} onClick={favorito}>{f.favorito ? 'En favoritos' : 'Guardar'}</Boton>}
              </div>
              {f.motivo_rechazo && <p className="rounded-control bg-peligro-fondo p-2 text-sm text-peligro">Motivo del rechazo: {f.motivo_rechazo}</p>}
              <div className="text-2xl font-semibold">{monto(f.precio)} <span className="text-sm font-normal text-texto-suave">por unidad</span></div>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-texto-suave">Pedido mínimo</dt><dd className="font-medium">{f.pedido_minimo} unidades</dd>
                <dt className="text-texto-suave">Tallas</dt><dd className="font-medium">{f.tallas || '—'}</dd>
                {f.variantes && <><dt className="text-texto-suave">Colores</dt><dd className="font-medium">{f.variantes.colores.join(', ')}</dd></>}
              </dl>
              <div className="rounded-tarjeta border border-borde p-3 text-sm">
                <div className="flex items-center justify-between"><b>{f.fabricante.razon_social}</b><Insignia tono="info">{f.fabricante.plan}</Insignia></div>
                <div className="text-texto-suave">{f.fabricante.rubro}</div>
                <Calificacion datos={f.fabricante.calificacion} />
                <div className="mt-1 flex items-center gap-1 text-xs text-texto-suave"><Lock className="size-3" aria-hidden />Dirección y contacto protegidos por JCB</div>
                {esComprador && alVerFabricante && <Boton variante="fantasma" tamano="sm" className="mt-2 px-0" onClick={() => alVerFabricante(f.fabricante.id)}>Ver perfil del fabricante</Boton>}
              </div>
            </div>
          </div>

          {f.variantes && (
            <Seccion titulo="Tallas, colores y stock" icono={Layers}><TablaStock variantes={f.variantes} minimo={f.pedido_minimo} /></Seccion>
          )}

          <Seccion titulo="Precios por volumen" icono={Tag} nota={`Pedido mínimo: ${f.pedido_minimo} u.`}>
            <EscalasPrecio escalas={f.escalas} cantidad={elegida.id === f.id ? elegida.cantidad : f.pedido_minimo} />
          </Seccion>

          {Object.keys(f.especificaciones).length > 0 && (
            <Seccion titulo="Especificaciones técnicas" icono={Ruler}>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                {Object.entries(f.especificaciones).map(([k, v]) => <div key={k}><dt className="text-xs text-texto-suave">{k}</dt><dd className="font-medium">{v}</dd></div>)}
              </dl>
            </Seccion>
          )}

          <Seccion titulo="Video del producto" icono={Video}><VideoProducto f={f} /></Seccion>

          {esComprador && f.estado === PRODUCTO.PUBLICADO && (
            <Seccion titulo="Pide tu cotización" icono={ClipboardList}><SolicitarCotizacion ficha={f} alCambiarCantidad={(cantidad) => setElegida({ id: f.id, cantidad })} /></Seccion>
          )}

          {esComprador && f.similares.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Productos similares</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {f.similares.map((s) => <TarjetaProducto key={s.id} producto={s} alAbrir={alAbrir} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </Modal>
  )
}
