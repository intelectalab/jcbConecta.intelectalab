import { Link } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout'

/** P-81: página pública para pedir la eliminación sin tener la app (la exige Google Play). */
export default function EliminarCuentaInfo() {
  return (
    <AuthLayout ancho="max-w-lg">
      <article className="flex flex-col gap-4 text-sm">
        <h1 className="titular-marca text-2xl leading-tight">Eliminar tu cuenta de JCB CONECTA</h1>
        <p>Puedes eliminar la cuenta de tu empresa desde la web o desde la app, sin escribir a soporte:</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li><Link className="text-primario hover:underline" to="/ingresar">Ingresa</Link> con tu correo y contraseña.</li>
          <li>Abre <strong>Mi cuenta</strong> y la pestaña <strong>Seguridad</strong>.</li>
          <li>Toca <strong>Eliminar mi cuenta</strong>, escribe tu contraseña y la palabra ELIMINAR.</li>
        </ol>
        <p className="text-texto-suave">Si tienes órdenes en curso, anticipos, pagos por cobrar o reclamos abiertos, primero debes cerrarlos; la pantalla te dice cuáles son.</p>
        <h2 className="font-semibold">Qué se elimina y qué se conserva</h2>
        <p className="text-texto-suave">Tu empresa deja de mostrarse, ya no podrás ingresar y se cierran todas tus sesiones. Las órdenes, pagos, expedientes y conversaciones de los trabajos que hiciste se conservan por al menos 5 años, porque la ley lo exige y la otra empresa de cada operación tiene derecho a su historial.</p>
        <p className="text-texto-suave">Si olvidaste tu contraseña, usa «¿Olvidaste tu contraseña?» en la pantalla de ingreso.</p>
        <p><Link className="text-primario hover:underline" to="/privacidad">Política de privacidad</Link></p>
      </article>
    </AuthLayout>
  )
}
