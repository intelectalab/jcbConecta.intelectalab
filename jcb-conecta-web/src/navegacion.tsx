'use client'

import SiguienteLink from 'next/link'
import { useParams, usePathname, useRouter, useSearchParams as useParametros } from 'next/navigation'
import { useCallback, useEffect, type ComponentProps, type ReactNode } from 'react'

/**
 * Navegación de las pantallas sobre el enrutador de Next.js.
 * Next.js no lleva datos de una pantalla a otra; aquí van en memoria por ruta (por ejemplo, la tarjeta con la que
 * se abre una lista). No quedan en la dirección y se pierden al recargar, que es lo esperado.
 */
type Estado = Record<string, unknown> | undefined
interface Opciones { replace?: boolean; state?: Estado }
const estados = new Map<string, Estado>()

/** Direcciones relativas a la pantalla actual: '..' sube un nivel y '15' abre el detalle 15. */
function resolver(destino: string, actual: string): string {
  if (/^([/?#]|[a-z]+:)/i.test(destino)) return destino
  return destino === '..' ? actual.replace(/\/[^/]+\/?$/, '') || '/' : `${actual.replace(/\/$/, '')}/${destino}`
}

function recordar(destino: string, state: Estado) {
  const ruta = destino.split(/[?#]/)[0]!
  if (state) estados.set(ruta, state)
  else estados.delete(ruta)
}

export function useNavigate() {
  const router = useRouter()
  const actual = usePathname()
  return useCallback((a: string, { replace = false, state }: Opciones = {}) => {
    const destino = resolver(a, actual)
    recordar(destino, state)
    if (replace) router.replace(destino)
    else router.push(destino)
  }, [router, actual])
}

export function useLocation() {
  const pathname = usePathname()
  return { pathname, state: estados.get(pathname) }
}

export function useSearchParams() {
  const params = useParametros()
  const router = useRouter()
  const actual = usePathname()
  const cambiar = useCallback((nuevos: Record<string, string>, { replace = false }: Opciones = {}) => {
    const q = new URLSearchParams(nuevos).toString()
    router[replace ? 'replace' : 'push'](q ? `${actual}?${q}` : actual)
  }, [router, actual])
  return [params, cambiar] as const
}

export function Navigate({ to, replace, state }: { to: string } & Opciones) {
  const navegar = useNavigate()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez por destino
  useEffect(() => { navegar(to, { replace, state }) }, [to])
  return null
}

type PropsEnlace = Omit<ComponentProps<typeof SiguienteLink>, 'href'> & { to: string; state?: Estado }

/** Sin carga anticipada: el menú tiene decenas de módulos y cada uno se descarga al abrirlo. */
export function Link({ to, state, onClick, ...resto }: PropsEnlace) {
  const destino = resolver(to, usePathname())
  return <SiguienteLink href={destino} prefetch={false} {...resto} onClick={(e) => { recordar(destino, state); onClick?.(e) }} />
}

export function NavLink({ to, className, ...resto }: Omit<PropsEnlace, 'className'> & { className: (e: { isActive: boolean }) => string; children?: ReactNode }) {
  const actual = usePathname()
  const isActive = actual === to || actual.startsWith(`${to}/`)
  return <Link to={to} className={className({ isActive })} aria-current={isActive ? 'page' : undefined} {...resto} />
}

export { useParams }
