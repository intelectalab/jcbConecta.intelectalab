import { useEffect, useRef } from 'react'
import { useSearchParams } from '@/navegacion'

/** Los avisos y las alertas llevan al registro exacto con ?abrir=<id>: lo entrega una vez y limpia la dirección. */
export default function useAbrir(alAbrir) {
  const [params, setParams] = useSearchParams()
  const abrir = useRef(alAbrir)
  useEffect(() => { abrir.current = alAbrir })
  const id = Number(params.get('abrir')) || null
  useEffect(() => {
    if (!id) return
    abrir.current(id)
    setParams({}, { replace: true })
  }, [id, setParams])
}
