/** Carrete con su hilo: acompaña a las pantallas sin datos. */
export default function Carrete({ className = 'h-24' }) {
  return (
    <svg viewBox="0 0 180 100" className={className} fill="none" aria-hidden>
      <path d="M118 52C150 40 136 80 160 74" stroke="var(--color-acento)" strokeWidth="2.5" strokeDasharray="7 5" strokeLinecap="round" />
      <path d="M156 78l14-26" stroke="var(--color-primario)" strokeWidth="2.5" strokeLinecap="round" /><circle cx="169" cy="54" r="1.6" fill="var(--color-superficie)" />
      <rect x="62" y="30" width="56" height="44" fill="var(--color-acento)" />
      {[36, 43, 50, 57, 64, 71].map((y) => <path key={y} d={`M62 ${y}l56-5`} stroke="var(--color-acento-fuerte)" strokeWidth="1.6" opacity=".6" />)}
      <rect x="54" y="18" width="72" height="12" rx="3" fill="var(--color-primario)" /><rect x="54" y="74" width="72" height="12" rx="3" fill="var(--color-primario)" />
      <path d="M20 88h140" stroke="var(--color-borde)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
