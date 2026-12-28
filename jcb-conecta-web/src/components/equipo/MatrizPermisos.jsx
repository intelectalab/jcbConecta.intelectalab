import { Search } from 'lucide-react'
import { useState } from 'react'
import Tarjeta from '../common/Tarjeta'

const ETIQUETAS = { ver: 'Ver', editar: 'Editar', aprobar: 'Aprobar' }
const TONO = { ver: 'text-info', editar: 'text-texto', aprobar: 'text-exito font-medium' }
const normalizar = (v) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Matriz de permisos (P-47): nivel de cada rol interno en cada módulo.
 * Ver = consulta; Editar = registra y modifica; Aprobar = además autoriza (reembolsos, cancelaciones).
 * El Administrador siempre tiene Aprobar y no se edita.
 */
export default function MatrizPermisos({ matriz, editable = true, alCambiar }) {
  const [busqueda, setBusqueda] = useState('')
  if (!matriz) return null
  const q = normalizar(busqueda.trim())
  const modulos = q ? matriz.modulos.filter((m) => normalizar(m.nombre).includes(q)) : matriz.modulos
  return (
    <Tarjeta titulo="Matriz de permisos" acciones={(
      <label className="relative w-full sm:w-56">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-texto-suave" aria-hidden />
        <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar módulo" aria-label="Buscar módulo"
          className="h-9 w-full rounded-control border border-borde bg-superficie pl-8 pr-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" />
      </label>
    )}>
      <p className="mb-3 text-xs text-texto-suave">
        Sin acceso · <b>Ver</b>: solo consulta · <b>Editar</b>: registra y modifica · <b>Aprobar</b>: además autoriza reembolsos y cancelaciones.
        Los cambios se aplican en el próximo ingreso o al recargar el menú.{!editable && ' Solo un Administrador puede cambiarlos.'}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-texto-suave">
            <tr><th scope="col" className="py-2 text-left font-medium">Módulo</th>
              {matriz.roles.map((r) => <th key={r.id} scope="col" className="px-2 py-2 text-center font-medium">{r.nombre}</th>)}</tr>
          </thead>
          <tbody>
            {!modulos.length && <tr><td colSpan={matriz.roles.length + 1} className="py-4 text-center text-texto-suave">Ningún módulo coincide con «{busqueda.trim()}».</td></tr>}
            {modulos.map((m) => (
              <tr key={m.clave} className="border-t border-borde">
                <td className="py-1.5 pr-2">{m.nombre}</td>
                {matriz.roles.map((r) => {
                  const nivel = m.niveles[r.id] ?? ''
                  return (
                    <td key={r.id} className="px-1 py-1.5 text-center">
                      {r.editable ? (
                        <select value={nivel} disabled={!editable} onChange={(e) => alCambiar(r.id, m.clave, e.target.value)} aria-label={`${m.nombre} · ${r.nombre}`}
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
