import type { MetadataRoute } from 'next'

/** Permite instalar la plataforma en el celular o la computadora desde el navegador. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'JCB CONECTA', short_name: 'JCB CONECTA', description: 'De Gamarra a Venezuela, cada orden a la vista.', lang: 'es',
    start_url: '/', display: 'standalone', background_color: '#1b2430', theme_color: '#1b2430',
    icons: [{ src: '/icono-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icono-512.png', sizes: '512x512', type: 'image/png' }],
  }
}
