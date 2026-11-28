import raw from '../data/questions.json'

export type QType = 'choice' | 'blank' | 'solution'
export type AnswerKind = 'letter' | 'value' | 'manual' | 'pending'

export interface Answer {
  kind: AnswerKind
  raw: string
  value: string
}

/** 选择题的标准选项字母（统一大写，兼容 raw 带说明的脏数据） */
export const letterOf = (q: { answer: Answer }) => (q.answer.value || q.answer.raw).trim().toUpperCase()

export interface QuestionImage {
  src: string
  page: number
  year: number
}

export interface Crop {
  page: number
  x0: number
  x1: number
  y0: number
  y1: number
}

export interface Question {
  id: string
  year: number
  no: number
  type: QType
  score: number
  topic: string
  topicName: string
  stem: string
  options: { key: string; text: string }[] | null
  answer: Answer
  answerNote: string
  image: QuestionImage | null
  crop: Crop | null
  /** 主裁剪图之外的补充图（例如图形印在上一页页脚） */
  extras?: { src: string; note?: string }[]
  figure: boolean
  pdfPage: number | null
  curated: boolean
  stemQuality: string
}

export interface Topic {
  id: string
  name: string
  count: number
  blurb: string
}

interface Dataset {
  meta: { total: number; years: number[]; builtAt: string }
  topics: Topic[]
  questions: Question[]
}

export const DATA = raw as unknown as Dataset
export const QUESTIONS: Question[] = DATA.questions
export const TOPICS: Topic[] = DATA.topics
export const YEARS: number[] = DATA.meta.years

const byId = new Map(QUESTIONS.map((q) => [q.id, q]))
export const getQuestion = (id: string) => byId.get(id)

export const yearQuestions = (year: number) =>
  QUESTIONS.filter((q) => q.year === year).sort((a, b) => a.no - b.no)

export const typeLabel: Record<QType, string> = {
  choice: '选择题',
  blank: '填空题',
  solution: '解答题',
}

/** 满分（按分值累加，整卷模拟用） */
export const yearTotal = (year: number) =>
  yearQuestions(year).reduce((s, q) => s + q.score, 0)

/* ------------------------------------------------------------------ */
/*  local storage                                                      */
/* ------------------------------------------------------------------ */

export type Result = 'right' | 'wrong' | 'partial'

export interface QState {
  seen: number
  right: number
  wrong: number
  last?: Result
  at: number
  star?: boolean
  note?: string
}

export interface ExamRecord {
  id: string
  year: number
  at: number
  score: number
  total: number
  right: number
  wrong: number
  blank: number
  usedMs: number
}

export interface Store {
  v: 1
  theme: 'auto' | 'light' | 'dark'
  q: Record<string, QState>
  exams: ExamRecord[]
  days: Record<string, number>
}

const KEY = 'szzk-quiz-v1'

const emptyStore = (): Store => ({ v: 1, theme: 'auto', q: {}, exams: [], days: {} })

let cache: Store | null = null

export function load(): Store {
  if (cache) return cache
  try {
    const s = localStorage.getItem(KEY)
    if (s) {
      const parsed = JSON.parse(s) as Partial<Store>
      cache = { ...emptyStore(), ...parsed, q: parsed.q ?? {}, exams: parsed.exams ?? [], days: parsed.days ?? {} }
      return cache
    }
  } catch {
    /* ignore corrupted state */
  }
  cache = emptyStore()
  return cache
}

function persist(next: Store) {
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* quota */
  }
  window.dispatchEvent(new Event('szzk:store'))
}

export function update(fn: (s: Store) => Store | void) {
  const cur = load()
  const draft: Store = JSON.parse(JSON.stringify(cur))
  const res = fn(draft)
  persist(res ?? draft)
}

const today = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function record(qid: string, result: Result) {
  update((s) => {
    const st = s.q[qid] ?? { seen: 0, right: 0, wrong: 0, at: 0 }
    st.seen += 1
    st.at = Date.now()
    st.last = result
    if (result === 'right') st.right += 1
    else if (result === 'wrong') st.wrong += 1
    s.q[qid] = st
    s.days[today()] = (s.days[today()] ?? 0) + 1
  })
}

/** 「我其实写对了」：把最近一次判定改判为对，同时修正计数，避免重复记一次作答 */
export function amend(qid: string) {
  update((s) => {
    const st = s.q[qid]
    if (!st || st.last === 'right') return
    if (st.last === 'wrong') st.wrong = Math.max(0, st.wrong - 1)
    st.right += 1
    st.last = 'right'
  })
}

export function toggleStar(qid: string) {  update((s) => {
    const st = s.q[qid] ?? { seen: 0, right: 0, wrong: 0, at: 0 }
    st.star = !st.star
    s.q[qid] = st
  })
}

export function setNote(qid: string, note: string) {
  update((s) => {
    const st = s.q[qid] ?? { seen: 0, right: 0, wrong: 0, at: 0 }
    st.note = note
    s.q[qid] = st
  })
}

export function saveExam(rec: ExamRecord) {
  update((s) => {
    s.exams.unshift(rec)
    s.exams = s.exams.slice(0, 50)
  })
}

/** 交卷后自评解答题会改动分数，用它把最新成绩写回同一条记录 */
export function updateExam(id: string, patch: Partial<ExamRecord>) {
  update((s) => {
    const rec = s.exams.find((e) => e.id === id)
    if (rec) Object.assign(rec, patch)
  })
}

export function setTheme(theme: Store['theme']) {
  update((s) => {
    s.theme = theme
  })
}

export function resetAll() {
  persist(emptyStore())
}

export function exportJSON(): string {
  return JSON.stringify({ ...load(), exportedAt: new Date().toISOString() }, null, 2)
}

export function importJSON(text: string): { ok: boolean; msg: string } {
  try {
    const parsed = JSON.parse(text) as Partial<Store>
    if (!parsed || typeof parsed !== 'object' || typeof parsed.q !== 'object')
      return { ok: false, msg: '文件格式不对：缺少题目进度数据' }
    persist({ ...emptyStore(), ...parsed, q: parsed.q ?? {}, exams: parsed.exams ?? [], days: parsed.days ?? {} })
    return { ok: true, msg: `已导入 ${Object.keys(parsed.q ?? {}).length} 道题的记录` }
  } catch (e) {
    return { ok: false, msg: '解析失败：' + (e as Error).message }
  }
}

/* ------------------------------------------------------------------ */
/*  statistics                                                         */
/* ------------------------------------------------------------------ */

export interface TopicStat {
  topic: Topic
  total: number
  seen: number
  right: number
  wrong: number
  stars: number
}

export function topicStats(store: Store): TopicStat[] {
  return TOPICS.map((t) => {
    const qs = QUESTIONS.filter((q) => q.topic === t.id)
    let seen = 0
    let right = 0
    let wrong = 0
    let stars = 0
    for (const q of qs) {
      const st = store.q[q.id]
      if (!st) continue
      if (st.seen > 0) seen += 1
      right += st.right
      wrong += st.wrong
      if (st.star) stars += 1
    }
    return { topic: t, total: qs.length, seen, right, wrong, stars }
  })
}

export function overall(store: Store) {
  const ids = Object.keys(store.q)
  let right = 0
  let wrong = 0
  let partial = 0
  let stars = 0
  for (const id of ids) {
    const st = store.q[id]
    right += st.right
    wrong += st.wrong
    if (st.last === 'partial') partial += 1
    if (st.star) stars += 1
  }
  const done = ids.filter((id) => store.q[id].seen > 0).length
  const attempts = right + wrong
  return {
    done,
    total: QUESTIONS.length,
    right,
    wrong,
    partial,
    stars,
    attempts,
    accuracy: attempts ? right / attempts : 0,
  }
}

export function wrongIds(store: Store): string[] {
  return QUESTIONS.filter((q) => {
    const st = store.q[q.id]
    return st && (st.last === 'wrong' || (st.wrong > 0 && st.last !== 'right'))
  }).map((q) => q.id)
}

export function streak(store: Store): number {
  let n = 0
  const d = new Date()
  for (;;) {
    const p = (x: number) => String(x).padStart(2, '0')
    const key = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
    if (store.days[key]) {
      n += 1
      d.setDate(d.getDate() - 1)
    } else if (n === 0 && key === today()) {
      d.setDate(d.getDate() - 1) // 今天还没练，不算断
    } else break
  }
  return n
}

/* ------------------------------------------------------------------ */
/*  answer checking                                                    */
/* ------------------------------------------------------------------ */

const SUP: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
}

/** 归一化：全角→半角、去空格、统一运算符、上标→^n */
export function norm(input: string): string {
  // 必须在 NFKC 之前：NFKC 会把 ⁵ 直接拆成普通数字，丢掉"上标"这一信息
  let s = input.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => '^' + [...m].map((c) => SUP[c]).join(''))
  s = s.replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, (m) => [...m].map((c) => SUP[c]).join(''))
  s = s.normalize('NFKC')
  s = s
    .replace(/[×✕✖]/g, '*')
    .replace(/[÷∕]/g, '/')
    .replace(/[－—–−‒]/g, '-')
    .replace(/[，、]/g, ',')
    .replace(/[：]/g, ':')
    .replace(/[．。]/g, '.')
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/[［【]/g, '[')
    .replace(/[］】]/g, ']')
    .replace(/[＜]/g, '<')
    .replace(/[＞]/g, '>')
    .replace(/[＝]/g, '=')
    .replace(/[＋]/g, '+')
    .replace(/^['"`]+|['"`]+$/g, '')
    .replace(/\s+/g, '')
    .toLowerCase()
  // 不等号统一（>= 与 ≥、<= 与 ≤）
  s = s
    .replace(/>=/g, '≥')
    .replace(/⩾/g, '≥')
    .replace(/≧/g, '≥')
    .replace(/<=/g, '≤')
    .replace(/⩽/g, '≤')
    .replace(/≦/g, '≤')
  s = s.replace(/^(故答案为|答案是|答案[:：]?)/, '')
  s = s.replace(/[;；]$/, '')
  return s
}

/** 简易数学表达式求值：支持 + - * / ^ √ π 括号、隐式乘法、分数 */
function evaluate(expr: string): number | null {
  const src = expr.replace(/\^/g, '^')
  let i = 0
  const num = () => {
    const start = i
    while (i < src.length && /[0-9.]/.test(src[i])) i++
    if (start === i) return NaN
    return parseFloat(src.slice(start, i))
  }
  const peek = () => src[i]
  function parseExpr(): number {
    let v = parseTerm()
    for (;;) {
      const c = peek()
      if (c === '+') { i++; v += parseTerm() }
      else if (c === '-') { i++; v -= parseTerm() }
      else return v
    }
  }
  function parseTerm(): number {
    let v = parseUnary()
    for (;;) {
      const c = peek()
      if (c === '*') { i++; v *= parseUnary() }
      else if (c === '/') { i++; v /= parseUnary() }
      else return v
    }
  }
  function parseUnary(): number {
    if (peek() === '+') { i++; return parseUnary() }
    if (peek() === '-') { i++; return -parseUnary() }
    return parsePow()
  }
  function parsePow(): number {
    const base = parseAtom()
    if (peek() === '^') {
      i++
      const exp = parseUnary()
      return Math.pow(base, exp)
    }
    return base
  }
  function parseAtom(): number {
    let v: number
    const c = peek()
    if (c === '(') { i++; v = parseExpr(); if (peek() === ')') i++; return v * implicit() }
    if (c === '√') {
      i++
      v = Math.sqrt(parseAtom())
      return v * implicit()
    }
    if (c === 'π') { i++; return Math.PI * implicit() }
    v = num()
    if (Number.isNaN(v)) throw new Error('bad')
    return v * implicit()
  }
  /** 隐式乘法：2√3 / 8π / 3(2) */
  function implicit(): number {
    const c = peek()
    if (c === '√' || c === 'π' || c === '(') return parseAtom()
    return 1
  }
  try {
    const v = parseExpr()
    if (i !== src.length) return null
    if (!Number.isFinite(v)) return null
    return v
  } catch {
    return null
  }
}

const DROP_UNIT = /(°|°c|cm|厘米|度|元|个|名|人|米|m)$/

function variants(a: string): string[] {
  const out = [a]
  const stripped = a.replace(DROP_UNIT, '')
  if (stripped !== a && stripped) out.push(stripped)
  // 多解：用 / 或 或 , 分隔的情形（避免破坏分数与坐标，仅在两侧都能独立求值时才用）
  return out
}

/** 判断填空题答案是否正确 */
export function checkBlank(input: string, answer: string | Answer): boolean {
  const target = typeof answer === 'string' ? answer : answer.value || answer.raw
  const user = norm(input)
  if (!user) return false
  for (const cand of variants(norm(target))) {
    if (user === cand) return true
    for (const v of variants(user)) {
      if (v === cand) return true
      // 等式型：比较等号右侧
      if (v.includes('=') && cand.includes('=')) {
        const l = v.slice(v.indexOf('=') + 1)
        const r = cand.slice(cand.indexOf('=') + 1)
        if (l === r) return true
      }
    }
    const va = evaluate(user)
    const vb = evaluate(cand)
    if (va !== null && vb !== null) {
      if (Math.abs(va - vb) <= 1e-6 * Math.max(1, Math.abs(va), Math.abs(vb))) return true
    }
  }
  return false
}

/* ------------------------------------------------------------------ */
/*  session building                                                   */
/* ------------------------------------------------------------------ */

export interface Session {
  title: string
  sub: string
  ids: string[]
}

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function buildTopicSession(topicId: string): Session {
  const t = TOPICS.find((x) => x.id === topicId)
  const ids = QUESTIONS.filter((q) => q.topic === topicId)
    .sort((a, b) => a.year - b.year || a.no - b.no)
    .map((q) => q.id)
  return { title: t ? `${t.id} ${t.name}` : topicId, sub: '考点专项 · 按年份顺序', ids }
}

export function buildYearSession(year: number): Session {
  return { title: `${year} 苏州中考数学`, sub: '按题号顺序', ids: yearQuestions(year).map((q) => q.id) }
}

export function buildRandomSession(count = 10, type?: QType): Session {
  const pool = QUESTIONS.filter((q) => (type ? q.type === type : true))
  return {
    title: `随机 ${count} 题`,
    sub: type ? `范围：全部${typeLabel[type]}` : '范围：全部真题',
    ids: shuffle(pool).slice(0, count).map((q) => q.id),
  }
}

export function buildWrongSession(store: Store): Session {
  return { title: '错题重练', sub: '做错过的题，做对后移出', ids: shuffle(wrongIds(store)) }
}

export function buildUnseenSession(store: Store, count = 15): Session {
  const pool = QUESTIONS.filter((q) => !store.q[q.id]?.seen)
  return { title: '未做过的题', sub: `还剩 ${pool.length} 题`, ids: shuffle(pool).slice(0, count).map((q) => q.id) }
}

export function buildStarSession(store: Store): Session {
  return { title: '收藏', sub: '标记过星号的题', ids: QUESTIONS.filter((q) => store.q[q.id]?.star).map((q) => q.id) }
}

/* ------------------------------------------------------------------ */
/*  assets                                                             */
/* ------------------------------------------------------------------ */

/** 单题裁剪图（若尚未裁剪，返回 null） */
export function cropSrc(q: Question): string | null {
  return q.crop ? `crops/${q.id}.webp` : null
}

/** 整页扫描图 */
export function pageSrc(q: Question): string | null {
  if (!q.image) return null
  return `pages/${q.image.year}-p${String(q.image.page).padStart(2, '0')}.webp`
}

export function pdfHref(q: Question): string | null {
  if (!q.pdfPage) return null
  return `pdf/${q.year}苏州中考数学.pdf#page=${q.pdfPage}`
}
