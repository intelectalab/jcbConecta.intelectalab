import { Link } from 'react-router-dom'
import Cargando from '../../components/common/Cargando'
import MensajeError from '../../components/common/MensajeError'
import { usePoliticaPrivacidad } from '../../hooks/useCuenta'
import AuthLayout from '../../layouts/AuthLayout'
import { fecha } from '../../utils/formato'

/** P-68 y P-80: política de privacidad pública (la dirección que se declara en Google Play y App Store). */
export default function Privacidad() {
  const p = usePoliticaPrivacidad()
  return (
    <AuthLayout ancho="max-w-2xl">
      {p.error && <MensajeError mensaje={p.error} alReintentar={p.recargar} />}
      {!p.datos && !p.error && <Cargando />}
      {p.datos && (
        <article className="flex flex-col gap-5">
          <header>
            <h1 className="titular-marca text-2xl leading-tight">{p.datos.titulo}</h1>
            <p className="mt-1 text-sm text-texto-suave">Actualizada el {fecha(p.datos.actualizada)}</p>
            {p.datos.borrador && <p className="mt-2 rounded-control border border-borde bg-superficie-alt p-2 text-xs text-texto-suave">Borrador en revisión por JCB.</p>}
          </header>
          {p.datos.secciones.map((s) => (
            <section key={s.titulo}>
              <h2 className="mb-1 font-semibold">{s.titulo}</h2>
              {s.parrafos.map((t) => <p key={t} className="mb-2 text-sm leading-relaxed text-texto-suave">{t}</p>)}
            </section>
          ))}
          <section className="text-sm">
            <h2 className="mb-1 font-semibold">Contacto</h2>
            <p className="text-texto-suave">{p.datos.responsable.nombre} · RUC {p.datos.responsable.ruc}</p>
            <p className="text-texto-suave">{p.datos.responsable.direccion} · {p.datos.responsable.correo}</p>
          </section>
          <p className="text-sm"><Link className="text-primario hover:underline" to="/eliminar-cuenta">Cómo eliminar tu cuenta</Link></p>
        </article>
      )}
    </AuthLayout>
  )
}
