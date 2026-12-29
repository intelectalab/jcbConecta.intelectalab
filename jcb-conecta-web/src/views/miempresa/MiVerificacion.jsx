import { CheckCircle2, Clock, FilePlus2, Star } from 'lucide-react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ExpedienteDocumentos from '../../components/empresas/ExpedienteDocumentos'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import CifraViva from '../../components/vida/CifraViva'
import { useVerificacion } from '../../hooks/useMiEmpresa'
import { DOCUMENTO } from '../../utils/estados'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'

/* Estado de cada documento del expediente: sin adjuntar o el estado que le dio JCB. */
const SIN_ADJUNTAR = 'Sin adjuntar'
const estadoDoc = (d) => d.documento?.estado ?? SIN_ADJUNTAR
const FILTROS = [{ clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: estadoDoc,
  opciones: [SIN_ADJUNTAR, DOCUMENTO.PENDIENTE, DOCUMENTO.VERIFICADO].map((e) => ({ value: e, label: e })) }]
const TARJETAS = [
  { clave: 'sin_adjuntar', prueba: (d) => !d.documento },
  { clave: 'por_verificar', prueba: (d) => d.documento?.estado === DOCUMENTO.PENDIENTE },
  { clave: 'verificados', prueba: (d) => d.documento?.estado === DOCUMENTO.VERIFICADO },
]
const TEXTO = (d) => [d.tipo, d.documento?.nombre]

function Estrellas({ valor }) {
  return (
    <span className="flex gap-0.5" aria-label={valor ? `${valor} de 5` : 'Sin evaluar'}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`size-4 ${valor && i <= valor ? 'fill-aviso text-aviso' : 'text-borde'}`} aria-hidden />)}
    </span>
  )
}

export default function MiVerificacion() {
  const v = useVerificacion()
  const f = useFiltrosLista(v.datos?.documentos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: f.conteos[clave], activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  if (v.error) return <MensajeError mensaje={v.error} alReintentar={v.recargar} />
  if (!v.datos) return <Cargando />
  const total = v.datos.documentos.length
  const verificados = v.datos.documentos_verificados
  const faltan = v.datos.documentos.filter((d) => !d.documento).length
  const puntajes = v.datos.criterios.map((c) => c.puntaje).filter(Boolean)
  const promedio = puntajes.length && puntajes.length === v.datos.criterios.length ? puntajes.reduce((a, b) => a + b, 0) / puntajes.length : null
  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina titulo="Mi verificación" descripcion="Los compradores confían más en un expediente completo." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <TarjetaIndicador etiqueta="Sin adjuntar" icono={FilePlus2} detalle="Te falta subirlos" {...tarjeta('sin_adjuntar')} />
        <TarjetaIndicador etiqueta="Por verificar" icono={Clock} detalle="JCB los está revisando" {...tarjeta('por_verificar')} />
        <TarjetaIndicador etiqueta="Verificados" icono={CheckCircle2} detalle={`De ${total} documentos`} {...tarjeta('verificados')} />
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-4">
          <section className="rounded-tarjeta bg-primario p-5 text-center text-primario-texto" aria-label="Avance del expediente">
            <div className="mx-auto mb-3 grid size-36 place-items-center rounded-full" style={{ background: `conic-gradient(var(--color-acento) ${total ? (verificados / total) * 100 : 0}%, rgb(255 255 255 / .15) 0)` }}>
              <div className="grid size-28 place-items-center rounded-full bg-primario"><span><b className="cifra block text-3xl"><CifraViva valor={`${verificados}/${total}`} /></b><span className="text-xs text-lateral-texto">documentos</span></span></div>
            </div>
            <b className="block">{verificados === total ? 'Expediente completo' : faltan ? `Te ${faltan === 1 ? 'falta 1 documento' : `faltan ${faltan} documentos`}` : 'JCB está revisando tus documentos'}</b>
            <p className="mt-1 text-sm text-lateral-texto">{promedio ? `JCB te evaluó con ${promedio.toFixed(1)} de 5` : 'JCB aún no termina tu evaluación'}</p>
          </section>
          <Tarjeta titulo="Evaluación de JCB">
            <ul className="flex flex-col gap-2">
              {v.datos.criterios.map((c) => <li key={c.nombre} className="flex items-center justify-between gap-3 text-sm"><span>{c.nombre}</span><Estrellas valor={c.puntaje} /></li>)}
            </ul>
          </Tarjeta>
        </div>
        <Tarjeta titulo="Documentos" acciones={<Insignia>{v.datos.estado}</Insignia>}>
          <BarraFiltros f={f} placeholder="Buscar documento" />
          {f.filtrados.length ? <ExpedienteDocumentos documentos={f.filtrados} alSubir={v.subir} subiendo={v.subiendo} />
            : <p className="py-3 text-sm text-texto-suave">{total ? 'Ningún documento coincide con los filtros.' : 'No hay documentos que presentar.'}</p>}
          <p className="mt-2 text-xs text-texto-suave">{AYUDA_ARCHIVO.documento} Los documentos nuevos quedan pendientes hasta que JCB los verifique.</p>
        </Tarjeta>
      </div>
      <p className="rounded-control bg-info-fondo p-3 text-sm text-info">Mantén tus documentos vigentes para conservar tu estado «Aprobado».</p>
    </div>
  )
}
