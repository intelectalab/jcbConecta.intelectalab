import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { monto } from '../../../utils/formato'
import Tarjeta from '../../common/Tarjeta'

const COLORES = ['var(--color-primario)', 'var(--color-aviso)', 'var(--color-info)', 'var(--color-exito)']
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0)

/** Pestaña Costeo (solo JCB, P-34). Flete y seguro solo se suman si el Incoterm los incluye (P-23). */
export default function Costeo({ c, cantidad }) {
  const filas = [['Mercadería (valor del fabricante)', c.valor_mercaderia], [c.etiqueta_jcb, c.monto_jcb]]
  const logistica = [[`Flete estimado (${c.kg.toLocaleString('es-PE')} kg)`, c.flete], ['Seguro de la carga', c.seguro]]
  const partes = [
    { nombre: 'Fabricante', valor: c.valor_mercaderia }, { nombre: 'JCB', valor: c.monto_jcb },
    ...(c.incluye_logistica ? [{ nombre: 'Flete', valor: c.flete }, { nombre: 'Seguro', valor: c.seguro }] : []),
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Tarjeta titulo="Costeo de la operación" acciones={<span className="text-xs text-texto-suave">Referencial · US$</span>}>
        <dl className="flex flex-col divide-y divide-borde text-sm">
          {filas.map(([k, v]) => <div key={k} className="flex justify-between py-2"><dt>{k}</dt><dd className="font-semibold">{monto(v)}</dd></div>)}
          <div className="flex justify-between bg-superficie-alt px-2 py-2"><dt className="font-semibold">Total mercadería a pagar</dt><dd className="font-semibold">{monto(c.total_mercaderia)}</dd></div>
          {logistica.map(([k, v]) => <div key={k} className="flex justify-between py-2"><dt>{k}{!c.incluye_logistica && <span className="text-xs text-texto-suave"> (no incluido por el Incoterm)</span>}</dt><dd>{monto(v)}</dd></div>)}
          <div className="flex justify-between py-2"><dt className="font-semibold">Costo puesto en destino (referencial)</dt><dd className="text-lg font-semibold">{monto(c.costo_puesto)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-texto-suave">Aranceles e impuestos de importación no incluidos: su estimado, si las tasas están activas, está en la pestaña Pagos. Costo unitario puesto: {monto(c.costo_unitario)} ({cantidad.toLocaleString('es-PE')} u.). Los parámetros del flete y del seguro se ajustan en Configuración.</p>
      </Tarjeta>
      <Tarjeta titulo="Distribución">
        <div className="h-56">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={partes} dataKey="valor" nameKey="nombre" innerRadius={55} outerRadius={85} paddingAngle={2} isAnimationActive={false}>
                {partes.map((x, i) => <Cell key={x.nombre} fill={COLORES[i]} />)}
              </Pie>
              <Tooltip formatter={(v) => monto(v)} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="flex flex-wrap justify-center gap-3 text-xs">
          {partes.map((x, i) => <li key={x.nombre} className="flex items-center gap-1"><span className="size-2.5 rounded-full" style={{ background: COLORES[i] }} />{x.nombre} {pct(x.valor, c.costo_puesto)} %</li>)}
        </ul>
        <p className="mt-3 rounded-control bg-superficie-alt p-2 text-sm">Resultado para JCB en esta orden: <b>{monto(c.monto_jcb)}</b> ({c.resultado_jcb_pct} % de la mercadería).</p>
      </Tarjeta>
    </div>
  )
}
