import { monto } from '../../utils/formato'

/** Estimado de impuestos por país (V9), con las tasas que define JCB. Sin tasas (null) no se muestra nada. */
export default function EstimadoImpuestos({ d, className = '' }) {
  if (!d) return null
  const paises = [...new Set(d.lineas.map((l) => l.pais))]
  return (
    <div className={`text-sm ${className}`}>
      <dl className="flex flex-col divide-y divide-borde">
        <div className="flex justify-between gap-3 py-1.5"><dt>Valor en aduana<span className="block text-xs text-texto-suave">Mercadería {monto(d.mercaderia)} + flete {monto(d.flete)} + seguro {monto(d.seguro)}</span></dt><dd>{monto(d.valor_aduana)}</dd></div>
        {paises.map((p) => d.lineas.filter((l) => l.pais === p).map((l) => (
          <div key={`${p}-${l.nombre}`} className="flex justify-between gap-3 py-1.5">
            <dt>{l.nombre} ({l.tasa} %)<span className="block text-xs text-texto-suave">{p} · sobre {monto(l.base)}</span></dt><dd>{monto(l.monto)}</dd>
          </div>
        )))}
        <div className="flex justify-between gap-3 py-1.5 font-semibold"><dt>Impuestos estimados</dt><dd>{monto(d.total)}</dd></div>
      </dl>
      <p className="mt-1 text-xs text-texto-suave">Es un estimado: no forma parte de lo que se paga a JCB. El monto final lo determina la aduana de cada país.</p>
    </div>
  )
}
