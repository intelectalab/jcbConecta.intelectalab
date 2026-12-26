import Select from 'react-select'

/** Selector basado en react-select con textos en español y colores del tema. */
export default function Selector({ opciones, valor, alCambiar, placeholder = 'Selecciona…', ...props }) {
  return (
    <Select
      options={opciones}
      value={opciones.find((o) => o.value === valor) ?? null}
      onChange={(o) => alCambiar(o?.value ?? null)}
      placeholder={placeholder}
      noOptionsMessage={() => 'Sin opciones'}
      loadingMessage={() => 'Cargando…'}
      classNamePrefix="selector"
      styles={{
        control: (b, s) => ({ ...b, minHeight: 38, borderColor: s.isFocused ? 'var(--color-primario)' : 'var(--color-borde)', boxShadow: 'none', fontSize: 14 }),
        option: (b, s) => ({ ...b, fontSize: 14, backgroundColor: s.isSelected ? 'var(--color-primario)' : s.isFocused ? 'var(--color-superficie-alt)' : 'white' }),
        menu: (b) => ({ ...b, zIndex: 60 }),
      }}
      {...props}
    />
  )
}
