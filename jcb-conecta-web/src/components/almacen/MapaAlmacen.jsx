import { ArrowRight, Check, Lock, MapPin, Truck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from '@/navegacion'
import useRutas from '../../hooks/useRutas'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import EstadoVacio from '../common/EstadoVacio'
import Tarjeta from '../common/Tarjeta'
import { NombreEmpresa, NombreOrden, NombreProducto } from '../vida/Enlaces'
import ImagenProducto from '../vida/ImagenProducto'
import Nota from '../vida/Nota'
import MapaUbicaciones from './MapaUbicaciones'

const SIN_UBICACION = 'Sin ubicación'

/** Qué hay en cada ubicación. Al tocar una se ven sus pedidos y si ya pueden salir: con saldo pendiente, no. */
export default function MapaAlmacen({ mapa, ubicaciones }) {
  const [tocada, setTocada] = useState(null)
  const guardado = mapa.map((g) => ({ ...g, ubicacion: g.ubicacion ?? SIN_UBICACION }))
  // Lo guardado en una ubicación que ya no está activa sigue a la vista.
  const casillas = [...ubicaciones, ...[...new Set(guardado.map((g) => g.ubicacion))].filter((c) => !ubicaciones.some((u) => u.codigo === c)).map((codigo) => ({ codigo }))]
  const elegida = guardado.some((g) => g.ubicacion === tocada) ? tocada : guardado[0]?.ubicacion
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <Tarjeta titulo="Mapa del almacén" acciones={<span className="text-sm text-texto-suave"><b className="text-texto">{guardado.reduce((t, g) => t + g.unidades, 0).toLocaleString('es-PE')}</b> unidades guardadas</span>}>
        <MapaUbicaciones soloOcupadas ubicaciones={casillas} guardado={guardado} elegida={elegida} alTocar={(u) => setTocada(u.codigo)} />
      </Tarjeta>
      {!elegida ? <Tarjeta><EstadoVacio mensaje="El almacén está vacío." detalle="Lo que recibas aparecerá en el mapa." /></Tarjeta>
        : <div className="flex min-w-0 flex-col gap-3">{guardado.filter((g) => g.ubicacion === elegida).map((g) => <Pedido key={g.id} g={g} />)}</div>}
    </div>
  )
}

function Pedido({ g }) {
  const navegar = useNavigate()
  const puede = useRutas()
  const ir = (ruta, texto, icono = ArrowRight) => puede(ruta) && <Boton className="self-start" variante="secundario" icono={icono} onClick={() => navegar(ruta, { state: { buscar: g.codigo } })}>{texto}</Boton>
  return (
    <article className="entra flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <ImagenProducto src={g.imagen} nombre={g.producto} className="size-20 shrink-0 rounded-control" />
        <div className="min-w-0 text-sm">
          <div className="flex items-center gap-1 text-acento-fuerte"><MapPin className="size-4 shrink-0" aria-hidden />{g.ubicacion}</div>
          <b className="text-lg">{g.unidades.toLocaleString('es-PE')} unidades{g.bultos ? ` · ${g.bultos} ${g.bultos === 1 ? 'bulto' : 'bultos'}` : ''}</b>
          <div className="text-texto-suave"><NombreOrden id={g.id}>{g.codigo}</NombreOrden> · <NombreProducto id={g.producto_id}>{g.producto}</NombreProducto></div>
          <div className="text-texto-suave">Para <NombreEmpresa tipo="comprador" id={g.comprador_id}>{g.comprador}</NombreEmpresa></div>
        </div>
      </div>
      {g.falta > 0 ? (
        <><Nota icono={Lock}><b>Todavía no sale.</b> {g.por_confirmar ? 'Falta confirmar el pago del saldo' : 'Falta el saldo'} del comprador: {monto(g.falta)}.</Nota>
          {g.por_confirmar ? ir('/advance-control', 'Ver pagos por confirmar') : puede('/ordenes') && <Boton className="self-start" variante="secundario" icono={ArrowRight} onClick={() => navegar(`/ordenes/${g.id}`)}>Ver la orden</Boton>}</>
      ) : <p className="flex items-center gap-2 text-sm text-exito"><Check className="size-4 shrink-0" aria-hidden />Pagado por completo. Puede salir.</p>}
      {g.consolidado ? ir('/exportacion', `Viaja en ${g.consolidado}`, Truck) : g.falta <= 0 && ir('/embalaje-envio', g.con_envio ? 'Ver la ficha de envío' : 'Preparar el envío', Truck)}
    </article>
  )
}
