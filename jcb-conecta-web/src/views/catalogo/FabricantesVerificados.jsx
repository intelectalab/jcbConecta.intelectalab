import { MessageSquare, Package, Sparkles, Star, Truck } from 'lucide-react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import { Calificacion } from '../../components/common/Estrellas'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ModalesExploracion from '../../components/catalogo/ModalesExploracion'
import useAbrirChat from '../../hooks/useAbrirChat'
import useExploracion from '../../hooks/useExploracion'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useFabricantesVerificados } from '../../hooks/useCatalogo'

/* La API devuelve todos los fabricantes aprobados: se filtran en el navegador. */
const BIEN_CALIFICADO = 4
const FILTROS = [
  { clave: 'rubro', etiqueta: 'Rubro', todos: 'Todos los rubros', valor: (x) => x.rubro },
  { clave: 'plan', etiqueta: 'Plan', todos: 'Todos los planes', valor: (x) => x.plan },
]
const TARJETAS = [
  { clave: 'bien_calificados', prueba: (x) => (x.calificacion?.promedio ?? 0) >= BIEN_CALIFICADO },
  { clave: 'con_entregas', prueba: (x) => (x.calificacion?.entregados ?? 0) > 0 },
  { clave: 'con_productos', prueba: (x) => x.productos_publicados > 0 },
  { clave: 'sin_opiniones', prueba: (x) => !x.calificacion?.promedio },
]
const TEXTO = (x) => [x.razon_social, x.rubro]

export default function FabricantesVerificados() {
  const r = useFabricantesVerificados()
  const exp = useExploracion()
  const abrirChat = useAbrirChat()
  const f = useFiltrosLista(r.datos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  return (
    <div>
      <EncabezadoPagina titulo="Fabricantes verificados" descripcion="Todos fueron revisados y aprobados por JCB. Los datos de contacto directo no se muestran." />
      {r.error ? <MensajeError mensaje={r.error} alReintentar={r.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Bien calificados" icono={Star} detalle={`${BIEN_CALIFICADO} estrellas o más`} {...tarjeta('bien_calificados')} />
            <TarjetaIndicador etiqueta="Con pedidos entregados" icono={Truck} detalle="Ya cumplieron con otros compradores" {...tarjeta('con_entregas')} />
            <TarjetaIndicador etiqueta="Con productos publicados" icono={Package} detalle="Puedes cotizar hoy" {...tarjeta('con_productos')} />
            <TarjetaIndicador etiqueta="Sin opiniones aún" icono={Sparkles} detalle="Recién llegados a la plataforma" {...tarjeta('sin_opiniones')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar fabricante o rubro" />
          {!r.datos ? <Cargando /> : !f.filtrados.length ? (
            <EstadoVacio mensaje={f.activos ? 'Ningún fabricante coincide con los filtros.' : 'Aún no hay fabricantes verificados.'} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {f.filtrados.map((x) => (
                <div key={x.id} className="producto entra flex flex-col gap-2 rounded-xl border border-borde bg-superficie p-4">
                  <div className="flex items-center justify-between gap-2"><button type="button" onClick={() => exp.verFabricante(x.id)} className="nombre-vivo font-semibold">{x.razon_social}</button><Insignia tono="info">{x.plan}</Insignia></div>
                  <div className="text-sm text-texto-suave">{x.rubro}</div>
                  <div className="text-sm">{x.productos_publicados} productos publicados</div>
                  <Calificacion datos={x.calificacion} />
                  <div className="flex gap-2"><Boton variante="secundario" tamano="sm" onClick={() => exp.verFabricante(x.id)}>Ver perfil</Boton><Boton variante="fantasma" tamano="sm" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: x.id })}>Chat</Boton></div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
