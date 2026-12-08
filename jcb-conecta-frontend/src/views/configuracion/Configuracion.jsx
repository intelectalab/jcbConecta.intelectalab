import { Save } from 'lucide-react'
import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Interruptor from '../../components/common/Interruptor'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaFeriados from '../../components/configuracion/TarjetaFeriados'
import useConfiguracion from '../../hooks/useConfiguracion'
import { usePlanes } from '../../hooks/useMembresias'
import { duracion } from '../../utils/formato'

export default function Configuracion() {
  const c = useConfiguracion()
  const planes = usePlanes()
  return (
    <div>
      <EncabezadoPagina titulo="Configuración" descripcion="Parámetros comerciales y de seguridad de la plataforma."
        acciones={<Boton icono={Save} disabled={!c.hayCambios} cargando={c.guardando} onClick={c.guardar}>Guardar cambios</Boton>} />
      {c.error && <MensajeError mensaje={c.error} alReintentar={c.recargar} />}
      {c.cargando && !c.datos && <Cargando />}
      <div className="grid gap-4 lg:grid-cols-2">
        {(c.datos ?? []).map((g) => (
          <Tarjeta key={g.grupo} titulo={g.grupo}>
            <div className="flex flex-col gap-3">
              {g.parametros.map((p) => p.tipo === 'booleano' ? (
                <div key={p.clave} className="flex items-start justify-between gap-4">
                  <div><div className="text-sm font-medium">{p.etiqueta}</div>{p.descripcion && <div className="text-xs text-texto-suave">{p.descripcion}</div>}</div>
                  <Interruptor activo={Boolean(c.valores[p.clave])} etiqueta={p.etiqueta} alCambiar={(v) => c.cambiar(p.clave, v)} />
                </div>
              ) : (
                <Campo key={p.clave} etiqueta={p.etiqueta} ayuda={p.descripcion} error={c.errores[p.clave]}
                  type={p.tipo === 'texto' ? 'text' : 'number'} step={p.tipo === 'entero' ? 1 : 'any'} min={p.minimo ?? undefined} max={p.maximo ?? undefined}
                  value={c.valores[p.clave] ?? ''} onChange={(e) => c.cambiar(p.clave, e.target.value)} />
              ))}
            </div>
          </Tarjeta>
        ))}
        <TarjetaFeriados />
        {planes.datos && (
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
