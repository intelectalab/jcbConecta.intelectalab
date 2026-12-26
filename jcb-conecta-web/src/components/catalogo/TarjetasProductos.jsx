import TarjetaIndicador from '../common/TarjetaIndicador'

/** Fila de tarjetas dinámicas de una lista de productos. tarjetas: de tarjetasProducto(); f: useFiltrosLista; cargado: hay datos. */
export default function TarjetasProductos({ tarjetas, f, cargado }) {
  return (
    <div className={`mb-4 grid grid-cols-2 gap-3 ${tarjetas.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
      {tarjetas.map((t) => (
        <TarjetaIndicador key={t.clave} etiqueta={t.etiqueta} icono={t.icono} detalle={t.detalle} valor={cargado ? f.conteos[t.clave] : '—'}
          activa={f.tarjeta === t.clave} alSeleccionar={() => f.elegirTarjeta(t.clave)} />
      ))}
    </div>
  )
}
