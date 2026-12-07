import { BadgeCheck, MessageSquare } from 'lucide-react'
import useAbrirChat from '../../hooks/useAbrirChat'
import Boton from '../common/Boton'
import { usePerfilFabricante } from '../../hooks/useFicha'
import { fecha } from '../../utils/formato'
import Cargando from '../common/Cargando'
import Estrellas, { Calificacion } from '../common/Estrellas'
import Insignia from '../common/Insignia'
import Modal from '../common/Modal'
import GrillaProductos from './GrillaProductos'

/** Perfil público del fabricante (sin dirección ni contacto directo). */
export default function PerfilFabricantePublico({ id, alCerrar, alAbrirProducto, alFavorito }) {
  const perfil = usePerfilFabricante(id)
  const abrirChat = useAbrirChat()

  return (
    <Modal abierto={Boolean(id)} titulo={perfil?.razon_social ?? 'Fabricante'} alCerrar={alCerrar} ancho="max-w-4xl"
      pie={perfil && <><Boton variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: perfil.id })}>Chat</Boton><Boton onClick={alCerrar}>Cerrar</Boton></>}>
      {!perfil ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <div>
            <div className="text-sm">{perfil.rubro}</div>
            <div className="text-xs text-texto-suave">Gamarra, Lima · miembro desde {fecha(perfil.miembro_desde)}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2"><Insignia tono="info">{perfil.plan}</Insignia><Insignia tono="exito"><BadgeCheck className="mr-1 size-3" aria-hidden />Verificado por JCB</Insignia><Calificacion datos={perfil.calificacion} /></div>
          {perfil.opiniones.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Opiniones de compradores</h3>
              <ul className="flex flex-col divide-y divide-borde">
                {perfil.opiniones.map((op, i) => (
                  <li key={i} className="flex flex-col gap-1 py-2 text-sm">
                    <span className="flex items-center gap-2"><Estrellas valor={op.estrellas} tamano="size-4" /><span className="text-xs text-texto-suave">{op.ciudad} · {fecha(op.fecha)}</span></span>
                    {op.comentario && <span>{op.comentario}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <h3 className="text-sm font-semibold">Productos publicados ({perfil.productos.length})</h3>
          <GrillaProductos productos={perfil.productos} vacio="Aún no tiene productos publicados." alAbrir={alAbrirProducto} alFavorito={alFavorito} />
        </div>
      )}
    </Modal>
  )
}
