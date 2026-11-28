import { useEffect, useState } from 'react'
import { load, type Store } from './core'

export interface Route {
  path: string
  params: URLSearchParams
}

export function navigate(to: string) {
  if (location.hash.slice(1) === to) return
  location.hash = to
  window.scrollTo({ top: 0 })
}

function parseHash(): Route {
  const raw = location.hash.slice(1) || '/'
  const [path, qs = ''] = raw.split('?')
  return { path: path || '/', params: new URLSearchParams(qs) }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(parseHash)
  useEffect(() => {
    const on = () => setRoute(parseHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function useStore(): Store {
  const [store, setStore] = useState<Store>(load)
  useEffect(() => {
    const on = () => setStore({ ...load() })
    window.addEventListener('szzk:store', on)
    return () => window.removeEventListener('szzk:store', on)
  }, [])
  return store
}

export function go(to: string) {
  navigate(to)
}
