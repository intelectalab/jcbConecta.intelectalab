import { useState } from 'react'
import Prenda from './Prenda'

/** Foto del producto. Sin foto, o si no carga, dibuja la prenda de su categoría. */
export default function ImagenProducto({ src, nombre, categoria, className = '', alt = nombre ?? '' }) {
  const [fallo, setFallo] = useState(null)
  if (!src || fallo === src) return <Prenda nombre={nombre} categoria={categoria} className={className} />
  return <img src={src} alt={alt} loading="lazy" onError={() => setFallo(src)} className={`${className} object-cover`} />
}
