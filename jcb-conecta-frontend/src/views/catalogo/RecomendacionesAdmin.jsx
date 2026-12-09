import { Save } from 'lucide-react'
import { useState } from 'react'
import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import { useRecomendacionesAdmin } from '../../hooks/useCatalogoAdmin'

export default function RecomendacionesAdmin() {
  const [compradorId, setCompradorId] = useState(null)
  const r = useRecomendacionesAdmin(compradorId)
  const [editados, setEditados] = useState({})
  const [guardando, setGuardando] = useState(false)
  const parametros = r.datos?.pesos?.[0]?.parametros ?? []
  const valor = (p) => editados[p.clave] ?? p.valor

  const guardar = async () => {
    setGuardando(true)
    if (await r.guardarPesos(editados)) setEditados({})
    setGuardando(false)
  }

  return (
    <div>
      <EncabezadoPagina titulo="Sistema de recomendaciones"
        descripcion="El orden de los productos recomendados combina afinidad del comprador, nivel del plan del fabricante, calificación y novedad. Ajusta los pesos y observa el resultado." />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      {!r.datos ? <Cargando /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Pesos del algoritmo" acciones={<Boton tamano="sm" icono={Save} disabled={!Object.keys(editados).length} cargando={guardando} onClick={guardar}>Guardar</Boton>}>
            <div className="flex flex-col gap-4">
              {parametros.map((p) => (
                <label key={p.clave} className="flex flex-col gap-1 text-sm">
                  <span className="flex justify-between"><span>{p.etiqueta}</span><b>{valor(p)}</b></span>
                  <input type="range" min={p.minimo ?? 0} max={p.maximo ?? 100} value={valor(p)} onChange={(e) => setEditados({ ...editados, [p.clave]: Number(e.target.value) })} />
                </label>
              ))}
              <p className="text-xs text-texto-suave">Premium recibe mayor nivel de recomendación (3/3), Pro intermedio (2/3) y Básico (1/3).</p>
            </div>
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
