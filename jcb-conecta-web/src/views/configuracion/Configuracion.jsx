import { Save, Search, X } from 'lucide-react'
import { useState } from 'react'
import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Interruptor from '../../components/common/Interruptor'
import MensajeError from '../../components/common/MensajeError'
import SelectorModo from '../../components/common/SelectorModo'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaFeriados from '../../components/configuracion/TarjetaFeriados'
import TarjetaImpuestos from '../../components/configuracion/TarjetaImpuestos'
import TarjetaPuntosControl from '../../components/configuracion/TarjetaPuntosControl'
import TarjetaTramos from '../../components/configuracion/TarjetaTramos'
import useConfiguracion from '../../hooks/useConfiguracion'
import { usePlanes } from '../../hooks/useMembresias'
import useModo from '../../hooks/useModo'
import { duracion, fechaHora } from '../../utils/formato'

const CONTROL = 'h-9 rounded-control border border-borde bg-superficie px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20'
const normalizar = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Vista avanzada: qué valores admite el parámetro y quién lo cambió por última vez. */
const detalle = (p) => [
  p.tipo !== 'booleano' && p.minimo !== null && p.maximo !== null && `Admite de ${p.minimo} a ${p.maximo}`,
  p.tipo === 'entero' && 'solo números enteros',
  p.cambiado_por && `Último cambio: ${p.cambiado_por}, ${fechaHora(p.cambiado_at)}`,
].filter(Boolean).join(' · ')

/** Simple: los parámetros de uso frecuente y los feriados. Avanzada: todos, con su detalle, y las demás tarjetas (D-53). */
export default function Configuracion() {
  const c = useConfiguracion()
  const { modo, avanzada, cambiar: cambiarModo } = useModo('configuracion')
  const planes = usePlanes()
  const [busqueda, setBusqueda] = useState('')
  const [grupo, setGrupo] = useState('')
  const q = normalizar(busqueda.trim())
  const coinciden = (c.datos ?? [])
    .filter((g) => !grupo || g.grupo === grupo)
    .map((g) => ({ ...g, parametros: q ? g.parametros.filter((p) => normalizar(`${p.etiqueta} ${p.descripcion ?? ''}`).includes(q)) : g.parametros }))
  // En la simple siguen a la vista los avanzados con un cambio sin guardar o un error.
  const visible = (p) => avanzada || p.basico || p.clave in c.cambios || c.errores[p.clave]
  const grupos = coinciden.map((g) => ({ ...g, parametros: g.parametros.filter(visible) })).filter((g) => g.parametros.length)
  const cuantos = (gs) => gs.reduce((n, g) => n + g.parametros.length, 0)
  const ocultos = cuantos(coinciden) - cuantos(grupos)
  const filtrando = Boolean(q || grupo)
  return (
    <div>
      <EncabezadoPagina titulo="Configuración" descripcion="Parámetros comerciales y de seguridad de la plataforma."
        acciones={<><SelectorModo modo={modo} alCambiar={cambiarModo} /><Boton icono={Save} disabled={!c.hayCambios} cargando={c.guardando} onClick={c.guardar}>Guardar cambios</Boton></>} />
      {c.error && <MensajeError mensaje={c.error} alReintentar={c.recargar} />}
      {c.cargando && !c.datos && <Cargando />}
      {c.datos && (
        <div className="mb-3 flex flex-wrap items-center gap-2" role="search">
          <label className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-texto-suave" aria-hidden />
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar un parámetro" aria-label="Buscar un parámetro" className={`${CONTROL} w-full pl-8`} />
          </label>
          <select value={grupo} onChange={(e) => setGrupo(e.target.value)} aria-label="Grupo" className={`${CONTROL} w-full sm:w-auto ${grupo ? 'border-primario font-medium' : 'text-texto-suave'}`}>
            <option value="">Todos los grupos</option>
            {c.datos.map((g) => <option key={g.grupo} value={g.grupo}>{g.grupo}</option>)}
          </select>
          {filtrando && (
            <button type="button" onClick={() => { setBusqueda(''); setGrupo('') }} className="inline-flex h-9 items-center gap-1 rounded-control px-2 text-sm text-texto-suave hover:bg-superficie-alt hover:text-texto">
              <X className="size-4" aria-hidden />Limpiar filtros
            </button>
          )}
          {c.hayCambios && <span className="ml-auto text-sm text-aviso">Tienes cambios sin guardar.</span>}
        </div>
      )}
      {filtrando && !grupos.length && !ocultos && <p className="mb-3 text-sm text-texto-suave">Ningún parámetro coincide con la búsqueda.</p>}
      {c.datos && ocultos > 0 && (
        <p className="mb-3 text-sm text-texto-suave">
          {filtrando ? `Hay ${ocultos} ${ocultos === 1 ? 'parámetro más que coincide' : 'parámetros más que coinciden'} en la vista avanzada.` : `Ves los parámetros de uso frecuente. Hay ${ocultos} más en la vista avanzada, con impuestos, inspección y tramos.`}{' '}
          <button type="button" onClick={() => cambiarModo('avanzada')} className="font-medium text-acento-fuerte underline underline-offset-2">Ver todo</button>
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {grupos.map((g) => (
          <Tarjeta key={g.grupo} titulo={g.grupo}>
            <div className="flex flex-col gap-3">
              {g.parametros.map((p) => p.tipo === 'booleano' ? (
                <div key={p.clave} className="flex items-start justify-between gap-4">
                  <div><div className="text-sm font-medium">{p.etiqueta}</div>{p.descripcion && <div className="text-xs text-texto-suave">{p.descripcion}</div>}{avanzada && detalle(p) && <div className="text-xs text-texto-suave">{detalle(p)}</div>}</div>
                  <Interruptor activo={Boolean(c.valores[p.clave])} etiqueta={p.etiqueta} alCambiar={(v) => c.cambiar(p.clave, v)} />
                </div>
              ) : (
                <Campo key={p.clave} etiqueta={p.etiqueta} ayuda={avanzada && detalle(p) ? <>{p.descripcion && <span className="block">{p.descripcion}</span>}{detalle(p)}</> : p.descripcion} error={c.errores[p.clave]}
                  type={p.tipo === 'texto' ? 'text' : 'number'} step={p.tipo === 'entero' ? 1 : 'any'} min={p.minimo ?? undefined} max={p.maximo ?? undefined}
                  value={c.valores[p.clave] ?? ''} onChange={(e) => c.cambiar(p.clave, e.target.value)} />
              ))}
            </div>
          </Tarjeta>
        ))}
        {!filtrando && <TarjetaFeriados />}
        {avanzada && !filtrando && <TarjetaImpuestos />}
        {avanzada && !filtrando && <TarjetaPuntosControl />}
        {avanzada && !filtrando && <TarjetaTramos />}
        {avanzada && !filtrando && planes.datos && (
          <Tarjeta titulo="Límites de video por plan">
            <ul className="divide-y divide-borde">
              {planes.datos.fabricante.map((p) => <li key={p.id} className="flex justify-between py-2 text-sm"><span>{p.nombre}</span><b>{duracion(p.video_max_segundos)}</b></li>)}
            </ul>
            <p className="mt-2 text-xs text-texto-suave">Los límites se ajustan por plan en Membresías.</p>
          </Tarjeta>
        )}
      </div>
    </div>
  )
}
