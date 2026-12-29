import { Factory, MessageSquare, Package, Sparkles, Star, Truck } from 'lucide-react'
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
import TarjetaVisual, { GRILLA } from '../../components/vida/TarjetaVisual'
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
            <div className={GRILLA}>
              {f.filtrados.map((x, i) => (
                <TarjetaVisual key={x.id} indice={i} portada={{ icono: Factory, rol: 'fabricante', nombre: x.razon_social }} alAbrir={() => exp.verFabricante(x.id)} abrir="Ver el taller" insignias={<Insignia tono="info">{x.plan}</Insignia>}
                  titulo={x.razon_social} sub={x.rubro} cifra={`${x.productos_publicados} ${x.productos_publicados === 1 ? 'producto' : 'productos'}`} detalle="para comprar hoy"
                  acciones={<><Boton variante="secundario" tamano="sm" onClick={() => exp.verFabricante(x.id)}>Ver el taller</Boton><Boton variante="fantasma" tamano="sm" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: x.id })}>Escribirle</Boton></>}>
                  <Calificacion datos={x.calificacion} />
                </TarjetaVisual>
              ))}
            </div>
          )}
        </>
      )}
      <ModalesExploracion exp={exp} />
    </div>
  )
}
