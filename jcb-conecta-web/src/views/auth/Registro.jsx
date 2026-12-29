import { Check, CheckCircle2, Factory, FileDown, FileText, Paperclip, ShoppingBag, Upload, X } from 'lucide-react'
import { Link, useSearchParams } from '@/navegacion'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import { CamposCuenta } from '../../components/empresas/CuentaBancaria'
import GuiaDocumento from '../../components/empresas/GuiaDocumento'
import Recorrido from '../../components/vida/Recorrido'
import useRegistro, { PASO_FINAL } from '../../hooks/useRegistro'
import AuthLayout from '../../layouts/AuthLayout'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'

const FORMATOS = '.pdf,.jpg,.jpeg,.png,.webp'
const CUENTAS = [
  { tipo: 'comprador', icono: ShoppingBag, titulo: 'Comprar en Gamarra', detalle: 'Tengo una tienda o distribuyo ropa en Venezuela', ventajas: ['Precios de fábrica', 'JCB revisa cada pedido', 'Si algo falla, JCB lo resuelve contigo'] },
  { tipo: 'fabricante', icono: Factory, titulo: 'Vender a Venezuela', detalle: 'Tengo un taller o una marca en Perú', ventajas: ['Compradores verificados', 'Cobras a través de JCB', 'Produces con el anticipo confirmado'] },
]
const CARTA = 'carta_responsabilidad'

export default function Registro() {
  const [params] = useSearchParams()
  const ref = params.get('ref')
  const r = useRegistro(params.get('invitacion'), ref)
  const etiquetaId = r.config?.identificador ?? 'RUC/RIF'

  if (r.cargando) return <AuthLayout pestana="registro">{r.mensaje ? <p className="text-sm text-peligro">{r.mensaje}</p> : <Cargando />}</AuthLayout>

  if (r.paso === PASO_FINAL) {
    return (
      <AuthLayout pestana="registro">
        <div className="flex flex-col items-center gap-3 text-center">
          <CheckCircle2 className="size-10 text-exito" aria-hidden />
          <h1 className="titular-marca text-2xl leading-tight">Solicitud enviada</h1>
          <p className="text-sm text-texto-suave">JCB revisará tus datos{r.esFabricante ? ' y documentos' : ''}. Te avisaremos por correo cuando tu cuenta esté activa.</p>
          <Link to="/ingresar" className="text-sm text-primario hover:underline">Volver a ingresar</Link>
        </div>
      </AuthLayout>
    )
  }

  /** Campo unido a los datos del registro. */
  const campo = (clave, etiqueta, extra = {}) => (
    <Campo etiqueta={etiqueta} value={r.datos[clave]} onChange={(e) => r.cambiar(clave, e.target.value)} error={r.errores[clave]} {...extra} />
  )

  return (
    <AuthLayout pestana="registro" ancho="max-w-lg">
      <div className="mb-6"><Recorrido etiqueta={`Paso ${r.paso + 1} de ${PASO_FINAL}`} pasos={['Cuenta', 'Tus datos', 'Empresa', r.esFabricante ? 'Documentos' : 'Términos']} hechos={r.paso} /></div>

      {r.paso === 0 && (
        <div className="flex flex-col gap-4">
          <div><h1 className="titular-marca text-2xl leading-tight">¿Qué quieres hacer?</h1><p className="text-sm text-texto-suave">Tu solicitud será evaluada por JCB antes de activarse.</p></div>
          {r.invitacion && <p className="rounded-control bg-info-fondo p-2 text-sm text-info">Registro por invitación de JCB para {r.invitacion.nombre}.</p>}
          {ref && !r.invitacion && <p className="rounded-control bg-info-fondo p-2 text-sm text-info">Te registras con el código de recomendación {ref}.</p>}
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Tipo de cuenta">
            {CUENTAS.filter((x) => !r.invitacion || x.tipo === r.datos.tipo).map((x) => {
              const elegida = r.datos.tipo === x.tipo
              return (
                <button key={x.tipo} type="button" aria-pressed={elegida} onClick={() => !elegida && r.cambiarTipo(x.tipo)}
                  className={`rol-${x.tipo} rounded-tarjeta border p-4 text-left transition hover:border-acento ${elegida ? 'border-acento bg-acento/8 ring-1 ring-acento' : 'border-borde bg-superficie'}`}>
                  <span className="mb-3 grid size-11 place-items-center rounded-full bg-(--rol-fondo) text-(--rol)"><x.icono className="size-5" aria-hidden /></span>
                  <b className="block text-lg leading-tight">{x.titulo}</b><span className="text-sm text-texto-suave">{x.detalle}</span>
                  <ul className="mt-3 flex flex-col gap-1.5 text-sm">{x.ventajas.map((t) => <li key={t} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-acento-fuerte" aria-hidden />{t}</li>)}</ul>
                </button>
              )
            })}
          </div>
          {r.esFabricante && (
            <div className="text-sm text-texto-suave">
              <p className="font-medium text-texto">Ten a la mano, en foto o PDF:</p>
              <ul className="mt-1 list-disc pl-5">{r.config.documentos.map((d) => <li key={d.clave}>{d.nombre}{!d.obligatorio && ' (opcional)'}</li>)}</ul>
              <p className="mt-1">La carta la descargas aquí mismo con tus datos ya escritos, solo para firmar.</p>
            </div>
          )}
        </div>
      )}

      {r.paso === 1 && (
        <div className="flex flex-col gap-3">
          <div><h1 className="titular-marca text-2xl leading-tight">Datos personales</h1><p className="text-sm text-texto-suave">De la persona que representa a la empresa.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {campo('contacto_pais', 'País', { opciones: Object.keys(r.config.documentos_persona) })}
            {campo('contacto_tipo_documento', 'Tipo de documento', { opciones: r.documentosPersona, value: r.tipoDocumento })}
            {campo('contacto_documento', `Número de ${r.tipoDocumento || 'documento'}`, { maxLength: 30, className: 'sm:col-span-2', ayuda: r.config.ayuda_documento[r.tipoDocumento] })}
            {campo('contacto_nombres', 'Nombres', { maxLength: 55, autoComplete: 'given-name' })}
            {campo('contacto_apellidos', 'Apellidos', { maxLength: 60, autoComplete: 'family-name' })}
            {campo('contacto_cargo', 'Cargo', { maxLength: 80, placeholder: 'Ej.: gerente general' })}
            {campo('telefono', 'Teléfono', { type: 'tel', maxLength: 40, placeholder: r.esFabricante ? '+51 987 654 321' : '+58 412 123 4567' })}
            {campo('correo', 'Correo electrónico', { type: 'email', className: 'sm:col-span-2', ayuda: 'Con este correo ingresarás a la plataforma.' })}
          </div>
        </div>
      )}

      {r.paso === 2 && (
        <div className="flex flex-col gap-3">
          <h1 className="titular-marca text-2xl leading-tight">Datos de la empresa</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            {campo('identificador', etiquetaId, { maxLength: 30 })}
            {campo('razon_social', 'Razón social', { maxLength: 160 })}
            {campo('direccion', r.esFabricante ? 'Dirección del local o fábrica' : 'Dirección', { maxLength: 200, className: 'sm:col-span-2', placeholder: r.esFabricante ? 'Ej.: Jr. Gamarra 1240, La Victoria' : undefined })}
            {campo('ciudad', `Ciudad (${r.config.pais})`, { maxLength: 80 })}
            {campo('rubro', 'Rubro (opcional)', { maxLength: 120, placeholder: 'Ej.: polos, jeans, lencería…' })}
          </div>
          {r.esFabricante && (
            <section className="rounded-control border border-borde p-3">
              <h2 className="mb-2 text-sm font-medium">Cuenta bancaria para tus pagos</h2>
              <CamposCuenta registro valores={r.datos} errores={r.errores} alCambiar={r.cambiar} />
              <p className="mt-2 text-xs text-texto-suave">Debe estar a nombre de la empresa. Solo la ve JCB, para pagarte. Los compradores no la ven.</p>
            </section>
          )}
        </div>
      )}

      {r.paso === 3 && (
        <div className="flex flex-col gap-3">
          <div><h1 className="titular-marca text-2xl leading-tight">{r.esFabricante ? 'Documentos y responsabilidades' : 'Términos y responsabilidades'}</h1><p className="text-sm text-texto-suave">{r.esFabricante ? <>Adjunta los documentos completos y legibles. {AYUDA_ARCHIVO.documento}</> : 'Lee y acepta las condiciones para enviar tu solicitud.'}</p></div>
          {r.config.documentos.map((d) => {
            const archivo = r.archivos[d.clave]
            const error = r.errores[`documentos.${d.clave}`]
            const esCarta = d.clave === CARTA
            return (
              <div key={d.clave} className={`flex items-start justify-between gap-3 rounded-tarjeta border p-3 transition ${error ? 'border-peligro' : archivo ? 'border-exito bg-exito-fondo' : d.obligatorio ? 'border-borde' : 'border-dashed border-borde'}`}>
                {archivo ? <Check className="mt-0.5 size-5 shrink-0 text-exito" aria-hidden /> : <Upload className="mt-0.5 size-5 shrink-0 text-acento-fuerte" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{d.nombre}{!d.obligatorio && <span className="font-normal text-texto-suave"> (opcional)</span>}</div>
                  <div className="truncate text-xs text-texto-suave">{archivo ? archivo.name : 'Sin adjuntar'}</div>
                  {esCarta && <Boton className="mt-1.5" variante="secundario" tamano="sm" icono={FileDown} onClick={r.carta}>Descargar con mis datos</Boton>}
                  <GuiaDocumento documento={esCarta ? { ...d, modelo: null } : d} />
                  {error && <div className="text-xs text-peligro">{error}</div>}
                </div>
                {archivo ? (
                  <Boton variante="fantasma" tamano="sm" icono={X} onClick={() => r.setArchivos((a) => ({ ...a, [d.clave]: null }))}>Quitar</Boton>
                ) : (
                  <label className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-control border border-borde px-3 text-sm hover:bg-superficie-alt">
                    <Paperclip className="size-4" aria-hidden />Adjuntar
                    <input type="file" accept={FORMATOS} className="sr-only" aria-label={`Adjuntar ${d.nombre}`} onChange={(e) => r.setArchivos((a) => ({ ...a, [d.clave]: e.target.files[0] }))} />
                  </label>
                )}
              </div>
            )
          })}

          <section className="flex flex-col gap-3 rounded-control border border-borde bg-superficie-alt p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium">Términos y condiciones</h2>
              <Boton variante="secundario" tamano="sm" icono={FileText} onClick={r.verTerminos}>Abrir el documento</Boton>
            </div>
            <Aceptacion r={r} clave="acepta_terminos" disabled={!r.terminosAbiertos}>Leí y acepto los términos y condiciones.{!r.terminosAbiertos && <span className="block text-xs text-texto-suave">Abre el documento para poder aceptarlo.</span>}</Aceptacion>
            <Aceptacion r={r} clave="acepta_datos">Autorizo el uso de mis datos personales según la <a className="text-primario hover:underline" href="/privacidad" target="_blank" rel="noreferrer">política de privacidad</a>.</Aceptacion>
            <Aceptacion r={r} clave="acepta_veracidad">Declaro que represento a {r.datos.razon_social || 'la empresa'} y que los datos{r.esFabricante && ' y documentos'} son verdaderos.</Aceptacion>
          </section>
        </div>
      )}

      {r.mensaje && <p className="mt-3 text-sm text-peligro" role="alert">{r.mensaje}</p>}
      <div className="mt-5 flex justify-between gap-2">
        {r.paso > 0 ? <Boton variante="secundario" onClick={r.atras}>Atrás</Boton> : <span />}
        {r.paso < 3 ? <Boton onClick={r.siguiente}>Continuar</Boton> : <Boton cargando={r.enviando} onClick={r.enviar}>Enviar solicitud</Boton>}
      </div>
    </AuthLayout>
  )
}

function Aceptacion({ r, clave, disabled, children }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" disabled={disabled} checked={r.acepta[clave]} onChange={(e) => r.setAcepta((a) => ({ ...a, [clave]: e.target.checked }))} />
      <span>{children}</span>
    </label>
  )
}
