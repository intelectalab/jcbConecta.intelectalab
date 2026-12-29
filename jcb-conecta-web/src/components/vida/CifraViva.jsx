import { useEffect, useRef, useState } from 'react'

const PARTES = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s
const quieto = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Cuenta hasta el valor al aparecer y cuando cambia. El texto final es siempre el recibido, sin tocarlo. */
export default function CifraViva({ valor }) {
  const texto = String(valor ?? '')
  const [visto, setVisto] = useState(texto)
  const anterior = useRef(0)
  useEffect(() => {
    const m = texto.match(PARTES)
    const hasta = m ? Number(m[2].replace(/,/g, '')) : NaN
    const desde = anterior.current
    if (!m || !Number.isFinite(hasta) || hasta === desde || quieto() || document.hidden) { anterior.current = hasta || 0; setVisto(texto); return undefined }
    const decimales = m[2].split('.')[1]?.length ?? 0
    const inicio = performance.now()
    let cuadro
    const paso = (t) => {
      const p = Math.min(1, (t - inicio) / 650)
      if (p >= 1) { anterior.current = hasta; setVisto(texto); return }
      const v = desde + (hasta - desde) * (1 - (1 - p) ** 3)
      setVisto(m[1] + v.toLocaleString('es-PE', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }) + m[3])
      cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => { cancelAnimationFrame(cuadro); anterior.current = hasta; setVisto(texto) }
  }, [texto])
  return <><span aria-hidden>{visto}</span><span className="sr-only">{texto}</span></>
}
