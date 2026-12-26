import { CheckCircle2, Circle } from 'lucide-react'
import { useState } from 'react'
import { fechaHora } from '../../../utils/formato'
import Boton from '../../common/Boton'
import Tarjeta from '../../common/Tarjeta'

const PARTES = { comprador: 'Comprador', fabricante: 'Fabricante' }

/** Pestaña Términos TRADE PROTECT: textos y aceptación de cada parte (la producción no inicia sin ambas). */
export default function Terminos({ o, alAceptar }) {
  const [acepto, setAcepto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const aceptar = async () => { setEnviando(true); await alAceptar(); setEnviando(false) }
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <Tarjeta titulo="Términos TRADE PROTECT de la orden">
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">{o.terminos.textos.map((t) => <li key={t}>{t}</li>)}</ol>
        {o.permisos.aceptar_terminos && (
          <div className="mt-4 flex flex-col gap-3 rounded-control bg-superficie-alt p-3">
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />Leí y acepto los términos de esta orden.</label>
            <div><Boton disabled={!acepto} cargando={enviando} onClick={aceptar}>Aceptar términos</Boton></div>
          </div>
        )}
      </Tarjeta>
      <Tarjeta titulo="Aceptaciones">
        <ul className="flex flex-col gap-3 text-sm">
          {Object.entries(PARTES).map(([clave, nombre]) => {
            const a = o.terminos.aceptaciones[clave]
            return (
              <li key={clave} className="flex items-start gap-2">
                {a ? <CheckCircle2 className="mt-0.5 size-4 text-exito" aria-hidden /> : <Circle className="mt-0.5 size-4 text-texto-suave" aria-hidden />}
                <div><b>{nombre}</b><div className="text-xs text-texto-suave">{a ? `Aceptó el ${fechaHora(a.fecha)}${a.ip ? ` · IP ${a.ip}` : ''}` : 'Pendiente'}</div></div>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-xs text-texto-suave">La producción se inicia cuando ambas partes aceptan.</p>
      </Tarjeta>
    </div>
  )
}
