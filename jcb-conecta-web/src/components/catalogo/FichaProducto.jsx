import { ChevronLeft, ChevronRight, ClipboardList, Heart, Layers, Lock, Package, Pencil, Ruler, Tag, Video } from 'lucide-react'
import { useState } from 'react'
import useFicha from '../../hooks/useFicha'
import { PRODUCTO } from '../../utils/estados'
import { monto } from '../../utils/formato'
import { colorPrenda } from '../../utils/variantes'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import { Calificacion } from '../common/Estrellas'
import Insignia from '../common/Insignia'
import Modal from '../common/Modal'
import SolicitarCotizacion from '../cotizaciones/SolicitarCotizacion'
import EditorRapido from '../productos/EditorRapido'
import ImagenProducto from '../vida/ImagenProducto'
import Prenda from '../vida/Prenda'
import { EscalasPrecio, Seccion, TablaStock, VideoProducto } from './SeccionesFicha'
import TarjetaProducto from './TarjetaProducto'

/** Fotos del producto. Al pasar el puntero se acerca la zona señalada; con las flechas del teclado se cambia de foto. */
function Galeria({ imagenes, nombre, categoria, color }) {
  const [actual, setActual] = useState(0)
  const [zona, setZona] = useState(null)
  if (!imagenes.length) return <Prenda nombre={nombre} categoria={categoria} color={colorPrenda(color ?? '')} className="aspect-[4/3] w-full rounded-xl [&_path]:transition-all [&_path]:duration-300" />
  const foto = imagenes[Math.min(actual, imagenes.length - 1)]
  const mover = (d) => setActual((i) => (i + d + imagenes.length) % imagenes.length)
  const acercar = (e) => { const r = e.currentTarget.getBoundingClientRect(); setZona(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`) }
  return (
    <div className="flex flex-col gap-2" onKeyDown={(e) => { if (e.key === 'ArrowLeft') mover(-1); if (e.key === 'ArrowRight') mover(1) }}>
      <div className="relative overflow-hidden rounded-xl">
        <div onPointerMove={(e) => e.pointerType === 'mouse' && acercar(e)} onPointerLeave={() => setZona(null)} className="cursor-zoom-in">
          <div className="transition-transform duration-300" style={zona ? { transform: 'scale(1.9)', transformOrigin: zona } : undefined}>
            <ImagenProducto key={foto.id} src={foto.url} nombre={nombre} categoria={categoria} alt={`${nombre}, foto ${actual + 1} de ${imagenes.length}`} className="velo aspect-[4/3] w-full" />
          </div>
        </div>
        {imagenes.length > 1 && (
          <>
            <button type="button" onClick={() => mover(-1)} aria-label="Foto anterior" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-superficie/95 p-2 shadow transition hover:scale-110"><ChevronLeft className="size-5" /></button>
            <button type="button" onClick={() => mover(1)} aria-label="Foto siguiente" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-superficie/95 p-2 shadow transition hover:scale-110"><ChevronRight className="size-5" /></button>
          </>
        )}
      </div>
      {imagenes.length > 1 && (
        <div className="flex gap-2">
          {imagenes.map((img, i) => (
            <button key={img.id} type="button" onClick={() => setActual(i)} aria-label={`Foto ${i + 1}`} aria-pressed={i === actual}
              className={`size-14 overflow-hidden rounded-control border-2 transition hover:-translate-y-0.5 ${i === actual ? 'border-acento' : 'border-transparent opacity-70 hover:opacity-100'}`}>
              <ImagenProducto src={img.url} nombre={nombre} categoria={categoria} alt="" className="size-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Ficha del producto. admin: carga la ficha de JCB en lugar de la del catálogo.
 * esComprador habilita favoritos, perfil del fabricante y la cotización. El fabricante dueño (es_propio) edita aquí mismo;
 * con editarAlAbrir, la ficha se abre lista para cambiar.
 */
export default function FichaProducto({ id, admin = false, alCerrar, esComprador = false, alFavorito, alVerFabricante, alAbrir, alGuardado, editarAlAbrir = false, pie }) {
  const { ficha: f, setFicha, recargar } = useFicha(id, admin, { alFallar: alCerrar })
  // Lo elegido se guarda con el producto: al abrir otro, vuelve al inicio.
  const [estado, setEstado] = useState({ id: null })
  const mio = estado.id === f?.id ? estado : {}
  const elegir = (cambio) => setEstado((e) => ({ ...(e.id === f.id ? e : {}), id: f.id, ...cambio }))
  const editando = mio.editando ?? editarAlAbrir
  const cantidad = mio.cantidad ?? f?.pedido_minimo
  const cotiza = esComprador && f?.estado === PRODUCTO.PUBLICADO

  const favorito = async () => {
    const r = await alFavorito(f.id)
    if (r) setFicha({ ...f, favorito: r.favorito })
  }

  return (
    <Modal abierto={Boolean(id)} titulo={f?.nombre ?? 'Producto'} icono={Package} alCerrar={alCerrar} ancho="max-w-4xl" pie={pie?.(f)}>
      {!f ? <Cargando /> : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
            <Galeria key={f.id} imagenes={f.imagenes} nombre={f.nombre} categoria={f.categoria} color={mio.color} />
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><Insignia tono="neutro">{f.categoria}</Insignia>{(f.estado !== PRODUCTO.PUBLICADO || !esComprador) && <Insignia>{f.estado}</Insignia>}</div>
                {esComprador && <Boton variante="secundario" tamano="sm" onClick={favorito}><Heart key={String(f.favorito)} className={`size-4 ${f.favorito ? 'late fill-peligro text-peligro' : ''}`} aria-hidden />{f.favorito ? 'En favoritos' : 'Guardar'}</Boton>}
                {f.es_propio && !editando && <Boton variante="acento" tamano="sm" icono={Pencil} onClick={() => elegir({ editando: true })}>Cambiar precio, tallas y stock</Boton>}
              </div>
              {f.motivo_rechazo && <p className="rounded-control bg-peligro-fondo p-3 text-sm text-peligro"><b>JCB pidió corregir:</b> {f.motivo_rechazo}</p>}
              <div><span className="cifra text-3xl font-semibold">{monto(f.precio)}</span><span className="ml-2 text-sm text-texto-suave">por unidad, desde {f.pedido_minimo} u.</span></div>
              {f.variantes && (
                <div>
                  <div className="mb-2 text-sm">Color{mio.color ? <>: <b>{mio.color}</b></> : <span className="text-texto-suave"> · toca uno para ver sus tallas</span>}</div>
                  <div className="flex flex-wrap gap-2">
                    {f.variantes.colores.map((c) => (
                      <button key={c} type="button" onClick={() => elegir({ color: mio.color === c ? null : c })} aria-pressed={mio.color === c} title={c} aria-label={c}
                        className={`grid h-9 min-w-9 place-items-center rounded-full border-2 text-xs transition hover:scale-110 ${mio.color === c ? 'border-acento ring-2 ring-acento/40' : 'border-borde'} ${colorPrenda(c) ? '' : 'px-3'}`} style={{ background: colorPrenda(c) ?? undefined }}>{colorPrenda(c) ? '' : c}</button>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Tallas">
                    {f.variantes.tallas.map((t) => {
                      const n = (mio.color ? [mio.color] : f.variantes.colores).reduce((s, c) => s + (f.variantes.stock[`${c}|${t}`] ?? 0), 0)
                      return <span key={t} title={n ? `${n.toLocaleString('es-PE')} en stock` : 'Sin stock: se produce a pedido'} className={`min-w-14 rounded-control border px-2 py-1 text-center text-sm font-medium ${n ? 'border-exito/40 bg-exito-fondo text-exito' : 'border-dashed border-borde text-texto-suave'}`}>{t}<span className="block text-xs font-normal">{n ? n.toLocaleString('es-PE') : 'a pedido'}</span></span>
                    })}
                  </div>
                </div>
              )}
              {!f.variantes && f.tallas && <p className="text-sm">Tallas <b>{f.tallas}</b></p>}
              <button type="button" disabled={!alVerFabricante || !esComprador} onClick={() => alVerFabricante(f.fabricante.id)} className="rounded-xl border border-borde p-3 text-left text-sm transition enabled:hover:border-acento enabled:hover:bg-acento/8 disabled:cursor-default">
                <span className="flex items-center justify-between gap-2"><b className={esComprador && alVerFabricante ? 'nombre-vivo' : ''}>{f.fabricante.razon_social}</b><Insignia tono="info">{f.fabricante.plan}</Insignia></span>
                <span className="block text-texto-suave">{f.fabricante.rubro}</span>
                <Calificacion datos={f.fabricante.calificacion} />
                <span className="mt-1 flex items-center gap-1 text-xs text-texto-suave"><Lock className="size-3" aria-hidden />Dirección y contacto protegidos por JCB</span>
              </button>
            </div>
          </div>

          {f.es_propio && editando && <EditorRapido id={f.id} alCancelar={() => elegir({ editando: false })} alGuardado={() => { elegir({ editando: false }); recargar(); alGuardado?.() }} />}

          <Seccion titulo="Mientras más pides, menos pagas" icono={Tag} nota={`Pedido mínimo: ${f.pedido_minimo} u.`}>
            <EscalasPrecio escalas={f.escalas} cantidad={cantidad} alElegir={cotiza ? (n) => elegir({ cantidad: n }) : undefined} />
          </Seccion>
          {cotiza && (
            <Seccion titulo="Arma tu pedido" icono={ClipboardList}><SolicitarCotizacion key={f.id} ficha={f} cantidad={cantidad} color={mio.color} alCambiarCantidad={(n) => elegir({ cantidad: n })} /></Seccion>
          )}
          {f.variantes && !editando && (
            <Seccion titulo="Tallas, colores y stock" icono={Layers}><TablaStock variantes={f.variantes} minimo={f.pedido_minimo} elegido={mio.color} alElegir={(c) => elegir({ color: c })} /></Seccion>
          )}
          {Object.keys(f.especificaciones).length > 0 && (
            <Seccion titulo="Especificaciones técnicas" icono={Ruler}>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                {Object.entries(f.especificaciones).map(([k, v]) => <div key={k}><dt className="text-xs text-texto-suave">{k}</dt><dd className="font-medium">{v}</dd></div>)}
              </dl>
            </Seccion>
          )}
          {(f.video || !esComprador) && <Seccion titulo="Video del producto" icono={Video}><VideoProducto f={f} /></Seccion>}
          {esComprador && f.similares.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">También te puede servir</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {f.similares.map((s, i) => <TarjetaProducto key={s.id} indice={i} producto={s} alAbrir={alAbrir} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </Modal>
  )
}
