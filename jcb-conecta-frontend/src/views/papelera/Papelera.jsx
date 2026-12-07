import { RotateCcw } from 'lucide-react'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import usePapelera from '../../hooks/usePapelera'
import { fechaHora } from '../../utils/formato'

export default function Papelera() {
  const p = usePapelera()
  const columnas = [
    { clave: 'titulo', titulo: 'Registro', render: (r) => <><div className="font-medium">{r.titulo}</div>{r.detalle && <div className="text-xs text-texto-suave">{r.detalle}</div>}</> },
    { clave: 'borrado_at', titulo: 'Borrado el', render: (r) => fechaHora(r.borrado_at) },
    { clave: 'acciones', titulo: '', className: 'text-right', render: (r) => <Boton variante="secundario" tamano="sm" icono={RotateCcw} onClick={() => p.restaurar(r.id)}>Restaurar</Boton> },
  ]
  return (
    <div>
      <EncabezadoPagina titulo="Papelera" descripcion="Registros borrados. Al restaurar un registro vuelven con él los datos que se borraron junto a él."
        acciones={<>
          <input type="search" placeholder="Buscar…" aria-label="Buscar en la papelera" value={p.buscador.texto} onChange={(e) => p.buscador.setTexto(e.target.value)}
            className="h-10 w-56 rounded-control border border-borde bg-superficie px-3 text-sm" />
          <BotonActualizar alActualizar={p.registros.recargar} cargando={p.registros.cargando} />
        </>} />
      {p.entidades.error && <MensajeError mensaje={p.entidades.error} alReintentar={p.entidades.recargar} />}
      {p.entidades.datos?.length === 0 && <EstadoVacio mensaje="No tienes acceso a ninguna sección de la papelera." />}
      {p.entidades.datos?.length > 0 && (
        <>
          <Pestanas opciones={p.entidades.datos.map((e) => ({ clave: e.clave, etiqueta: e.etiqueta }))} activa={p.entidad} alCambiar={p.setEntidad} />
          {p.registros.error ? <MensajeError mensaje={p.registros.error} alReintentar={p.registros.recargar} /> : (
            <Tabla columnas={columnas} filas={p.registros.datos?.data} cargando={p.registros.cargando} vacio="La papelera está vacía."
              paginacion={p.registros.datos} alCambiarPagina={p.setPagina} />
          )}
        </>
      )}
    </div>
  )
}
