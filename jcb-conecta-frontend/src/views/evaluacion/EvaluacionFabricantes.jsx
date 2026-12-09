import { useLocation } from 'react-router-dom'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import ExpedienteDocumentos from '../../components/empresas/ExpedienteDocumentos'
import useEvaluacion from '../../hooks/useEvaluacion'

const ETIQUETA_DECISION = { aprobar: 'Aprobar', pedir_informacion: 'Pedir más información', rechazar: 'Rechazar' }

function Barra({ valor, total }) {
  return <div className="h-1.5 w-24 rounded-full bg-borde"><div className="h-1.5 rounded-full bg-primario" style={{ width: `${(valor / total) * 100}%` }} /></div>
}

export default function EvaluacionFabricantes() {
  const { state } = useLocation()
  const ev = useEvaluacion(state?.id)
  const reglas = ev.lista.datos?.reglas
  const d = ev.detalle

  return (
    <div>
      <EncabezadoPagina titulo="Evaluación de fabricantes"
        descripcion="Verifica el expediente de cada proveedor y decide su ingreso. Para aprobar: 4 documentos verificados y puntaje promedio mínimo de 3,0."
        acciones={<BotonActualizar alActualizar={ev.lista.recargar} cargando={ev.lista.cargando} />} />
      {ev.lista.error && <MensajeError mensaje={ev.lista.error} alReintentar={ev.lista.recargar} />}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="overflow-x-auto rounded-tarjeta border border-borde bg-superficie">
          {ev.lista.cargando && !ev.lista.datos ? <Cargando /> : !ev.lista.datos?.fabricantes.length ? <EstadoVacio mensaje="Aún no hay fabricantes." /> : (
            <table className="w-full text-left text-sm">
              <thead className="bg-superficie-alt text-xs text-texto-suave">
                <tr><th className="px-3 py-2 font-medium">Fabricante</th><th className="px-3 py-2 font-medium">Estado</th><th className="px-3 py-2 font-medium">Expediente</th><th className="px-3 py-2 font-medium">Puntaje</th></tr>
              </thead>
              <tbody>
                {ev.lista.datos.fabricantes.map((x) => (
                  <tr key={x.id} onClick={() => ev.seleccionar(x.id)} aria-selected={ev.seleccionado === x.id}
                    className={`cursor-pointer border-t border-borde ${ev.seleccionado === x.id ? 'bg-superficie-alt' : 'hover:bg-superficie-alt'}`}>
                    <td className="px-3 py-2"><div className="font-medium">{x.razon_social}</div><div className="text-xs text-texto-suave">{x.rubro}</div></td>
                    <td className="px-3 py-2"><Insignia>{x.estado}</Insignia></td>
                    <td className="px-3 py-2"><Barra valor={x.documentos_verificados} total={reglas.total_documentos} /><div className="text-xs text-texto-suave">{x.documentos_verificados}/{reglas.total_documentos} documentos</div></td>
                    <td className="px-3 py-2">{x.puntaje ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {!ev.seleccionado ? <Tarjeta><EstadoVacio mensaje="Selecciona un fabricante para ver su expediente" /></Tarjeta> : !d ? <Tarjeta><Cargando /></Tarjeta> : (
          <Tarjeta titulo={`Expediente · ${d.fabricante.razon_social}`} acciones={<Insignia>{d.fabricante.estado}</Insignia>}>
            <p className="mb-3 text-sm text-texto-suave">RUC {d.fabricante.ruc ?? '—'} · {d.fabricante.punto_produccion ?? d.fabricante.ciudad ?? 'Sin punto de producción'}</p>
            <h4 className="text-sm font-semibold">Documentos</h4>
            <ExpedienteDocumentos documentos={d.documentos} alVerificar={ev.verificar} />
            <h4 className="mt-4 text-sm font-semibold">Evaluación (1 a 5)</h4>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {d.criterios.map((c) => (
                <label key={c.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>{c.nombre}</span>
                  <select className="rounded-control border border-borde bg-superficie px-2 py-1 outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={c.puntaje ?? ''} disabled={ev.ocupado}
                    onChange={(e) => ev.puntuar(c.id, Number(e.target.value))} aria-label={c.nombre}>
                    <option value="" disabled>—</option>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-control bg-superficie-alt px-3 py-2 text-sm">
              <span>Puntaje promedio</span><b>{d.puntaje ?? '—'}</b>
            </div>
            {d.motivo_no_aprobable && d.acciones.includes('aprobar') && <p className="mt-2 text-xs text-aviso">{d.motivo_no_aprobable}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {d.acciones.map((a) => (
                <Boton key={a} variante={a === 'rechazar' ? 'peligro' : a === 'aprobar' ? 'primario' : 'secundario'} cargando={ev.ocupado}
                  onClick={() => ev.decidir(a)}>{ETIQUETA_DECISION[a]}</Boton>
              ))}
              {!d.acciones.length && <p className="text-sm text-texto-suave">No hay decisiones disponibles para el estado «{d.fabricante.estado}».</p>}
            </div>
          </Tarjeta>
        )}
      </div>
    </div>
  )
}
