import Tarjeta from '../common/Tarjeta'

const ETIQUETAS = { ver: 'Ver', editar: 'Editar', aprobar: 'Aprobar' }
const TONO = { ver: 'text-info', editar: 'text-texto', aprobar: 'text-exito font-medium' }

/**
 * Matriz de permisos (P-47): nivel de cada rol interno en cada módulo.
 * Ver = consulta; Editar = registra y modifica; Aprobar = además autoriza (reembolsos, cancelaciones).
 * El Administrador siempre tiene Aprobar y no se edita.
 */
export default function MatrizPermisos({ matriz, alCambiar }) {
  if (!matriz) return null
  return (
    <Tarjeta titulo="Matriz de permisos">
      <p className="mb-3 text-xs text-texto-suave">
        Sin acceso · <b>Ver</b>: solo consulta · <b>Editar</b>: registra y modifica · <b>Aprobar</b>: además autoriza reembolsos y cancelaciones.
        Los cambios se aplican en el próximo ingreso o al recargar el menú.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-texto-suave">
            <tr><th scope="col" className="py-2 text-left font-medium">Módulo</th>
              {matriz.roles.map((r) => <th key={r.id} scope="col" className="px-2 py-2 text-center font-medium">{r.nombre}</th>)}</tr>
          </thead>
          <tbody>
            {matriz.modulos.map((m) => (
              <tr key={m.clave} className="border-t border-borde">
                <td className="py-1.5 pr-2">{m.nombre}</td>
                {matriz.roles.map((r) => {
                  const nivel = m.niveles[r.id] ?? ''
                  return (
                    <td key={r.id} className="px-1 py-1.5 text-center">
                      {r.editable ? (
                        <select value={nivel} onChange={(e) => alCambiar(r.id, m.clave, e.target.value)} aria-label={`${m.nombre} · ${r.nombre}`}
                          className={`rounded-control border border-borde bg-superficie px-1.5 py-1 text-xs outline-none focus:border-primario focus:ring-2 focus:ring-primario/20 ${nivel ? TONO[nivel] : 'text-texto-suave'}`}>
                          <option value="">—</option>
                          {matriz.niveles.map((n) => <option key={n} value={n}>{ETIQUETAS[n]}</option>)}
                        </select>
                      ) : <span className={`text-xs ${TONO[nivel]}`}>{ETIQUETAS[nivel] ?? '—'}</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  )
}
