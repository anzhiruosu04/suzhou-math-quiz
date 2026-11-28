// 进度/状态机冒烟测试：错题本、收藏、统计、组卷、导入导出、模考记录
import { createServer } from 'vite'

const root = process.argv[2]
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'warn' })

const mem = new Map()
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
}
globalThis.Event = class Event {
  constructor(type) {
    this.type = type
  }
}
const emitted = []
globalThis.window = {
  dispatchEvent: (e) => (emitted.push(e.type), true),
  addEventListener: () => {},
  removeEventListener: () => {},
  location: { hash: '#/' },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
}

const core = await server.ssrLoadModule('/src/lib/core.ts')
const {
  QUESTIONS,
  load,
  record,
  amend,
  toggleStar,
  saveExam,
  updateExam,
  exportJSON,
  importJSON,
  overall,
  wrongIds,
  topicStats,
  streak,
  buildTopicSession,
  buildYearSession,
  buildRandomSession,
  buildWrongSession,
  buildUnseenSession,
  buildStarSession,
  yearTotal,
  resetAll,
} = core

const fail = []
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fail.push(`${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`)
  console.log(ok ? 'ok  ' : 'FAIL', name, '=', JSON.stringify(got))
}

eq('初始进度为空', Object.keys(load().q).length, 0)

record('2024-01', 'right')
record('2024-02', 'wrong')
record('2024-02', 'wrong')
record('2024-03', 'partial')
record('2025-05', 'right')
eq('重复记录累计次数', load().q['2024-02'].seen, 2)
eq('最后一次结果', load().q['2024-02'].last, 'wrong')
eq('partial 不进错题本', wrongIds(load()), ['2024-02'])

const ov = overall(load())
eq('overall.done = 做过的题数', ov.done, 4)
eq('overall.right 次数', ov.right, 2)
eq('overall.wrong 次数', ov.wrong, 2)
eq('overall.attempts', ov.attempts, 4)
eq('overall.accuracy', ov.accuracy, 0.5)
eq('overall.total = 题库总数', ov.total, QUESTIONS.length)

toggleStar('2026-01')
eq('收藏生效', load().q['2026-01'].star, true)
toggleStar('2026-01')
eq('取消收藏', load().q['2026-01'].star, false)
toggleStar('2026-01')

eq('组卷事件已派发', emitted.includes('szzk:store'), true)

// 组卷
eq('考点卷非空', buildTopicSession(core.TOPICS[0].id).ids.length > 0, true)
const yq = buildYearSession(2024)
eq('整年 27 题', yq.ids.length, 27)
eq('整年题号有序', yq.ids.slice(0, 3).join(','), '2024-01,2024-02,2024-03')
eq('整年总分 130', yearTotal(2024), 130)
eq('随机卷 10 题', buildRandomSession(10).ids.length, 10)
eq('随机卷去重', new Set(buildRandomSession(12).ids).size, 12)
eq('错题卷 1 题', buildWrongSession(load()).ids, ['2024-02'])
eq('收藏卷 1 题', buildStarSession(load()).ids, ['2026-01'])
const unseen = buildUnseenSession(load(), 15)
eq('未做卷排除已做', unseen.ids.includes('2024-01') || unseen.ids.includes('2025-05'), false)
eq('未做卷 15 题', unseen.ids.length, 15)
eq('未做卷题号唯一', new Set(unseen.ids).size, 15)

// 统计
const ts = topicStats(load())
eq('考点统计条数', ts.length, core.TOPICS.length)
eq('考点统计覆盖全库', ts.reduce((a, t) => a + t.total, 0), QUESTIONS.length)
eq('考点统计 seen 与 overall 一致', ts.reduce((a, t) => a + t.seen, 0), 4)

// 模考记录
saveExam({ id: 'e1', year: 2023, at: Date.now(), score: 96, total: 130, right: 20, wrong: 6, blank: 1, usedMs: 6600000 })
eq('模考入库', load().exams.length, 1)
updateExam('e1', { score: 104 })
eq('自评后成绩写回', load().exams[0].score, 104)
updateExam('nope', { score: 1 })
eq('改不存在的记录不报错', load().exams.length, 1)

// 导入导出
const dump = exportJSON()
eq('导出含题目状态', Object.keys(JSON.parse(dump).q).length, 5)
importJSON('{"q":{}}')
eq('导入覆盖进度', Object.keys(load().q).length, 0)
const res = importJSON(dump)
eq('导入合法 JSON', res.ok, true)
eq('导入恢复错题', wrongIds(load()), ['2024-02'])
eq('导入恢复模考', load().exams.length, 1)
eq('坏 JSON 被拒', importJSON('not json').ok, false)
eq('缺 q 字段被拒', importJSON('{"exams":[]}').ok, false)

eq('streak 是数字', typeof streak(load()), 'number')

// 「我其实写对了」改判：只改判，不新增作答次数
resetAll()
record('2026-02', 'wrong')
record('2026-02', 'wrong')
amend('2026-02')
eq('改判后判对', load().q['2026-02'].last, 'right')
eq('改判后错次减一', load().q['2026-02'].wrong, 1)
eq('改判后对次加一', load().q['2026-02'].right, 1)
eq('改判不新增作答', load().q['2026-02'].seen, 2)
eq('改判后移出错题本', wrongIds(load()), [])
amend('2026-02')
eq('重复改判幂等', load().q['2026-02'].right, 1)
eq('letterOf 取 value', core.letterOf({ answer: { kind: 'letter', raw: 'B（见解析）', value: 'b' } }), 'B')

resetAll()
eq('resetAll 清空', Object.keys(load().q).length, 0)

await server.close()
console.log(fail.length ? `FAILURES: ${fail.length}\n` + fail.join('\n') : 'ALL STATE CASES PASS')
process.exit(fail.length ? 1 : 0)
