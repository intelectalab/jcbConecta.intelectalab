import { FileText } from 'lucide-react'
import Boton from '../../common/Boton'
import Insignia from '../../common/Insignia'
import Tarjeta from '../../common/Tarjeta'

/** Pestaña Documentos: cada parte ve solo los que le corresponden (la lista la arma la API). */
export default function Documentos({ documentos, alAbrir, alVerEvidencias }) {
  return (
    <Tarjeta titulo="Documentos de la orden" acciones={<span className="text-xs text-texto-suave">Se generan con los datos de la operación</span>}>
      <ul className="flex flex-col divide-y divide-borde">
        {documentos.map((d) => (
          <li key={d.clave} className="flex items-center gap-3 py-2 text-sm">
            <FileText className="size-4 shrink-0 text-texto-suave" aria-hidden />
            <div className={`flex-1 ${d.disponible ? '' : 'text-texto-suave'}`}>
              <div>{d.nombre}</div>
              <div className="text-xs text-texto-suave">{d.disponible ? 'Disponible' : d.tipo === 'evidencias' ? 'El fabricante aún no lo carga' : 'Se genera al avanzar la orden'}</div>
            </div>
            {!d.disponible ? <Insignia tono="neutro">Pendiente</Insignia>
              : d.tipo === 'evidencias' ? <Boton tamano="sm" variante="secundario" onClick={alVerEvidencias}>Ver</Boton>
                : <Boton tamano="sm" variante="secundario" onClick={() => alAbrir(d)}>{d.tipo === 'pdf' ? 'Ver PDF' : 'Ver'}</Boton>}
          </li>
        ))}
      </ul>
    </Tarjeta>
  )
}
