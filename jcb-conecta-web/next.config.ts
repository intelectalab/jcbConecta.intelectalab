import type { NextConfig } from 'next'

// E100: qué puede cargar la página. Next.js escribe sus datos en scripts dentro de la página, por eso los admite.
const api = new URL(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api').origin
const desarrollo = process.env.NODE_ENV !== 'production'
const politica = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${desarrollo ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob: ${api}`, `media-src 'self' blob: ${api}`,
  "font-src 'self' data:", `connect-src 'self' ${api}${desarrollo ? ' ws:' : ''}`, "frame-src 'self' blob:", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ')

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  headers: async () => [{
    source: '/:ruta*',
    headers: [
      { key: 'Content-Security-Policy', value: politica },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      // Los enlaces de pago y de contraseña llevan un código en la dirección: no se comparte con otros sitios.
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ],
  }],
}

export default config
