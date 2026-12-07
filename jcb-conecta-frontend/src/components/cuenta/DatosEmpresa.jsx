import { useState } from 'react'
import { useActualizarEmpresa } from '../../hooks/useMiEmpresa'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Insignia from '../common/Insignia'
import Tarjeta from '../common/Tarjeta'
import ExpedienteDocumentos from '../empresas/ExpedienteDocumentos'

/** Perfil de una cuenta de empresa: datos editables y documentos verificados. */
export default function DatosEmpresa({ empresa, alGuardar }) {
  const esFab = empresa.tipo === 'fabricante'
  const [d, setD] = useState({
    contacto: empresa.contacto ?? '', telefono: empresa.telefono ?? '', correo: empresa.correo ?? '', ciudad: empresa.ciudad ?? '',
    ...(esFab ? { punto_produccion: empresa.punto_produccion ?? '' } : {}),
  })
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const empresaApi = useActualizarEmpresa()
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })

  const guardar = async () => {
    setGuardando(true); setErrores({})
    const r = await empresaApi.guardar(d)
    setErrores(r.errores)
    if (r.ok) alGuardar()
    setGuardando(false)
  }

  return (
    <>
      <Tarjeta titulo="Datos de la empresa" acciones={<Insignia>{empresa.estado}</Insignia>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Razón social" value={empresa.razon_social} disabled />
          <Campo etiqueta={empresa.etiqueta_identificador} value={empresa.identificador ?? ''} disabled ayuda="Para cambiar razón social o identificador, comunícate con JCB." />
          <Campo etiqueta="Persona de contacto" value={d.contacto} onChange={set('contacto')} error={errores.contacto} />
          <Campo etiqueta="Teléfono" value={d.telefono} onChange={set('telefono')} error={errores.telefono} />
          <Campo etiqueta="Correo" type="email" value={d.correo} onChange={set('correo')} error={errores.correo} />
          <Campo etiqueta="Ciudad" value={d.ciudad} onChange={set('ciudad')} error={errores.ciudad} />
          {esFab && <Campo className="sm:col-span-2" etiqueta="Punto de producción" value={d.punto_produccion} onChange={set('punto_produccion')} error={errores.punto_produccion} />}
        </div>
        <div className="mt-4"><Boton cargando={guardando} onClick={guardar}>Guardar cambios</Boton></div>
      </Tarjeta>
      <Tarjeta titulo="Documentos verificados">
        <ExpedienteDocumentos documentos={empresa.documentos.filter((x) => x.documento)} />
        {!empresa.documentos.some((x) => x.documento) && <p className="text-sm text-texto-suave">Aún no hay documentos.</p>}
      </Tarjeta>
    </>
  )
}
