import { Eye, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { empezarVerComo, useUsuariosVerComo } from '../hooks/useVerComo'
import Boton from './common/Boton'
import Cargando from './common/Cargando'
import EstadoVacio from './common/EstadoVacio'
import MensajeError from './common/MensajeError'
import Modal from './common/Modal'

const TIPOS = [{ clave: '', etiqueta: 'Todos' }, { clave: 'comprador', etiqueta: 'Compradores' }, { clave: 'fabricante', etiqueta: 'Fabricantes' }, { clave: 'interno', etiqueta: 'Equipo JCB' }]
const plano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** V5: elegir a quién ver. buscar: texto inicial (por ejemplo, la razón social desde Compradores o Fabricantes). */
export default function ModalVerComo({ buscar = '', alCerrar }) {
  const r = useUsuariosVerComo(true)
  const [texto, setTexto] = useState(buscar)
  const [tipo, setTipo] = useState('')
  const [entrando, setEntrando] = useState(null)
  const filas = useMemo(() => (r.datos?.usuarios ?? []).filter((u) => (!tipo || u.tipo === tipo)
    && plano([u.nombre, u.correo, u.empresa, u.rol].filter(Boolean).join(' ')).includes(plano(texto.trim()))), [r.datos, tipo, texto])
  const entrar = async (id) => { setEntrando(id); await empezarVerComo(id); setEntrando(null) }

  return (
    <Modal abierto titulo="Ver como otro usuario" alCerrar={alCerrar} ancho="max-w-2xl">
      <p className="mb-3 rounded-control bg-info-fondo px-3 py-2 text-sm text-info">
        Verás la plataforma igual que esa persona, solo de consulta: no podrás hacer cambios en su nombre ni leer su chat. Queda en la bitácora y termina sola en {r.datos?.minutos ?? 60} minutos.
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        <label className="relative min-w-52 flex-1">
          <span className="sr-only">Buscar usuario</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-texto-suave" aria-hidden />
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, empresa o correo"
            className="w-full rounded-control border border-borde bg-superficie py-2 pl-9 pr-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" />
        </label>
        <select aria-label="Tipo de usuario" value={tipo} onChange={(e) => setTipo(e.target.value)} className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm">
          {TIPOS.map((t) => <option key={t.clave} value={t.clave}>{t.etiqueta}</option>)}
        </select>
      </div>
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : !r.datos ? <Cargando /> : !filas.length ? <EstadoVacio mensaje="Ningún usuario activo coincide con la búsqueda." /> : (
        <ul className="divide-y divide-borde rounded-control border border-borde">
          {filas.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1 text-sm">
                <div className="truncate font-medium">{u.empresa ?? u.nombre}</div>
                <div className="truncate text-xs text-texto-suave">{u.empresa ? `${u.nombre} · ` : ''}{u.rol} · {u.correo}</div>
              </div>
              <Boton tamano="sm" variante="secundario" icono={Eye} cargando={entrando === u.id} disabled={entrando !== null} onClick={() => entrar(u.id)}>Ver</Boton>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
