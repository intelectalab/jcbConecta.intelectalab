import { Check, Minus } from 'lucide-react'
import Tarjeta from '../common/Tarjeta'

/** Matriz de permisos (solo lectura): módulos por rol interno. */
export default function MatrizPermisos({ matriz }) {
  if (!matriz) return null
  return (
    <Tarjeta titulo="Matriz de permisos">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-texto-suave">
            <tr><th scope="col" className="py-2 text-left font-medium">Módulo</th>
              {matriz.roles.map((r) => <th key={r.id} scope="col" className="px-2 py-2 text-center font-medium">{r.nombre}</th>)}</tr>
          </thead>
          <tbody>
            {matriz.modulos.map((m) => (
              <tr key={m.clave} className="border-t border-borde">
                <td className="py-2">{m.nombre}</td>
                {matriz.roles.map((r) => (
                  <td key={r.id} className="px-2 py-2 text-center">
                    {m.roles.includes(r.id)
                      ? <Check className="mx-auto size-4 text-exito" aria-label="Permitido" />
                      : <Minus className="mx-auto size-4 text-texto-suave" aria-label="Sin acceso" />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  )
}
