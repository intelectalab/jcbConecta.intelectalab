import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

/**
 * Gráfico de barras. datos: [{ etiqueta, valor }]. formato: (valor) => texto (montos, cantidades).
 * Sin animación: así se dibuja aunque la pestaña esté en segundo plano.
 */
export default function GraficoBarras({ datos, formato = (v) => v, color = 'var(--color-primario)', alto = 'h-56' }) {
  const abreviado = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 })}k` : v)
  return (
    <div className={alto}>
      <ResponsiveContainer>
        <BarChart data={datos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-borde)" />
          <XAxis dataKey="etiqueta" tick={{ fontSize: 12, fill: 'var(--color-texto-suave)' }} axisLine={false} tickLine={false} />
          <YAxis width={44} tick={{ fontSize: 12, fill: 'var(--color-texto-suave)' }} axisLine={false} tickLine={false} tickFormatter={abreviado} allowDecimals={false} />
          <Tooltip formatter={(v) => [formato(v), '']} separator="" cursor={{ fill: 'var(--color-superficie-alt)' }} />
          <Bar dataKey="valor" fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
