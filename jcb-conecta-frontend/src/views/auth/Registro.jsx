import { CheckCircle2, ChevronDown, FileDown, Paperclip, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Link, useSearchParams } from 'react-router-dom'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import { CamposCuenta } from '../../components/empresas/CuentaBancaria'
import useRegistro from '../../hooks/useRegistro'
import AuthLayout from '../../layouts/AuthLayout'
import { descargarModelo } from '../../services/registro'
import { CUENTA_VACIA } from '../../utils/cuentaBancaria'
import { mensajeError } from '../../utils/errores'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'

const FORMATOS = '.pdf,.jpg,.jpeg,.png,.webp'

export default function Registro() {
  const [params] = useSearchParams()
  const ref = params.get('ref')
  const r = useRegistro(params.get('invitacion'), ref)
  const etiquetaId = r.config?.identificador ?? 'RUC/RIF'

  if (!r.opciones) return <AuthLayout pestana="registro">{r.mensaje ? <p className="text-sm text-peligro">{r.mensaje}</p> : <Cargando />}</AuthLayout>

  if (r.paso === 4) {
    return (
      <AuthLayout pestana="registro">
        <div className="flex flex-col items-center gap-3 text-center">
          <CheckCircle2 className="size-10 text-exito" aria-hidden />
          <h1 className="titular-marca text-2xl leading-tight">Solicitud enviada</h1>
          <p className="text-sm text-texto-suave">JCB revisará tus datos y documentos. Te avisaremos por correo cuando tu cuenta esté activa.</p>
          <Link to="/ingresar" className="text-sm text-primario hover:underline">Volver a ingresar</Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout pestana="registro" ancho="max-w-lg">
      <div className="mb-4 flex gap-1" aria-label={`Paso ${r.paso + 1} de 4`}>
        {[0, 1, 2, 3].map((i) => <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= r.paso ? 'bg-primario' : 'bg-borde'}`} />)}
      </div>

      {r.paso === 0 && (
        <div className="flex flex-col gap-4">
          <div><h1 className="titular-marca text-2xl leading-tight">Crear cuenta</h1><p className="text-sm text-texto-suave">Tu solicitud será evaluada por JCB antes de activarse.</p></div>
          {r.invitacion && <p className="rounded-control bg-info-fondo p-2 text-sm text-info">Registro por invitación de JCB para {r.invitacion.nombre}.</p>}
          {ref && !r.invitacion && <p className="rounded-control bg-info-fondo p-2 text-sm text-info">Te registras con el código de recomendación {ref}.</p>}
          <Campo etiqueta="Tipo de cuenta">
            <select className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={r.datos.tipo} disabled={Boolean(r.invitacion)}
              onChange={(e) => r.cambiarTipo(e.target.value)}>
              <option value="comprador">Comprador</option>
              <option value="fabricante">Fabricante</option>
            </select>
          </Campo>
        </div>
      )}

      {r.paso === 1 && (
        <div className="flex flex-col gap-3">
          <h1 className="titular-marca text-2xl leading-tight">Datos de la empresa</h1>
          <Campo etiqueta="Razón social" value={r.datos.razon_social} onChange={(e) => r.cambiar('razon_social', e.target.value)} error={r.errores.razon_social} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta={etiquetaId} value={r.datos.identificador} onChange={(e) => r.cambiar('identificador', e.target.value)} error={r.errores.identificador} />
            <Campo etiqueta="País" value={r.config.pais} disabled />
            <Campo etiqueta="Ciudad" value={r.datos.ciudad} onChange={(e) => r.cambiar('ciudad', e.target.value)} error={r.errores.ciudad} />
            {r.datos.tipo === 'fabricante' && <Campo etiqueta="Rubro principal" placeholder="Ej.: polos, jeans, lencería…" value={r.datos.rubro} onChange={(e) => r.cambiar('rubro', e.target.value)} error={r.errores.rubro} />}
            {r.datos.tipo === 'fabricante' && <Campo etiqueta="Punto de producción" placeholder="Ej.: Jr. Gamarra 1240, La Victoria" value={r.datos.punto_produccion} onChange={(e) => r.cambiar('punto_produccion', e.target.value)} error={r.errores.punto_produccion} />}
            <Campo etiqueta="Persona de contacto" value={r.datos.contacto} onChange={(e) => r.cambiar('contacto', e.target.value)} error={r.errores.contacto} />
            <Campo etiqueta="Cargo (opcional)" placeholder="Ej.: gerente, ventas…" maxLength={80} value={r.datos.contacto_cargo} onChange={(e) => r.cambiar('contacto_cargo', e.target.value)} error={r.errores.contacto_cargo} />
            <Campo etiqueta="Teléfono" type="tel" placeholder={r.datos.tipo === 'fabricante' ? '+51 987 654 321' : '+58 412 123 4567'} maxLength={40} value={r.datos.telefono} onChange={(e) => r.cambiar('telefono', e.target.value)} error={r.errores.telefono} />
            <Campo etiqueta="Correo" type="email" value={r.datos.correo} onChange={(e) => r.cambiar('correo', e.target.value)} error={r.errores.correo}
              ayuda="Con este correo ingresarás a la plataforma." />
          </div>
          {r.datos.tipo === 'fabricante' && (
            <details className="group rounded-control border border-borde" open={Object.keys(CUENTA_VACIA).some((k) => r.errores[k]) || undefined}>
              <summary className="flex list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium">
                <span>Cuenta bancaria para tus pagos <span className="font-normal text-texto-suave">(opcional, puedes agregarla después)</span></span>
                <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" aria-hidden />
              </summary>
              <div className="border-t border-borde p-3">
                <CamposCuenta valores={r.datos} errores={r.errores} alCambiar={r.cambiar} />
                <p className="mt-2 text-xs text-texto-suave">Solo la ve JCB, para pagarte. Los compradores no la ven.</p>
              </div>
            </details>
          )}
        </div>
      )}

      {r.paso === 2 && (
        <div className="flex flex-col gap-3">
          <div><h1 className="titular-marca text-2xl leading-tight">Documentos</h1><p className="text-sm text-texto-suave">Adjunta los documentos para la verificación. {AYUDA_ARCHIVO.documento}</p></div>
          {r.config.documentos.map((d) => {
            const archivo = r.archivos[d.clave]
            const error = r.errores[`documentos.${d.clave}`]
            return (
              <div key={d.clave} className={`flex items-center justify-between gap-3 rounded-control border p-3 ${error ? 'border-peligro' : 'border-borde'}`}>
                <div className="min-w-0">
                  <div className="text-sm font-medium">{d.nombre}{!d.obligatorio && <span className="font-normal text-texto-suave"> (opcional)</span>}</div>
                  <div className="truncate text-xs text-texto-suave">{archivo ? archivo.name : 'Sin adjuntar'}</div>
                  {d.modelo && (
                    <button type="button" onClick={() => descargarModelo(d).catch((e) => toast.error(mensajeError(e)))} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-acento-fuerte underline-offset-2 hover:underline">
                      <FileDown className="size-3.5" aria-hidden />Descargar el modelo para firmar
                    </button>
                  )}
                  {error && <div className="text-xs text-peligro">{error}</div>}
                </div>
                {archivo ? (
                  <Boton variante="fantasma" tamano="sm" icono={X} onClick={() => r.setArchivos((a) => ({ ...a, [d.clave]: null }))}>Quitar</Boton>
                ) : (
                  <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-control border border-borde px-3 text-sm hover:bg-superficie-alt">
                    <Paperclip className="size-4" aria-hidden />Adjuntar
                    <input type="file" accept={FORMATOS} className="sr-only" onChange={(e) => r.setArchivos((a) => ({ ...a, [d.clave]: e.target.files[0] }))} />
                  </label>
                )}
              </div>
            )
          })}
        </div>
      )}

      {r.paso === 3 && (
        <div className="flex flex-col gap-3">
          <h1 className="titular-marca text-2xl leading-tight">Confirmar</h1>
          <div className="rounded-control border border-borde bg-superficie-alt p-3 text-sm">
            <div className="font-medium">{r.datos.razon_social}</div>
            <div className="text-texto-suave">{r.datos.tipo === 'fabricante' ? 'Fabricante' : 'Comprador'} · {etiquetaId} {r.datos.identificador} · {r.datos.ciudad}, {r.config.pais}</div>
            <div className="text-texto-suave">{r.datos.contacto}{r.datos.contacto_cargo && ` (${r.datos.contacto_cargo})`} · {r.datos.telefono} · {r.datos.correo}</div>
            {r.datos.tipo === 'fabricante' && r.datos.banco && <div className="text-texto-suave">Cuenta {r.datos.banco} {r.datos.cuenta_numero}</div>}
            <div className="text-texto-suave">{Object.values(r.archivos).filter(Boolean).length} documento(s) adjunto(s)</div>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={r.acepta} onChange={(e) => r.setAcepta(e.target.checked)} />
            <span>Acepto los términos de uso, la <a className="text-primario hover:underline" href="/privacidad" target="_blank" rel="noreferrer">política de privacidad</a> y las reglas de la plataforma (chat protegido, anticipos y TRADE PROTECT).</span>
          </label>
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
