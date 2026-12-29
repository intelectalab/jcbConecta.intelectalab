import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { guardarProducto, obtenerMiProducto } from '../services/catalogo'
import { mensajeError } from '../utils/errores'
import { aFormData } from '../utils/formulario'

const CAMPOS = ['nombre', 'categoria_id', 'precio_unitario', 'pedido_minimo', 'tallas', 'composicion', 'gramaje', 'tejido', 'cuidado', 'capacidad_mensual', 'dias_produccion']

/** Producto del fabricante para editarlo en su ficha. guardar(cambios) envía el resto de los datos tal como están. */
export default function useProductoPropio(id) {
  const [producto, setProducto] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    let vigente = true
    obtenerMiProducto(id).then((p) => vigente && setProducto(p)).catch((e) => vigente && setError(mensajeError(e)))
    return () => { vigente = false }
  }, [id])

  const guardar = async ({ variantes, ...cambios }) => {
    const datos = Object.fromEntries(CAMPOS.map((k) => [k, producto[k] ?? '']))
    const fd = aFormData({ ...datos, ...cambios, precio_incluye_impuesto: Boolean(producto.precio_incluye_impuesto) })
    variantes.forEach((v, i) => Object.entries(v).forEach(([k, x]) => fd.append(`variantes[${i}][${k}]`, x)))
    toast.success((await guardarProducto(id, fd)).message)
  }
  return { producto, error, guardar }
}
