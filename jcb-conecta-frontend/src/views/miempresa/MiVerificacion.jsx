import { Star } from 'lucide-react'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import ExpedienteDocumentos from '../../components/empresas/ExpedienteDocumentos'
import { useVerificacion } from '../../hooks/useMiEmpresa'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'

function Estrellas({ valor }) {
  return (
    <span className="flex gap-0.5" aria-label={valor ? `${valor} de 5` : 'Sin evaluar'}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`size-4 ${valor && i <= valor ? 'fill-aviso text-aviso' : 'text-borde'}`} aria-hidden />)}
    </span>
  )
}

export default function MiVerificacion() {
  const v = useVerificacion()
  if (v.error) return <MensajeError mensaje={v.error} alReintentar={v.recargar} />
  if (!v.datos) return <Cargando />
  const total = v.datos.documentos.length
  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina titulo="Mi verificación" descripcion="Estado del expediente de tu empresa ante JCB." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Documentos" acciones={<Insignia>{v.datos.estado}</Insignia>}>
          <ExpedienteDocumentos documentos={v.datos.documentos} alSubir={v.subir} subiendo={v.subiendo} />
          <p className="mt-2 text-xs text-texto-suave">{AYUDA_ARCHIVO.documento} Los documentos nuevos quedan pendientes hasta que JCB los verifique.</p>
        </Tarjeta>
        <Tarjeta titulo="Evaluación de JCB">
          <ul className="flex flex-col gap-2">
            {v.datos.criterios.map((c) => <li key={c.nombre} className="flex items-center justify-between text-sm"><span>{c.nombre}</span><Estrellas valor={c.puntaje} /></li>)}
          </ul>
        </Tarjeta>
      </div>
      <p className="rounded-control bg-info-fondo p-3 text-sm text-info">{v.datos.documentos_verificados}/{total} documentos verificados. Mantén tus documentos vigentes para conservar tu estado «Aprobado».</p>
    </div>
  )
}
