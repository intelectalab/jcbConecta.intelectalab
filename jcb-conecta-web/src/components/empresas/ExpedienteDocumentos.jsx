import { Check, Eye, FileText, Paperclip } from 'lucide-react'
import { useVerDocumento } from '../../hooks/useArchivos'
import { fecha } from '../../utils/formato'
import Insignia from '../common/Insignia'
import Interruptor from '../common/Interruptor'
import { DOCUMENTO } from '../../utils/estados'
import GuiaDocumento from './GuiaDocumento'

const FORMATOS = '.pdf,.jpg,.jpeg,.png,.webp'

/**
 * Lista de documentos de una empresa.
 * Quien adjunta o verifica ve además qué debe tener cada documento y su formato (D-30).
 * alVerificar(docId, bool): JCB marca Verificado/Pendiente. alSubir(clave, archivo): la empresa adjunta o reemplaza.
 */
export default function ExpedienteDocumentos({ documentos, alVerificar, alSubir, subiendo }) {
  const ver = useVerDocumento()
  return (
    <ul className="divide-y divide-borde">
      {documentos.map((d) => (
        <li key={d.tipo_id} className="flex flex-wrap items-start gap-3 py-3">
          <span className={`grid size-9 shrink-0 place-items-center rounded-full ${d.documento?.estado === DOCUMENTO.VERIFICADO ? 'bg-exito-fondo text-exito' : 'bg-superficie-alt text-texto-suave'}`}>{d.documento?.estado === DOCUMENTO.VERIFICADO ? <Check className="size-4" aria-hidden /> : <FileText className="size-4" aria-hidden />}</span>
          <div className="min-w-0 flex-1 basis-40">
            <div className="text-sm font-medium">{d.tipo}</div>
            <div className="truncate text-xs text-texto-suave">{d.documento ? `${d.documento.nombre} · ${fecha(d.documento.subido_at)}` : 'Sin adjuntar'}</div>
            {(alSubir || alVerificar) && <GuiaDocumento documento={d} />}
          </div>
          <div className="flex items-center gap-2">
            {d.documento && (
              <>
                <Insignia>{d.documento.estado}</Insignia>
                <button type="button" onClick={() => ver(d.documento)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Ver ${d.tipo}`} title="Ver documento"><Eye className="size-4" /></button>
                {alVerificar && <Interruptor activo={d.documento.estado === DOCUMENTO.VERIFICADO} etiqueta={`Verificar ${d.tipo}`} alCambiar={(v) => alVerificar(d.documento.id, v)} />}
              </>
            )}
            {alSubir && (
              <label className={`inline-flex h-8 cursor-pointer items-center gap-2 rounded-control border border-borde px-3 text-sm hover:bg-superficie-alt ${subiendo ? 'pointer-events-none opacity-50' : ''}`}>
                <Paperclip className="size-4" aria-hidden />{d.documento ? 'Reemplazar' : 'Adjuntar'}
                <input type="file" accept={FORMATOS} className="sr-only" onChange={(e) => { if (e.target.files[0]) alSubir(d.clave, e.target.files[0]); e.target.value = '' }} />
              </label>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
