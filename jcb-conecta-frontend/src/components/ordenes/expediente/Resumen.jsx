import { ImageOff, Lock } from 'lucide-react'
import { fecha, fechaHora, monto } from '../../../utils/formato'
import Boton from '../../common/Boton'
import { Calificacion } from '../../common/Estrellas'
import Estrellas from '../../common/Estrellas'
import Insignia from '../../common/Insignia'
import Tarjeta from '../../common/Tarjeta'
import { BarraAvance, InsigniaRiesgo } from '../Avance'
import { INCIDENCIA } from '../../../utils/estados'

/** Pestaña Resumen: producto, partes, modalidad, riesgo, recepción, incidencias y calificación. */
export default function Resumen({ o, alIncidencia, alResponder, alResolver, alCalificar }) {
  const p = o.permisos
  const siguiente = o.hitos.find((h) => h.numero === o.hito + 1)
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Producto">
          <div className="flex gap-4">
            {o.producto.imagen ? <img src={o.producto.imagen} alt="" className="size-28 shrink-0 rounded-control object-cover" />
              : <span className="flex size-28 shrink-0 items-center justify-center rounded-control bg-superficie-alt"><ImageOff className="size-6 text-texto-suave" aria-hidden /></span>}
            <div className="text-sm">
              <b className="text-base">{o.producto.nombre}</b>
              <div className="text-xs text-texto-suave">{o.producto.categoria}{o.producto.tallas ? ` · tallas ${o.producto.tallas}` : ''}</div>
              <div className="mt-2">{o.cantidad.toLocaleString('es-PE')} unidades x {monto(o.montos.precio_unitario)}</div>
              <div className="text-xs text-texto-suave">Cotización {o.cotizacion} · Incoterm {o.incoterm ?? 'por definir'}</div>
              <div className="text-xs text-texto-suave">{o.condicion_pago} · plazo {o.plazo_dias} días</div>
            </div>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Partes">
          <div className="flex flex-col gap-3 text-sm">
            <div><b>{o.comprador.razon_social}</b><div className="text-xs text-texto-suave">Comprador · {o.comprador.ciudad} · plan {o.comprador.plan}</div></div>
            <div><b>{o.fabricante.razon_social}</b><div className="flex flex-wrap items-center gap-2 text-xs text-texto-suave">Fabricante · {o.fabricante.rubro}<Calificacion datos={o.fabricante.calificacion} compacta /></div></div>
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
            {siguiente && <> · próximo hito planificado: <b className="text-texto">{fecha(siguiente.plan)}</b></>}</p>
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

      <Tarjeta titulo="Incidencias" acciones={p.reportar_incidencia && <Boton tamano="sm" variante="secundario" onClick={alIncidencia}>Reportar</Boton>}>
        {!o.incidencias.length ? <p className="text-sm text-texto-suave">Sin incidencias.</p> : (
          <ul className="flex flex-col divide-y divide-borde">
            {o.incidencias.map((i) => (
              <li key={i.id} className="flex flex-col gap-1 py-2 text-sm">
                <div className="flex items-start justify-between gap-3"><span>{i.descripcion}</span><Insignia>{i.estado}</Insignia></div>
                <div className="text-xs text-texto-suave">Reportada por {i.reportada_por} · {fechaHora(i.created_at)}</div>
                {i.respuesta_fabricante && <div className="text-xs"><span className="text-texto-suave">Respuesta del fabricante:</span> {i.respuesta_fabricante}</div>}
                {i.resolucion && <div className="text-xs"><span className="text-texto-suave">Resolución de JCB:</span> {i.resolucion}</div>}
                {i.estado === INCIDENCIA.ABIERTA && (
                  <div className="flex gap-2">
                    {p.responder_incidencia && !i.respuesta_fabricante && <Boton tamano="sm" variante="secundario" onClick={() => alResponder(i)}>Responder</Boton>}
                    {p.resolver_incidencia && <Boton tamano="sm" variante="secundario" onClick={() => alResolver(i)}>Resolver</Boton>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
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
