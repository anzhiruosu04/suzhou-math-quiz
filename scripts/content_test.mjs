// 内容级自检：把单题页面真正渲染出来，检查图片/PDF 链接指向的资源在 public/ 里存在
import { createServer } from 'vite'
import { renderToString } from 'react-dom/server'
import React from 'react'
import fs from 'node:fs'
import path from 'node:path'

const store = new Map()
const localStorageShim = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
}
const windowShim = {
  localStorage: localStorageShim,
  location: { hash: '#/', pathname: '/', search: '' },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent: () => true,
  scrollTo: () => {},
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
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true })
globalThis.matchMedia = windowShim.matchMedia

const root = process.argv[2] || '.'
const publicDir = path.join(root, 'public')
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'warn' })
const mod = await server.ssrLoadModule('/src/App.tsx')
const data = await server.ssrLoadModule('/src/data/questions.json')
const questions = data.default.questions
const App = mod.default

const cases = ['2022-01', '2022-16', '2023-05', '2024-06', '2025-16', '2026-27']
let fails = 0
const fail = (id, msg) => {
  fails++
  console.log(`FAIL ${id}: ${msg}`)
}

for (const id of cases) {
  const q = questions.find((x) => x.id === id)
  if (!q) {
    fail(id, '题库里没有这道题')
    continue
  }
  windowShim.location.hash = `#/practice?ids=${id}`
  const html = renderToString(React.createElement(App))

  // 1. 题面文字真的渲染出来了
  const head = q.stem.slice(0, 12)
  if (!html.includes(head)) fail(id, `页面里没找到题干开头「${head}」`)

  // 2. 选择题的四个选项都在页面上
  if (q.type === 'choice') {
    for (const o of q.options) {
      if (!html.includes(`>${o.key}<`) && !html.includes(`.${o.key}.`)) fail(id, `缺少选项 ${o.key}`)
    }
  }

  // 3. 图片链接指向的文件要真实存在
  const imgs = [...html.matchAll(/(?:src|href)="((?:crops|pages|pdf)\/[^"#?]+)/g)].map((m) => m[1])
  if (!imgs.length) fail(id, '页面上没有任何图片/PDF 链接')
  for (const rel of new Set(imgs)) {
    if (!fs.existsSync(path.join(publicDir, decodeURIComponent(rel)))) fail(id, `资源不存在：${rel}`)
  }

  // 4. 每题都必须能跳到原卷对应的 PDF 页
  const pdfRe = new RegExp(`pdf/${q.year}\\.pdf#page=${q.pdfPage}`)
  if (!pdfRe.test(html)) fail(id, `缺少 PDF 深链 pdf/${q.year}.pdf#page=${q.pdfPage}`)

  console.log('ok  ', id, 'imgs:', [...new Set(imgs)].join(' '))
}

// 2024-06 的散点图印在第 1 页页脚，必须作为第二张图出现
windowShim.location.hash = '#/practice?ids=2024-06'
const html2406 = renderToString(React.createElement(App))
if (!html2406.includes('crops/2024-06.webp')) fail('2024-06', '缺少题干裁剪图')
if (!html2406.includes('crops/2024-06-2.webp')) fail('2024-06', '缺少页脚散点图 extraCrops')

await server.close()
console.log(fails ? `FAILURES: ${fails}` : `ALL CONTENT CASES PASS (${cases.length} 题的单题页)`)
process.exit(fails ? 1 : 0)
