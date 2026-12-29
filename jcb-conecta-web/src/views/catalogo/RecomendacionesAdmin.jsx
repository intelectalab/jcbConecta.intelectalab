import { Save } from 'lucide-react'
import { useState } from 'react'
import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import SelectorModo from '../../components/common/SelectorModo'
import Tarjeta from '../../components/common/Tarjeta'
import { useRecomendacionesAdmin } from '../../hooks/useCatalogoAdmin'
import useModo from '../../hooks/useModo'

/** Vista simple (D-53): repartos listos. En la avanzada se mueve cada peso. */
const PESOS = ['peso_categoria', 'peso_plan', 'peso_calificacion', 'peso_reciente']
const REPARTOS = [
  { nombre: 'Equilibrado', detalle: 'Gustos del comprador primero, sin dejar de lado el plan, la calificación y lo nuevo.', pesos: [40, 30, 20, 10] },
  { nombre: 'Gustos del comprador', detalle: 'Primero lo parecido a lo que ya cotizó.', pesos: [65, 15, 15, 5] },
  { nombre: 'Planes superiores', detalle: 'Primero los fabricantes Premium y Pro.', pesos: [20, 60, 15, 5] },
  { nombre: 'Mejor calificados', detalle: 'Primero los fabricantes con mejor calificación.', pesos: [20, 15, 60, 5] },
  { nombre: 'Novedades', detalle: 'Primero los productos que nadie cotizó aún.', pesos: [20, 15, 15, 50] },
]

export default function RecomendacionesAdmin() {
  const [compradorId, setCompradorId] = useState(null)
  const r = useRecomendacionesAdmin(compradorId)
  const [editados, setEditados] = useState({})
  const [guardando, setGuardando] = useState(false)
  const parametros = r.datos?.pesos?.[0]?.parametros ?? []
  const valor = (p) => editados[p.clave] ?? p.valor
  const { modo, avanzada, cambiar: cambiarModo } = useModo('recomendaciones')
  const actuales = Object.fromEntries(parametros.map((p) => [p.clave, valor(p)]))
  const esActual = (x) => PESOS.every((k, i) => actuales[k] === x.pesos[i])
  // Solo se envía lo que cambió frente a lo guardado.
  const elegir = (x) => setEditados(Object.fromEntries(PESOS.map((k, i) => [k, x.pesos[i]]).filter(([k, v]) => parametros.some((p) => p.clave === k && p.valor !== v))))

  const guardar = async () => {
    setGuardando(true)
    if (await r.guardarPesos(editados)) setEditados({})
    setGuardando(false)
  }

  return (
    <div>
      <EncabezadoPagina titulo="Sistema de recomendaciones"
        descripcion="El orden de los productos recomendados combina afinidad del comprador, nivel del plan del fabricante, calificación y novedad. Ajusta los pesos y observa el resultado."
        acciones={<SelectorModo modo={modo} alCambiar={cambiarModo} />} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      {!r.datos ? <Cargando /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo={avanzada ? 'Pesos del algoritmo' : 'Qué se recomienda primero'} acciones={<Boton tamano="sm" icono={Save} disabled={!Object.keys(editados).length} cargando={guardando} onClick={guardar}>Guardar</Boton>}>
            {!avanzada && (
              <div role="radiogroup" aria-label="Qué se recomienda primero" className="flex flex-col gap-2">
                {REPARTOS.map((x) => (
                  <label key={x.nombre} className={`flex cursor-pointer items-start gap-3 rounded-control border p-3 text-sm ${esActual(x) ? 'border-primario bg-superficie-alt' : 'border-borde hover:bg-superficie-alt'}`}>
                    <input type="radio" name="reparto" className="mt-0.5" checked={esActual(x)} onChange={() => elegir(x)} />
                    <span><b className="font-medium">{x.nombre}</b><span className="block text-xs text-texto-suave">{x.detalle}</span></span>
                  </label>
                ))}
                {!REPARTOS.some(esActual) && <p className="text-xs text-texto-suave">Ahora rige un reparto personalizado. Puedes verlo en la vista avanzada o elegir uno de estos.</p>}
              </div>
            )}
            {avanzada && <div className="flex flex-col gap-4">
              {parametros.map((p) => (
                <label key={p.clave} className="flex flex-col gap-1 text-sm">
                  <span className="flex justify-between gap-3"><span>{p.etiqueta}</span><b>{valor(p)}</b></span>
                  <input type="range" min={p.minimo ?? 0} max={p.maximo ?? 100} value={valor(p)} onChange={(e) => setEditados({ ...editados, [p.clave]: Number(e.target.value) })} />
                </label>
              ))}
              <p className="text-xs text-texto-suave">Premium recibe mayor nivel de recomendación (3/3), Pro intermedio (2/3) y Básico (1/3).</p>
            </div>}
          </Tarjeta>
          <Tarjeta titulo="Vista previa para" acciones={
            <select className="rounded-control border border-borde bg-superficie px-2 py-1 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" aria-label="Comprador" value={r.datos.comprador_id ?? ''}
              onChange={(e) => setCompradorId(Number(e.target.value))}>
              {r.datos.compradores.map((c) => <option key={c.id} value={c.id}>{c.razon_social}</option>)}
            </select>}>
            {!r.datos.compradores.length ? <EstadoVacio mensaje="No hay compradores activos." /> : !r.datos.vista_previa.length ? <EstadoVacio mensaje="Aún no hay productos publicados." /> : (
              <ol className="divide-y divide-borde">
                {r.datos.vista_previa.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                    <b className="w-5">{i + 1}</b>
                    <div className="min-w-0 flex-1"><div className="truncate">{p.nombre}</div><div className="text-xs text-texto-suave">{p.fabricante.razon_social} · plan {p.fabricante.plan}</div></div>
                    <span className="font-medium">{p.puntaje}%</span>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-2 text-xs text-texto-suave">La vista previa usa los pesos guardados.</p>
          </Tarjeta>
        </div>
      )}
    </div>
  )
}
