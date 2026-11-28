// 判分逻辑冒烟测试：用 Vite SSR 加载 src/lib/core.ts
import { createServer } from 'vite'

const root = process.argv[2]
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'warn' })
const core = await server.ssrLoadModule('/src/lib/core.ts')

const { checkBlank, QUESTIONS } = core
const byId = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]))

// 第 4 项 'xfail' = 已知差异：字符串层面判不出来，界面用「我其实写对了」改判
const blankCases = [
  ['2023-09', 'x≥-1', true],
  ['2023-09', 'x>=-1', true],
  ['2023-09', 'x≥—1', true],
  ['2023-10', 'a(a+b)', true],
  ['2023-10', 'a²+ab', true, 'xfail'],
  ['2023-10', 'a（a+b）', true],
  ['2023-12', '2.8×10⁷', true],
  ['2023-12', '2.8*10^7', true],
  ['2023-12', '28000000', true],
  ['2023-15', '√3/24', true],
  ['2023-15', '√3÷24', true],
  ['2023-16', '√7+1', true],
  ['2024-09', 'x⁵', true],
  ['2024-09', 'x^5', true],
  ['2024-13', 'y=√3x-√3', true],
  ['2024-13', 'y=√3x−√3', true],
  ['2024-14', '8π', true],
  ['2024-16', '10/3', true],
  ['2024-16', '3.33', false],
  ['2025-09', '(x+3)(x-3)', true],
  ['2025-09', '(x+3)(x−3)', true],
  ['2025-12', '(1,1)', true],
  ['2025-15', '√5/5', true],
  ['2022-15', '29/3', true],
  ['2022-16', '3/5', true],
  ['2022-16', '0.6', true],
  ['2026-09', 'x≥3', true],
  ['2026-16', '4√3-6', true],
]

let fail = 0
let xfail = 0
for (const [id, input, want, flag] of blankCases) {
  const q = byId[id]
  if (!q) {
    console.log('MISSING', id)
    fail++
    continue
  }
  const got = checkBlank(input, q.answer)
  const ok = got === want
  if (flag === 'xfail') {
    xfail += ok ? 0 : 1
    console.log(ok ? 'xpass' : 'xfail', id, JSON.stringify(input), '=>', got, 'want', want, '| 已知差异，界面可改判')
    continue
  }
  if (!ok) fail++
  console.log(ok ? 'ok  ' : 'FAIL', id, JSON.stringify(input), '=>', got, 'want', want, '| answer', q.answer.value)
}

// 选择题：选项字母必须自洽
const letters = QUESTIONS.filter((q) => q.type === 'choice')
for (const q of letters) {
  const keys = (q.options ?? []).map((o) => o.key)
  if (!keys.includes(q.answer.value)) {
    console.log('FAIL choice answer not in options', q.id, q.answer.value, keys.join(''))
    fail++
  }
  if (keys.join('') !== 'ABCD') {
    console.log('FAIL options keys', q.id, keys.join(''))
    fail++
  }
}

console.log(
  fail
    ? `FAILURES: ${fail}`
    : `ALL JUDGE CASES PASS (${blankCases.length} blanks, ${letters.length} choices${xfail ? `, ${xfail} known xfail` : ''})`,
)
await server.close()
