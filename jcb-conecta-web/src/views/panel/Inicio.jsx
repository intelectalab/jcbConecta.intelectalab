import { Banknote, FileText, Gift, Package, Plus, Search, ShieldCheck, Star, Tag } from 'lucide-react'
import { useNavigate } from '@/navegacion'
import GrillaProductos from '../../components/catalogo/GrillaProductos'
import ModalesExploracion from '../../components/catalogo/ModalesExploracion'
import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import EstadoVacio from '../../components/common/EstadoVacio'
import { Calificacion } from '../../components/common/Estrellas'
import GraficoBarras from '../../components/common/GraficoBarras'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { BarraAvance } from '../../components/ordenes/Avance'
import BienvenidaRol from '../../components/vida/BienvenidaRol'
import { NombreProducto } from '../../components/vida/Enlaces'
import ImagenProducto from '../../components/vida/ImagenProducto'
import useExploracion from '../../hooks/useExploracion'
import useRutas from '../../hooks/useRutas'
import { useInicio } from '../../hooks/usePaneles'
import { duracion, fecha, monto, serieMensual } from '../../utils/formato'

/** Inicio del comprador y del fabricante: indicadores, accesos y Recomienda y gana. */
export default function Inicio() {
  const r = useInicio()
  const exp = useExploracion(() => r.recargar())
  if (r.error) return <MensajeError mensaje={r.error} alReintentar={r.recargar} />
  if (!r.datos) return <Cargando />
  return r.datos.tipo === 'comprador' ? <><InicioComprador d={r.datos} exp={exp} /><ModalesExploracion exp={exp} /></> : <InicioFabricante d={r.datos} />
}

/**
 * Los indicadores del inicio son contadores de la API (las listas de abajo traen solo los primeros registros):
 * al pulsarlos llevan a la pantalla donde se ve el detalle, si el menú del usuario la incluye,
 * ya filtrada por la tarjeta equivalente cuando la hay.
 */
function useIrA() {
  const navegar = useNavigate()
  const puede = useRutas()
  return (ruta, tarjeta) => (puede(ruta) ? { alSeleccionar: () => navegar(ruta, tarjeta ? { state: { tarjeta } } : undefined), pista: 'Ver el detalle' } : {})
}

function BannerReferidos({ r }) {
  const navegar = useNavigate()
  return (
    <>
      {r.premio_hasta && (
        <p className="rounded-control border border-aviso bg-aviso-fondo px-3 py-2 text-sm text-aviso">
          Tienes el plan <b>{r.plan}</b> como premio por tus recomendaciones hasta el <b>{fecha(r.premio_hasta)}</b>. Después volverás a tu plan <b>{r.plan_base}</b>.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-borde border-l-4 border-l-aviso bg-superficie p-4">
        <div className="flex items-center gap-3">
          <span className="rounded-control bg-aviso-fondo p-2 text-aviso"><Gift className="size-5" aria-hidden /></span>
          <div>
            <b>Recomienda y gana</b>
            <div className="text-xs text-texto-suave">{r.puntos} puntos · nivel {r.nivel.nivel} · {r.nivel.calificados} referidos calificados
              {r.proximo ? ` · te faltan ${r.proximo.faltan} pts para «${r.proximo.nombre}»` : ''}</div>
          </div>
        </div>
        <Boton tamano="sm" onClick={() => navegar('/recomienda-y-gana')}>Ver programa</Boton>
      </div>
    </>
  )
}

function InicioComprador({ d, exp }) {
  const navegar = useNavigate()
  const irA = useIrA()
  const i = d.indicadores
  return (
    <div className="flex flex-col gap-4">
      <BienvenidaRol rol="comprador" nombre={d.empresa.contacto?.split(' ')[0]} detalle={[d.empresa.razon_social, d.empresa.ciudad].filter(Boolean).join(' · ')}
        tareas={[
          { n: i.por_aceptar, uno: 'oferta lista para que decidas', varios: 'ofertas listas para que decidas', ruta: '/mis-cotizaciones', tarjeta: 'por_decidir', icono: Tag },
          { n: i.ordenes_en_curso, uno: 'pedido en camino: mira en qué va', varios: 'pedidos en camino: mira en qué van', ruta: '/mis-ordenes', tarjeta: 'en_curso', icono: ShieldCheck, informativa: true },
        ]}
        libre={{ icono: Search, titulo: 'Encuentra tu próxima prenda', texto: 'Explora el catálogo y pide precio en un minuto.', ruta: '/catalogo' }} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <TarjetaIndicador etiqueta="Cotizaciones del mes" icono={FileText} valor={`${i.cotizaciones_mes}${i.limite != null ? ` / ${i.limite}` : ''}`} detalle={`Plan ${i.plan}`} {...irA('/mis-cotizaciones')} />
        <TarjetaIndicador etiqueta="Órdenes en curso" icono={ShieldCheck} valor={i.ordenes_en_curso} detalle={`${i.ordenes} en total`} {...irA('/mis-ordenes', 'en_curso')} />
        <TarjetaIndicador etiqueta="Por aceptar" icono={Tag} valor={i.por_aceptar} detalle="Cotizaciones respondidas" {...irA('/mis-cotizaciones', 'por_decidir')} />
        <TarjetaIndicador etiqueta="Anticipos" icono={Banknote} valor={monto(i.anticipos_activos)} detalle="Activos" {...irA('/mis-anticipos')} />
      </div>
      <BannerReferidos r={d.referidos} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Mis compras por mes (US$)"><GraficoBarras datos={serieMensual(d.compras_por_mes)} formato={monto} /></Tarjeta>
        <Tarjeta titulo="Mis favoritos" acciones={<Boton tamano="sm" variante="fantasma" onClick={() => navegar('/favoritos')}>Ver todos</Boton>}>
          {!d.favoritos.length ? <EstadoVacio mensaje="Sin favoritos aún." /> : (
            <ul className="flex flex-col divide-y divide-borde">
              {d.favoritos.map((p) => (
                <li key={p.id}><button type="button" onClick={() => exp.abrir(p.id)} className="flex w-full items-center gap-3 py-2 text-left text-sm">
                  <ImagenProducto src={p.imagen} nombre={p.nombre} categoria={p.categoria} alt="" className="size-12 shrink-0 rounded-control" />
                  <span><b>{p.nombre}</b><span className="block text-xs text-texto-suave">{p.fabricante.razon_social} · {monto(p.precio)}</span></span>
                </button></li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
      <Tarjeta titulo="Recomendados para ti" acciones={<Boton tamano="sm" variante="fantasma" onClick={() => navegar('/recomendados')}>Ver todos</Boton>}>
        <GrillaProductos productos={d.recomendados} vacio="Aún no hay productos publicados." alAbrir={exp.abrir} alFavorito={exp.favorito} />
      </Tarjeta>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Mis órdenes" acciones={d.ordenes.length < i.ordenes && <Boton tamano="sm" variante="fantasma" onClick={() => navegar('/mis-ordenes')}>Ver las {i.ordenes}</Boton>}>
          {!d.ordenes.length ? <EstadoVacio mensaje="Sin órdenes." /> : (
            <ul className="flex flex-col divide-y divide-borde">
              {d.ordenes.map((o) => (
                <li key={o.id}><button type="button" onClick={() => navegar(`/mis-ordenes/${o.id}`)} className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm">
                  <span><b>{o.codigo}</b> · {o.producto}<span className="block text-xs text-texto-suave">{o.logistica}</span></span>
                  <BarraAvance hito={o.hito} ancho="w-24" />
                </button></li>
              ))}
            </ul>
          )}
        </Tarjeta>
        <Tarjeta titulo="Cotizaciones por responder" acciones={d.por_aceptar.length < i.por_aceptar && <Boton tamano="sm" variante="fantasma" onClick={() => navegar('/mis-cotizaciones')}>Ver las {i.por_aceptar}</Boton>}>
          {!d.por_aceptar.length ? <EstadoVacio mensaje="Nada pendiente." /> : (
            <ul className="flex flex-col divide-y divide-borde">
              {d.por_aceptar.map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span><b>{q.codigo}</b> · {q.producto}<span className="block text-xs text-texto-suave">Oferta {monto(q.precio)} · {q.plazo_dias} días</span></span>
                  <Boton tamano="sm" onClick={() => navegar(`/mis-cotizaciones?abrir=${q.id}`)}>Revisar</Boton>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </div>
  )
}

function InicioFabricante({ d }) {
  const navegar = useNavigate()
  const irA = useIrA()
  const i = d.indicadores
  const usoProductos = i.limite_productos ? Math.round((i.productos / i.limite_productos) * 100) : 0
  return (
    <div className="flex flex-col gap-4">
      <BienvenidaRol rol="fabricante" nombre={d.empresa.razon_social} detalle={[d.empresa.rubro, d.empresa.punto_produccion].filter(Boolean).join(' · ')}
        tareas={[
          { n: i.solicitudes, uno: 'comprador espera tu precio', varios: 'compradores esperan tu precio', ruta: '/solicitudes', tarjeta: 'por_responder', icono: Tag },
          { n: i.ordenes_activas, uno: 'orden en marcha: actualiza su avance', varios: 'órdenes en marcha: actualiza su avance', ruta: '/mis-ordenes', tarjeta: 'en_curso', icono: ShieldCheck, informativa: true },
        ]}
        libre={{ icono: Plus, titulo: 'Haz que te encuentren', texto: 'Sube un producto o actualiza tus tallas y stock.', ruta: '/mis-productos' }} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <TarjetaIndicador etiqueta="Solicitudes nuevas" icono={FileText} valor={i.solicitudes} detalle="Por cotizar" {...irA('/solicitudes', 'por_responder')} />
        <TarjetaIndicador etiqueta="Órdenes activas" icono={ShieldCheck} valor={i.ordenes_activas} detalle={`${i.ordenes} en total`} {...irA('/mis-ordenes', 'en_curso')} />
        <TarjetaIndicador etiqueta="Productos" icono={Package} valor={`${i.productos}${i.limite_productos ? ` / ${i.limite_productos}` : ''}`} detalle={`Plan ${i.plan}`} {...irA('/mis-productos')} />
        <TarjetaIndicador etiqueta="Calificación" icono={Star} valor={i.calificacion.promedio ? i.calificacion.promedio.toLocaleString('es-PE', { minimumFractionDigits: 1 }) : '—'}
          detalle={`${i.calificacion.entregados} pedidos entregados`} a="/perfil-fabricante" />
      </div>
      <BannerReferidos r={d.referidos} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Ventas por mes (US$)"><GraficoBarras datos={serieMensual(d.ventas_por_mes)} formato={monto} /></Tarjeta>
        <Tarjeta titulo="Mis productos más vistos" acciones={<span className="text-xs text-texto-suave">Este mes</span>}>
          {!d.mas_vistos.length ? <EstadoVacio mensaje="Sube tu primer producto." /> : (
            <ul className="flex flex-col divide-y divide-borde">
              {d.mas_vistos.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                  <ImagenProducto src={p.imagen} nombre={p.nombre} categoria={p.categoria} alt="" className="size-12 shrink-0 rounded-control" />
                  <span className="flex-1"><NombreProducto id={p.id} className="font-semibold">{p.nombre}</NombreProducto><span className="block text-xs text-texto-suave">{p.vistas} vistas este mes</span></span>
                  <span className="text-xs text-texto-suave">{p.cotizaciones} cotiz.</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Solicitudes por cotizar" acciones={d.solicitudes.length < i.solicitudes && <Boton tamano="sm" variante="fantasma" onClick={() => navegar('/solicitudes')}>Ver las {i.solicitudes}</Boton>}>
          {!d.solicitudes.length ? <EstadoVacio mensaje="No tienes solicitudes pendientes." /> : (
            <ul className="flex flex-col divide-y divide-borde">
              {d.solicitudes.map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span><b>{q.codigo}</b> · {q.producto}<span className="block text-xs text-texto-suave">{q.cantidad.toLocaleString('es-PE')} u. · {q.ciudad}</span></span>
                  <Boton tamano="sm" onClick={() => navegar(`/solicitudes?abrir=${q.id}`)}>Cotizar</Boton>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
        <Tarjeta titulo={`Uso de tu plan ${d.plan.nombre}`}>
          <div className="flex flex-col gap-3 text-sm">
            <div>
              <div className="flex justify-between"><span>Productos</span><b>{i.productos}{i.limite_productos ? ` / ${i.limite_productos}` : ''}</b></div>
              <div className="mt-1 h-1.5 rounded-full bg-superficie-alt"><div className="h-full rounded-full bg-primario" style={{ width: `${Math.min(100, usoProductos)}%` }} /></div>
            </div>
            <div className="flex justify-between"><span>Duración máxima de video</span><b>{duracion(d.plan.video_max_segundos)}</b></div>
            <div className="flex justify-between"><span>Nivel de recomendación</span><b>{d.plan.nivel_recomendacion ?? '—'} / 3</b></div>
            <div className="flex items-center justify-between"><span>Calificación</span><Calificacion datos={i.calificacion} /></div>
            <div><Boton tamano="sm" variante="secundario" onClick={() => navegar('/mi-membresia')}>Ver planes</Boton></div>
          </div>
        </Tarjeta>
      </div>
    </div>
  )
}
