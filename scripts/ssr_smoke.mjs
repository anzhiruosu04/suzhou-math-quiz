// 用 Vite 的 SSR 管线把每个页面渲染成字符串，抓运行时崩溃（无浏览器可用）
import { createServer } from 'vite'
import { renderToString } from 'react-dom/server'
import React from 'react'

const store = new Map()
const localStorageShim = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
}

const listeners = new Map()
const windowShim = {
  localStorage: localStorageShim,
  location: { hash: '#/', pathname: '/', search: '' },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  addEventListener: (t, fn) => listeners.set(t, [...(listeners.get(t) ?? []), fn]),
  removeEventListener: () => {},
  dispatchEvent: () => true,
  scrollTo: () => {},
  navigator: { userAgent: 'node' },
}
globalThis.window = windowShim
globalThis.localStorage = localStorageShim
globalThis.document = {
  documentElement: { dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} } },
  addEventListener() {},
  removeEventListener() {},
  body: { appendChild() {}, style: {} },
  createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
}
globalThis.location = windowShim.location
// Node 21+ 的 navigator 是只读 getter，只能 defineProperty 覆盖
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true })
globalThis.matchMedia = windowShim.matchMedia

const root = process.argv[2]
const server = await createServer({
  root,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'warn',
})

const routes = [
  '#/',
  '#/browse',
  '#/stats',
  '#/settings',
  '#/scan',
  '#/exam',
  '#/practice?mode=topic&topic=T01',
  '#/practice?mode=year&year=2024',
  '#/practice?mode=wrong',
  '#/practice?mode=unseen',
  '#/practice?mode=random',
  '#/practice?mode=star',
  '#/practice?mode=single&id=2024-06',
]

const mod = await server.ssrLoadModule('/src/App.tsx')
const App = mod.default

let fails = 0
for (const r of routes) {
  windowShim.location.hash = r
  try {
    const html = renderToString(React.createElement(App))
    console.log('ok  ', r, html.length)
  } catch (e) {
    fails++
    console.log('FAIL', r, e?.message?.slice(0, 200))
  }
}
await server.close()
console.log(fails ? `FAILURES: ${fails}` : 'ALL ROUTES RENDER')
