import { ChevronDown, FileDown } from 'lucide-react'
import toast from 'react-hot-toast'
import { descargarModelo } from '../../services/registro'
import { mensajeError } from '../../utils/errores'

/** D-30: qué debe tener un documento y, si lo redacta la empresa, el formato para llenarlo. */
export default function GuiaDocumento({ documento: d }) {
  if (!d.indicaciones?.length && !d.modelo) return null
  return (
    <div className="mt-1.5 flex flex-col items-start gap-1.5 text-xs">
      {d.modelo && (
        <button type="button" onClick={() => descargarModelo(d).catch((e) => toast.error(mensajeError(e)))} className="inline-flex items-center gap-1 text-left font-medium text-acento-fuerte underline-offset-2 hover:underline">
          <FileDown className="size-3.5 shrink-0" aria-hidden />Descargar formato: {d.modelo_nombre}
        </button>
      )}
      {d.indicaciones?.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-texto-suave hover:text-texto">
            <ChevronDown className="size-3.5 shrink-0 transition group-open:rotate-180" aria-hidden />Qué debe tener
          </summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-texto-suave">
            {d.indicaciones.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </details>
      )}
    </div>
  )
}
