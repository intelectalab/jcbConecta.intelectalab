/** Dibujo de la prenda según su categoría: reemplaza al recuadro gris cuando un producto no tiene foto. */
const FORMAS = {
  polo: ['M62 34 82 26q18 16 36 0l20 8 32 28-18 24-14-9v79H62V77l-14 9-18-24Z', 'M82 26q18 24 36 0M100 40v26'],
  polera: ['M64 40q8-22 36-22t36 22l30 26-10 82-20-3v13H64v-13l-20 3-10-82Z', 'M74 38q26 30 52 0M78 118h44l8 24H70ZM92 52v20M108 52v20'],
  camisa: ['M66 34 84 24l16 12 16-12 18 10 32 32-18 22-14-10v80H66V78L52 88 34 66Z', 'M100 36v120M84 24l16 24 16-24M112 72h16v16h-16Z'],
  jean: ['M66 22h68l10 136h-34L100 66 90 158H56Z', 'M66 36h68M100 36v30M72 36q2 18 18 18M128 36q-2 18-18 18'],
  short: ['M62 46h76l14 82h-44l-8-34-8 34H48Z', 'M62 60h76M100 60v34'],
  vestido: ['M76 24h10q14 16 28 0h10l4 46 26 88H46l26-88Z', 'M72 72h56M100 76v78M84 78l-14 74M116 78l14 74'],
  casaca: ['M66 34 86 24h28l20 10 30 26-4 88-24-2v12H64v-12l-24 2-4-88Z', 'M100 26v132M86 24q14 18 28 0M72 108h18M110 108h18M64 146h72'],
}
const CLAVES = [['polera|hood|buzo', 'polera'], ['jean|pantal|legg|jogg', 'jean'], ['short|berm', 'short'], ['vestid|fald|blus', 'vestido'], ['casac|chaq|chomp|abrig', 'casaca'], ['camis', 'camisa']]
const TELAS = [['#27405a', '#e9eff5'], ['#9c4722', '#f8ebe3'], ['#1f6f78', '#e3f1f2'], ['#6b4a72', '#f1eaf3'], ['#8a6a35', '#f6efe2'], ['#4d6b3c', '#ebf2e6']]

export const tipoPrenda = (texto = '') => {
  const t = texto.toLowerCase()
  return CLAVES.find(([r]) => new RegExp(r).test(t))?.[1] ?? 'polo'
}

export default function Prenda({ categoria = '', nombre = '', color, className = '' }) {
  const tipo = tipoPrenda(`${categoria} ${nombre}`)
  const n = [...`${nombre}${categoria}`].reduce((a, c) => a + c.charCodeAt(0), 0)
  const [tela, fondo] = TELAS[n % TELAS.length]
  const [cuerpo, costuras] = FORMAS[tipo]
  return (
    <svg viewBox="0 0 200 180" preserveAspectRatio="xMidYMid meet" className={className} role="img" aria-label={nombre || categoria || 'Prenda'}>
      {/* El fondo sobra a los lados para cubrir recuadros anchos. */}
      <rect x="-400" y="-200" width="1000" height="600" fill={fondo} />
      <path d="M-400 160Q-150 128 100 146T600 130V400H-400Z" fill={tela} opacity=".1" />
      <path d={cuerpo} fill={color ?? tela} stroke={tela} strokeWidth="2" strokeLinejoin="round" />
      <path d={costuras} fill="none" stroke={color === '#ffffff' ? tela : '#fff'} strokeOpacity=".7" strokeWidth="1.8" strokeDasharray="5 3.5" strokeLinecap="round" />
    </svg>
  )
}
