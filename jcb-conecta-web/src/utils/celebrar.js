import toast from 'react-hot-toast'

const HILOS = ['#b88f51', '#1f6f78', '#9c4722', '#1b2430', '#e3c795']

/** Retazos de hilo al cerrar algo importante: una orden creada, un producto publicado, una entrega. */
export function celebrar() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  for (let i = 0; i < 54; i++) {
    const s = document.createElement('span')
    const angulo = Math.random() * Math.PI * 2
    const fuerza = 140 + Math.random() * 340
    s.className = 'retazo'
    s.style.cssText = `left:50%;top:38%;width:${3 + Math.random() * 3}px;height:${12 + Math.random() * 20}px;background:${HILOS[i % HILOS.length]};`
      + `--x:${Math.cos(angulo) * fuerza}px;--y:${Math.sin(angulo) * fuerza * 0.7 + 260}px;--g:${Math.random() * 900 - 450}deg;--t:${1.1 + Math.random() * 0.9}s`
    s.addEventListener('animationend', () => s.remove())
    document.body.append(s)
  }
}

/** Aviso de algo que hizo otra persona, con el enlace para atenderlo. */
export const avisarNovedad = (texto, enlace) => toast(texto, { novedad: true, enlace, duration: 8000 })
