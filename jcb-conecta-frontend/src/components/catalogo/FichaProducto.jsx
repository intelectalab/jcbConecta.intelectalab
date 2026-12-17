import { Heart, ImageOff, Lock } from 'lucide-react'
import { useState } from 'react'
import useFicha from '../../hooks/useFicha'
import { duracion, monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import { Calificacion } from '../common/Estrellas'
import Insignia from '../common/Insignia'
import Modal from '../common/Modal'
import SolicitarCotizacion from '../cotizaciones/SolicitarCotizacion'
import TarjetaProducto from './TarjetaProducto'
import { PRODUCTO } from '../../utils/estados'

function Galeria({ imagenes, nombre }) {
  const [actual, setActual] = useState(0)
  if (!imagenes.length) {
    return <div className="flex aspect-[4/3] items-center justify-center rounded-tarjeta bg-superficie-alt text-texto-suave"><ImageOff className="size-10" aria-hidden /></div>
  }
  return (
    <div className="flex flex-col gap-2">
      <img src={imagenes[actual].url} alt={nombre} className="aspect-[4/3] w-full rounded-tarjeta object-cover" />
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
  const { ficha: f, setFicha } = useFicha(id, admin)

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

          <section>
            <h3 className="mb-2 text-sm font-semibold">Video del producto</h3>
            {f.video ? (
              <video src={f.video.url} controls preload="metadata" className="aspect-video max-h-80 w-full rounded-tarjeta bg-black object-contain" aria-label={`Video de ${f.nombre}`} />
            ) : <p className="text-sm text-texto-suave">Este producto no tiene video.</p>}
            <p className="mt-1 text-xs text-texto-suave">Duración máxima del video en el plan {f.plan_fabricante}: {duracion(f.video_max_plan)}</p>
          </section>

          {f.variantes && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Variantes y disponibilidad</h3>
              <p className="mb-2 text-xs text-texto-suave">Stock declarado por el fabricante (unidades).</p>
              <div className="overflow-x-auto">
                <table className="text-sm">
                  <thead><tr><th className="px-2 py-1 text-left font-medium">Color</th>{f.variantes.tallas.map((t) => <th key={t} className="px-2 py-1 font-medium">{t}</th>)}</tr></thead>
                  <tbody>
                    {f.variantes.colores.map((c) => (
                      <tr key={c} className="border-t border-borde">
                        <td className="px-2 py-1">{c}</td>
                        {f.variantes.tallas.map((t) => {
                          const s = f.variantes.stock[`${c}|${t}`]
                          return <td key={t} className="px-2 py-1 text-center">{s === undefined ? '—' : s === 0 ? <span className="text-peligro">Agotado</span> : s}</td>
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section>
            <h3 className="mb-2 text-sm font-semibold">Precios por volumen</h3>
            <table className="text-sm">
              <tbody>
                {f.escalas.map((e) => (
                  <tr key={e.desde} className="border-t border-borde">
                    <td className="py-1 pr-6">{e.hasta ? `${e.desde} a ${e.hasta} u.` : `${e.desde} u. o más`}</td>
                    <td className="py-1 font-medium">{monto(e.precio)} / ud</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-xs text-texto-suave">Escalas referenciales; el fabricante confirma en su cotización.</p>
          </section>

          {Object.keys(f.especificaciones).length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Especificaciones técnicas</h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
                {Object.entries(f.especificaciones).map(([k, v]) => <div key={k}><dt className="text-xs text-texto-suave">{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </section>
          )}

          {esComprador && f.estado === PRODUCTO.PUBLICADO && <SolicitarCotizacion ficha={f} />}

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
