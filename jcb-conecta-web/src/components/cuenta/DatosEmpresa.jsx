import { useState } from 'react'
import { useActualizarEmpresa } from '../../hooks/useMiEmpresa'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Insignia from '../common/Insignia'
import Tarjeta from '../common/Tarjeta'
import { CUENTA_VACIA } from '../../utils/cuentaBancaria'
import { CamposCuenta } from '../empresas/CuentaBancaria'
import ExpedienteDocumentos from '../empresas/ExpedienteDocumentos'

/** Perfil de una cuenta de empresa: datos editables y, en el fabricante, sus documentos. */
export default function DatosEmpresa({ empresa, alGuardar }) {
  const esFab = empresa.tipo === 'fabricante'
  const [d, setD] = useState({
    contacto: empresa.contacto ?? '', contacto_cargo: empresa.contacto_cargo ?? '', telefono: empresa.telefono ?? '', correo: empresa.correo ?? '', ciudad: empresa.ciudad ?? '',
    ...(esFab ? { punto_produccion: empresa.punto_produccion ?? '', ...Object.fromEntries(Object.keys(CUENTA_VACIA).map((k) => [k, empresa.cuenta?.[k] ?? ''])) } : {}),
  })
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const empresaApi = useActualizarEmpresa()
  const cambiaCuenta = esFab && Object.keys(CUENTA_VACIA).some((k) => (d[k] ?? '').trim() !== (empresa.cuenta?.[k] ?? ''))
  const [clave, setClave] = useState('')
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })

  const guardar = async () => {
    setGuardando(true); setErrores({})
    // Los datos vacíos viajan como nulos: la cuenta es opcional.
    const r = await empresaApi.guardar({ ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.trim() || null])), ...(cambiaCuenta ? { password_actual: clave } : {}) })
    setErrores(r.errores)
    if (r.ok) { setClave(''); alGuardar() }
    setGuardando(false)
  }

  return (
    <>
      <Tarjeta titulo="Datos de la empresa" acciones={<Insignia>{empresa.estado}</Insignia>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Razón social" value={empresa.razon_social} disabled />
          <Campo etiqueta={empresa.etiqueta_identificador} value={empresa.identificador ?? ''} disabled ayuda="Para cambiar razón social o identificador, comunícate con JCB." />
          <Campo etiqueta="Persona de contacto" value={d.contacto} onChange={set('contacto')} error={errores.contacto} />
          <Campo etiqueta="Cargo" maxLength={80} value={d.contacto_cargo} onChange={set('contacto_cargo')} error={errores.contacto_cargo} />
          <Campo etiqueta="Teléfono" value={d.telefono} onChange={set('telefono')} error={errores.telefono} />
          <Campo etiqueta="Correo" type="email" value={d.correo} onChange={set('correo')} error={errores.correo} />
          <Campo etiqueta="Ciudad" value={d.ciudad} onChange={set('ciudad')} error={errores.ciudad} />
          {esFab && <Campo className="sm:col-span-2" etiqueta="Punto de producción" value={d.punto_produccion} onChange={set('punto_produccion')} error={errores.punto_produccion} />}
        </div>
        {esFab && (
          <div className="mt-4 border-t border-borde pt-4">
            <h4 className="text-sm font-semibold">Cuenta bancaria para tus pagos</h4>
            <p className="mb-3 text-xs text-texto-suave">Solo la ve JCB. Si la cambias, JCB la confirmará contigo antes del próximo pago.</p>
            <CamposCuenta valores={d} errores={errores} alCambiar={(k, v) => setD({ ...d, [k]: v })} />
            {cambiaCuenta && <Campo className="mt-3 sm:max-w-sm" etiqueta="Tu contraseña actual" type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} error={errores.password_actual} ayuda="La pedimos porque estás cambiando la cuenta bancaria." />}
          </div>
        )}
        <div className="mt-4"><Boton cargando={guardando} onClick={guardar}>Guardar cambios</Boton></div>
      </Tarjeta>
      {esFab && (
        <Tarjeta titulo="Documentos verificados">
          <ExpedienteDocumentos documentos={empresa.documentos.filter((x) => x.documento)} />
          {!empresa.documentos.some((x) => x.documento) && <p className="text-sm text-texto-suave">Aún no hay documentos.</p>}
        </Tarjeta>
      )}
    </>
  )
}
