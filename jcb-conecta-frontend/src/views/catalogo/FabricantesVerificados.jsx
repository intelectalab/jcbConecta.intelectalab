import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import { Calificacion } from '../../components/common/Estrellas'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import ModalesExploracion from '../../components/catalogo/ModalesExploracion'
import { MessageSquare } from 'lucide-react'
import useAbrirChat from '../../hooks/useAbrirChat'
import useExploracion from '../../hooks/useExploracion'
import { useFabricantesVerificados } from '../../hooks/useCatalogo'

export default function FabricantesVerificados() {
  const r = useFabricantesVerificados()
  const exp = useExploracion()
  const abrirChat = useAbrirChat()
  return (
    <div>
      <EncabezadoPagina titulo="Fabricantes verificados" descripcion="Todos fueron revisados y aprobados por JCB. Los datos de contacto directo no se muestran." />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : !r.datos ? <Cargando /> : !r.datos.length ? <EstadoVacio mensaje="Aún no hay fabricantes verificados." /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {r.datos.map((f) => (
            <div key={f.id} className="flex flex-col gap-2 rounded-tarjeta border border-borde bg-superficie p-4">
              <div className="flex items-center justify-between gap-2"><b>{f.razon_social}</b><Insignia tono="info">{f.plan}</Insignia></div>
              <div className="text-sm text-texto-suave">{f.rubro}</div>
              <div className="text-sm">{f.productos_publicados} productos publicados</div>
              <Calificacion datos={f.calificacion} />
              <div className="flex gap-2"><Boton variante="secundario" tamano="sm" onClick={() => exp.verFabricante(f.id)}>Ver perfil</Boton><Boton variante="fantasma" tamano="sm" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: f.id })}>Chat</Boton></div>
            </div>
          ))}
        </div>
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
