import { AlertTriangle, Download, FileText, TrendingUp, Wallet } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import { Calificacion } from '../../components/common/Estrellas'
import GraficoBarras from '../../components/common/GraficoBarras'
import IndicadoresFase2 from '../../components/panel/IndicadoresFase2'
import { filasFase2 } from '../../utils/indicadoresFase2'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { useReportes } from '../../hooks/usePaneles'
import { exportarExcel } from '../../utils/exportarExcel'
import { monto, serieMensual } from '../../utils/formato'

/** Reportes (JCB): indicadores de la operación con rango de fechas y exportación a Excel. */
export default function Reportes() {
  const [rango, setRango] = useState({ desde: '', hasta: '' })
  const [exportando, setExportando] = useState(false)
  const r = useReportes(rango.desde, rango.hasta)
  const d = r.datos
  const modalidad = d ? [{ nombre: 'A · Intermediación', valor: d.modalidad.A, monto: d.fase2.modalidad.A.valor, color: 'var(--color-info)' },
    { nombre: 'B · Trading', valor: d.modalidad.B, monto: d.fase2.modalidad.B.valor, color: 'var(--color-aviso)' }] : []

  // Las órdenes una por una solo se piden al exportar.
  const exportar = async () => {
    setExportando(true)
    try { await aExcel(await r.conDetalle()) } catch { toast.error('No se pudo exportar.') }
    setExportando(false)
  }
  const aExcel = (d) => exportarExcel('Reporte de operaciones', 'Órdenes', [
    { titulo: 'Orden', valor: (o) => o.codigo }, { titulo: 'Fecha', valor: (o) => o.fecha },
    { titulo: 'Comprador', valor: (o) => o.comprador, ancho: 28 }, { titulo: 'Fabricante', valor: (o) => o.fabricante, ancho: 28 },
    { titulo: 'Modalidad', valor: (o) => o.modalidad }, { titulo: 'Valor US$', valor: (o) => o.valor },
    { titulo: 'Comisión / margen JCB US$', valor: (o) => o.monto_jcb }, { titulo: 'Total comprador US$', valor: (o) => o.total },
    { titulo: 'Etapa', valor: (o) => o.etapa, ancho: 26 },
  ], d.detalle, [{ hoja: 'Indicadores', columnas: [{ titulo: 'Indicador', valor: (x) => x[0], ancho: 34 }, { titulo: 'Valor', valor: (x) => x[1], ancho: 16 },
    { titulo: 'Detalle', valor: (x) => x[2], ancho: 60 }], filas: [
    ['Periodo', rango.desde || rango.hasta ? `${rango.desde || 'inicio'} a ${rango.hasta || 'hoy'}` : 'Todo', ''],
    ['Volumen operado', d.indicadores.volumen, `${d.indicadores.ordenes} órdenes`], ['Ingreso JCB estimado', d.indicadores.ingreso_jcb, 'Comisión + margen'],
    ['Conversión cotización a orden', `${d.indicadores.conversion} %`, `${d.indicadores.cotizaciones} cotizaciones`], ...filasFase2(d.fase2)] }])

  return (
    <div>
      <EncabezadoPagina titulo="Reportes" descripcion="Indicadores de la operación y de la Fase 2. Filtra por la fecha de creación de las órdenes y cotizaciones (los cobros y las consultas, por su fecha)."
        acciones={<><BotonActualizar alActualizar={r.recargar} cargando={r.cargando} /><Boton variante="secundario" icono={Download} cargando={exportando} disabled={!d || !(d.indicadores.ordenes + d.indicadores.canceladas)} onClick={exportar}>Exportar</Boton></>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Campo etiqueta="Desde" type="date" value={rango.desde} onChange={(e) => setRango((x) => ({ ...x, desde: e.target.value }))} />
        <Campo etiqueta="Hasta" type="date" value={rango.hasta} min={rango.desde || undefined} onChange={(e) => setRango((x) => ({ ...x, hasta: e.target.value }))} />
        {(rango.desde || rango.hasta) && <Boton variante="fantasma" onClick={() => setRango({ desde: '', hasta: '' })}>Quitar filtro</Boton>}
      </div>
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : !d ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <TarjetaIndicador etiqueta="Volumen operado" icono={Wallet} valor={monto(d.indicadores.volumen)} detalle={`${d.indicadores.ordenes} órdenes`} a="/ordenes" />
            <TarjetaIndicador etiqueta="Ingreso JCB estimado" icono={TrendingUp} valor={monto(d.indicadores.ingreso_jcb)} detalle="Comisión + margen" />
            <TarjetaIndicador etiqueta="Conversión cotización a orden" icono={FileText} valor={`${d.indicadores.conversion} %`} detalle={`${d.indicadores.cotizaciones} cotizaciones`} a="/cotizaciones" />
            <TarjetaIndicador etiqueta="Reclamos en curso" icono={AlertTriangle} valor={d.indicadores.reclamos_en_curso} detalle={`${d.indicadores.canceladas} órdenes canceladas en el periodo`} a="/casos" />
          </div>
          <IndicadoresFase2 f={d.fase2} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Órdenes por mes"><GraficoBarras datos={serieMensual(d.ordenes_por_mes)} /></Tarjeta>
            <Tarjeta titulo="Fabricantes por plan"><GraficoBarras datos={d.fabricantes_por_plan.map((x) => ({ etiqueta: x.plan, valor: x.cantidad }))} /></Tarjeta>
            <Tarjeta titulo="Modalidad comercial">
              {!d.indicadores.ordenes ? <EstadoVacio mensaje="Sin órdenes en el período." /> : (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:flex-nowrap">
                  <div className="h-44 w-44 shrink-0">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={modalidad} dataKey="valor" nameKey="nombre" innerRadius={45} outerRadius={70} isAnimationActive={false}>
                          {modalidad.map((m) => <Cell key={m.nombre} fill={m.color} />)}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="flex flex-col gap-2 text-sm">
                    {modalidad.map((m) => <li key={m.nombre} className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ background: m.color }} />{m.nombre}: {m.valor} · {monto(m.monto)}</li>)}
                  </ul>
                </div>
              )}
            </Tarjeta>
            <Tarjeta titulo="Top fabricantes por calificación">
              {!d.top_fabricantes.length ? <EstadoVacio mensaje="Aún no hay calificaciones." /> : (
                <ul className="flex flex-col divide-y divide-borde">
                  {d.top_fabricantes.map((f) => <li key={f.fabricante} className="flex items-center justify-between gap-3 py-2 text-sm"><b className="min-w-0 break-words">{f.fabricante}</b><Calificacion datos={f} /></li>)}
                </ul>
              )}
            </Tarjeta>
          </div>
        </div>
      )}
    </div>
  )
}
