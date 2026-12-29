import { ExternalLink, FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { leerComprobante } from '../../services/ordenes'
import { ANTICIPO } from '../../utils/estados'
import { mensajeError } from '../../utils/errores'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import Recorrido from '../vida/Recorrido'

const HECHOS = { [ANTICIPO.PENDIENTE]: 1, [ANTICIPO.OBSERVADO]: 1, [ANTICIPO.EN_VERIFICACION]: 2, [ANTICIPO.CONFIRMADO]: 2, [ANTICIPO.COMPROMETIDO]: 3, [ANTICIPO.APLICADO]: 3 }

/** Los tres pasos del pago del comprador. Un pago reembolsado o cerrado ya no los muestra. */
export function PasosPago({ estado }) {
  const hechos = HECHOS[estado]
  if (!hechos) return null
  return <Recorrido etiqueta="Pasos del pago" pasos={['Registrado', 'Dinero verificado', 'Orden habilitada']} hechos={hechos} detenido={estado === ANTICIPO.OBSERVADO} />
}

/** Vista previa del comprobante subido. Los PDF se abren aparte: en el celular no se ven incrustados. */
export function Comprobante({ anticipo: a, alAbrir }) {
  const [vista, setVista] = useState(null) // { id, url, error }
  const imagen = a.comprobante_mime?.startsWith('image/')
  useEffect(() => {
    if (!a.comprobante || !imagen) return undefined
    let url
    let vigente = true
    leerComprobante(a.id).then((blob) => { if (vigente) { url = URL.createObjectURL(blob); setVista({ id: a.id, url }) } }).catch((e) => vigente && setVista({ id: a.id, error: mensajeError(e, 'No se pudo cargar el comprobante.') }))
    return () => { vigente = false; if (url) URL.revokeObjectURL(url) }
  }, [a.id, a.comprobante, imagen])
  const suya = vista?.id === a.id ? vista : null
  if (!a.comprobante) return <div className="grid min-h-40 place-items-center rounded-control border border-dashed border-borde p-4 text-sm text-texto-suave">Se registró sin comprobante.</div>
  return (
    <div className="flex flex-col gap-2">
      <div className="grid min-h-48 place-items-center overflow-hidden rounded-control border border-borde bg-fondo p-2">
        {!imagen ? <span className="flex flex-col items-center gap-2 p-4 text-center text-sm text-texto-suave"><FileText className="size-10 text-acento-fuerte" aria-hidden /><span className="break-all">{a.comprobante_nombre}</span></span>
          : suya?.error ? <p className="p-4 text-center text-sm text-peligro">{suya.error}</p>
            : suya ? <img src={suya.url} alt={`Comprobante de ${a.codigo}`} className="max-h-80 w-full object-contain" /> : <Cargando />}
      </div>
      <Boton variante="secundario" tamano="sm" icono={ExternalLink} onClick={() => alAbrir(a)}>Abrir el comprobante</Boton>
    </div>
  )
}
