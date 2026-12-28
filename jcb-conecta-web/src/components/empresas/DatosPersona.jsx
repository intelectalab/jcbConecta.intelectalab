/** D-32: datos de quien representa a la empresa y, en el comprador, su dirección y rubro. Solo lectura, para JCB. */
export default function DatosPersona({ persona, contacto, direccion, rubro }) {
  const datos = [
    ['Representante', [persona?.contacto_nombres, persona?.contacto_apellidos].filter(Boolean).join(' ')],
    ['Documento', persona?.contacto_documento && `${persona.contacto_tipo_documento} ${persona.contacto_documento}`],
    ['Cargo', contacto?.contacto_cargo], ['Teléfono', contacto?.telefono], ['Correo', contacto?.correo], ['Ciudad', [contacto?.ciudad, contacto?.pais].filter(Boolean).join(', ')],
    ['País del documento', persona?.contacto_pais], ['Dirección', direccion], ['Rubro', rubro],
  ].filter(([, v]) => v)
  if (!datos.length) return null
  return (
    <dl className="mb-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
      {datos.map(([t, v]) => <div key={t}><dt className="text-xs text-texto-suave">{t}</dt><dd>{v}</dd></div>)}
    </dl>
  )
}
