/** Lee la duración (segundos, redondeada hacia arriba) de un archivo de video en el navegador. */
export function duracionVideo(archivo) {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo)
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.onloadedmetadata = () => { URL.revokeObjectURL(url); resolver(Math.ceil(v.duration)) }
    v.onerror = () => { URL.revokeObjectURL(url); rechazar(new Error('No se pudo leer el video. Usa un archivo MP4 o WebM.')) }
    v.src = url
  })
}
