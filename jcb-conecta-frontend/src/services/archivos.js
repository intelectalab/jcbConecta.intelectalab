import api from '../api/axios'

/**
 * Abre un archivo privado de la API en otra pestaña (la API verifica el permiso con el token).
 * Si el navegador bloquea la pestaña nueva, lo descarga sin salir de la aplicación.
 */
export async function abrirArchivo(ruta, nombre = 'documento') {
  const ventana = window.open('', '_blank')
  try {
    const r = await api.get(ruta, { responseType: 'blob' })
    const url = URL.createObjectURL(r.data)
    if (ventana) {
      // E49: la pestaña lleva el nombre del archivo (no el código del blob) y el visor ocupa toda la ventana.
      ventana.document.title = nombre
      ventana.document.body.style.margin = '0'
      const marco = ventana.document.createElement('iframe')
      marco.src = url
      marco.title = nombre
      marco.style.cssText = 'border:0;width:100vw;height:100vh;display:block'
      ventana.document.body.replaceChildren(marco)
    } else {
      const a = document.createElement('a')
      a.href = url
      a.download = nombre
      a.click()
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (e) {
    ventana?.close()
    // El error llega como blob: se convierte a JSON para mostrar el mensaje de la API.
    if (e.response?.data instanceof Blob) {
      try { e.response.data = JSON.parse(await e.response.data.text()) } catch { /* se deja el error original */ }
    }
    throw e
  }
}

export const abrirDocumento = (id, nombre) => abrirArchivo(`/archivos/documentos/${id}`, nombre)

/** Descarga un archivo privado de la API con su nombre (E45: PDF de la cotización). Con datos, los envía por POST. */
export async function descargarArchivo(ruta, nombre, datos = null) {
  try {
    const r = await (datos ? api.post(ruta, datos, { responseType: 'blob' }) : api.get(ruta, { responseType: 'blob' }))
    const url = URL.createObjectURL(r.data)
    const a = document.createElement('a')
    a.href = url
    a.download = nombre
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (e) {
    if (e.response?.data instanceof Blob) {
      try { e.response.data = JSON.parse(await e.response.data.text()) } catch { /* se deja el error original */ }
    }
    throw e
  }
}
