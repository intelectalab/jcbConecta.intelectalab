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
      ventana.location.href = url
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
