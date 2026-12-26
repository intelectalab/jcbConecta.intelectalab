import { ImageOff, Lock } from 'lucide-react'
import { fecha, monto } from '../../../utils/formato'
import Boton from '../../common/Boton'
import { Calificacion } from '../../common/Estrellas'
import Estrellas from '../../common/Estrellas'
import Insignia from '../../common/Insignia'
import Tarjeta from '../../common/Tarjeta'
import { NombreCotizacion, NombreEmpresa, NombreProducto } from '../../vida/Enlaces'
import { BarraAvance, InsigniaRiesgo } from '../Avance'
import { Link } from 'react-router-dom'
import { useRutaCasos } from '../../../hooks/useCasos'

/** Pestaña Resumen: producto, partes, modalidad, riesgo, recepción, reclamos y casos (P-57) y calificación. */
export default function Resumen({ o, alNuevoCaso, alCalificar }) {
  const p = o.permisos
  const rutaCasos = useRutaCasos()
  const puedeAbrir = Object.values(p.casos ?? {}).some((motivo) => motivo === null)
  const siguiente = o.hitos.find((h) => h.numero === o.hito + 1)
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Producto">
          <div className="flex gap-4">
            {o.producto.imagen ? <img src={o.producto.imagen} alt="" className="size-28 shrink-0 rounded-control object-cover" />
              : <span className="flex size-28 shrink-0 items-center justify-center rounded-control bg-superficie-alt"><ImageOff className="size-6 text-texto-suave" aria-hidden /></span>}
            <div className="text-sm">
              <NombreProducto id={o.producto.id} className="text-base font-bold">{o.producto.nombre}</NombreProducto>
              <div className="text-xs text-texto-suave">{o.producto.categoria}{o.producto.tallas ? ` · tallas ${o.producto.tallas}` : ''}</div>
              <div className="mt-2">{o.cantidad.toLocaleString('es-PE')} unidades x {monto(o.montos.precio_unitario)}</div>
              <div className="text-xs text-texto-suave">Cotización <NombreCotizacion id={o.cotizacion_id}>{o.cotizacion}</NombreCotizacion> · Incoterm {o.incoterm ?? 'por definir'}</div>
              <div className="text-xs text-texto-suave">{o.condicion_pago} · plazo {o.plazo_dias} días</div>
            </div>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Partes">
          <div className="flex flex-col gap-3 text-sm">
            <div><NombreEmpresa tipo="comprador" id={o.comprador.id} className="font-bold">{o.comprador.razon_social}</NombreEmpresa><div className="text-xs text-texto-suave">Comprador · {o.comprador.ciudad} · plan {o.comprador.plan}</div></div>
            <div><NombreEmpresa tipo="fabricante" id={o.fabricante.id} className="font-bold">{o.fabricante.razon_social}</NombreEmpresa><div className="flex flex-wrap items-center gap-2 text-xs text-texto-suave">Fabricante · {o.fabricante.rubro}<Calificacion datos={o.fabricante.calificacion} compacta /></div></div>
            <p className="rounded-control bg-superficie-alt p-2 text-xs text-texto-suave">Los datos de contacto directo permanecen protegidos por JCB.</p>
          </div>
        </Tarjeta>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Modalidad comercial" acciones={<Insignia tono="aviso"><Lock className="mr-1 size-3" aria-hidden />Bloqueada</Insignia>}>
          <b>{o.modalidad.nombre}</b>
          {o.modalidad.monto_jcb != null && (
            <div className="mt-2 flex justify-between text-sm">
              <span>{o.modalidad.clave === 'A' ? 'Comisión' : 'Margen'} ({o.modalidad.porcentaje} %)</span><b>{monto(o.modalidad.monto_jcb)}</b>
            </div>
          )}
          {o.montos.total_comprador != null && <div className="mt-1 flex justify-between text-sm"><span>Total de la orden</span><b>{monto(o.montos.total_comprador)}</b></div>}
          {o.parte === 'fabricante' && <div className="mt-1 flex justify-between text-sm"><span>Valor de la mercadería</span><b>{monto(o.montos.valor_mercaderia)}</b></div>}
        </Tarjeta>
        <Tarjeta titulo="Riesgo y plazos" acciones={<InsigniaRiesgo riesgo={o.riesgo} />}>
          <p className="text-sm text-texto-suave">Entrega prometida: <b className="text-texto">{fecha(o.entrega_prometida)}</b>
            {siguiente && !o.cancelada_at && <> · próximo hito planificado: <b className="text-texto">{fecha(siguiente.plan)}</b></>}</p>
          <div className="mt-3"><BarraAvance hito={o.hito} etapa={o.etapa} ancho="w-full" /></div>
          <p className="mt-2 text-xs text-texto-suave">Estado logístico: {o.logistica}</p>
        </Tarjeta>
      </div>

      {o.recepcion && (
        <Tarjeta titulo="Recepción en JCB" acciones={<Insignia>{o.recepcion.estado}</Insignia>}>
          <p className="text-sm">{fecha(o.recepcion.fecha)} · {o.recepcion.bultos} bultos · {Number(o.recepcion.peso_kg).toLocaleString('es-PE')} kg</p>
          {o.recepcion.observaciones && <p className="mt-1 text-sm text-texto-suave">{o.recepcion.observaciones}</p>}
        </Tarjeta>
      )}

      <Tarjeta titulo="Reclamos y casos" acciones={puedeAbrir && <Boton tamano="sm" variante="secundario" onClick={alNuevoCaso}>Abrir caso</Boton>}>
        {!o.casos.length ? <p className="text-sm text-texto-suave">Sin reclamos, devoluciones ni cancelaciones.</p> : (
          <ul className="flex flex-col divide-y divide-borde">
            {o.casos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>{rutaCasos ? <Link className="font-medium text-acento-fuerte underline underline-offset-2" to={`${rutaCasos}/${c.id}`}>{c.codigo}</Link> : <b>{c.codigo}</b>} · {c.tipo}
                  <span className={`ml-2 text-xs ${c.vencido ? 'text-peligro' : 'text-texto-suave'}`}>responder hasta {fecha(c.plazo)}</span></span>
                <Insignia>{c.estado}</Insignia>
              </li>
            ))}
          </ul>
        )}
        {o.parte === 'comprador' && <p className="mt-2 text-xs text-texto-suave">Puedes abrir un reclamo hasta {o.terminos?.horas_incidencia} horas después de la entrega.</p>}
      </Tarjeta>

      {(o.calificacion || p.calificar) && (
        <Tarjeta titulo="Calificación del fabricante">
          {o.calificacion ? (
            <div className="flex flex-col gap-1"><Estrellas valor={o.calificacion.estrellas} tamano="size-5" />{o.calificacion.comentario && <p className="text-sm">{o.calificacion.comentario}</p>}</div>
          ) : <div className="flex items-center justify-between gap-3 text-sm"><span>La orden fue entregada. Cuéntanos cómo te fue con el fabricante.</span><Boton tamano="sm" onClick={alCalificar}>Calificar</Boton></div>}
        </Tarjeta>
      )}
    </div>
  )
}
