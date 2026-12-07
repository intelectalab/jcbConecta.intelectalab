import { listaSeparada as lista } from '../../utils/variantes'
import Campo from '../common/Campo'

/**
 * Variantes y disponibilidad: colores y tallas separados por coma, y el stock de cada combinación.
 * valor: { colores: 'Negro, Blanco', tallas: 'S, M, L', stock: { 'Negro|S': 10 } }
 */
export default function EditorVariantes({ valor, alCambiar }) {
  const colores = lista(valor.colores)
  const tallas = lista(valor.tallas)
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Colores" placeholder="Negro, Blanco, Azul marino" value={valor.colores} onChange={(e) => alCambiar({ ...valor, colores: e.target.value })} ayuda="Separados por coma." />
        <Campo etiqueta="Tallas de la matriz" placeholder="S, M, L, XL" value={valor.tallas} onChange={(e) => alCambiar({ ...valor, tallas: e.target.value })} ayuda="Separadas por coma." />
      </div>
      {colores.length > 0 && tallas.length > 0 && (
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead><tr><th className="px-2 py-1 text-left font-medium">Stock (u.)</th>{tallas.map((t) => <th key={t} className="px-2 py-1 font-medium">{t}</th>)}</tr></thead>
            <tbody>
              {colores.map((c) => (
                <tr key={c}>
                  <td className="px-2 py-1">{c}</td>
                  {tallas.map((t) => (
                    <td key={t} className="px-1 py-1">
                      <input type="number" min="0" aria-label={`Stock ${c} ${t}`} className="w-20 rounded-control border border-borde px-2 py-1"
                        value={valor.stock[`${c}|${t}`] ?? 0} onChange={(e) => alCambiar({ ...valor, stock: { ...valor.stock, [`${c}|${t}`]: e.target.value } })} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

