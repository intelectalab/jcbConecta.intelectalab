import { Heart, Package, Sparkles, Tag, Video } from 'lucide-react'

/* Filtros y tarjetas dinámicas de las listas de productos del comprador (catálogo, recomendados y favoritos). */
export const PEDIDO_BAJO = 50
export const MUY_AFIN = 70
export const PRECIO_BAJO = 5

const TARJETAS = {
  afines: { clave: 'afines', etiqueta: 'Muy afines a ti', icono: Sparkles, detalle: `Recomendación de ${MUY_AFIN}% o más`, prueba: (p) => (p.puntaje ?? 0) >= MUY_AFIN },
  favoritos: { clave: 'favoritos', etiqueta: 'Tus favoritos', icono: Heart, detalle: 'Guardados para cotizar', prueba: (p) => Boolean(p.favorito) },
  video: { clave: 'video', etiqueta: 'Con video', icono: Video, detalle: 'Míralos antes de cotizar', prueba: (p) => p.video_segundos > 0 },
  pedido_bajo: { clave: 'pedido_bajo', etiqueta: 'Pedido mínimo bajo', icono: Package, detalle: `Hasta ${PEDIDO_BAJO} unidades`, prueba: (p) => p.pedido_minimo <= PEDIDO_BAJO },
  economicos: { clave: 'economicos', etiqueta: `Hasta US$ ${PRECIO_BAJO}`, icono: Tag, detalle: 'Por unidad, sin impuesto', prueba: (p) => Number(p.precio) <= PRECIO_BAJO },
}

/** Tarjetas elegidas, en el orden indicado. */
export const tarjetasProducto = (...claves) => claves.map((c) => TARJETAS[c])

export const FILTRO_CATEGORIA = { clave: 'categoria', etiqueta: 'Categoría', todos: 'Todas las categorías', valor: (p) => p.categoria }
export const FILTRO_FABRICANTE = { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (p) => p.fabricante?.razon_social }

export const TEXTO_PRODUCTO = (p) => [p.nombre, p.categoria, p.fabricante?.razon_social]
