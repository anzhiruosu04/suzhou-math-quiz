import { useMemo, useState } from 'react'
import { QUESTIONS, TOPICS, YEARS, typeLabel, type QType } from '../lib/core'
import { navigate, useStore, type Route } from '../lib/router'

const TYPES: { key: QType | 'all'; label: string }[] = [
  { key: 'all', label: '全部题型' },
  { key: 'choice', label: '选择' },
  { key: 'blank', label: '填空' },
  { key: 'solution', label: '解答' },
]

export default function Browse({ route }: { route: Route }) {
  const store = useStore()
  const [kw, setKw] = useState(route.params.get('q') ?? '')
  const [year, setYear] = useState<number | 'all'>('all')
  const [type, setType] = useState<QType | 'all'>('all')
  const [topic, setTopic] = useState<string>(route.params.get('topic') ?? 'all')
  const [limit, setLimit] = useState(40)

  const list = useMemo(() => {
    const k = kw.trim().toLowerCase()
    return QUESTIONS.filter((q) => {
      if (year !== 'all' && q.year !== year) return false
      if (type !== 'all' && q.type !== type) return false
      if (topic !== 'all' && q.topic !== topic) return false
      if (!k) return true
      const hay = `${q.id} ${q.stem} ${q.topicName} ${(q.options ?? []).map((o) => o.text).join(' ')}`.toLowerCase()
      return hay.includes(k)
    }).sort((a, b) => b.year - a.year || a.no - b.no)
  }, [kw, year, type, topic])

  const shown = list.slice(0, limit)

  return (
    <div className="stack">
      <div className="spread">
        <h1 style={{ fontFamily: 'var(--serif)', fontSize: 26 }}>题库</h1>
        <span className="small muted">
          {list.length} / {QUESTIONS.length} 题
        </span>
      </div>

      <div className="card pad stack" style={{ gap: 10 }}>
        <input
          className="input"
          placeholder="搜索题干关键词、考点、年份…"
          value={kw}
          onChange={(e) => {
            setKw(e.target.value)
            setLimit(40)
          }}
        />
        <div className="row" style={{ gap: 6 }}>
          <button className={`chip ${year === 'all' ? 'accent' : ''}`} onClick={() => setYear('all')}>
            全部年份
          </button>
          {YEARS.map((y) => (
            <button key={y} className={`chip ${year === y ? 'accent' : ''}`} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 6 }}>
          {TYPES.map((t) => (
            <button key={t.key} className={`chip ${type === t.key ? 'accent' : ''}`} onClick={() => setType(t.key)}>
              {t.label}
            </button>
          ))}
          <select
            className="chip"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            style={{ border: '1px solid var(--line)' }}
          >
            <option value="all">全部考点</option>
            {TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="list">
        {shown.map((q) => {
          const st = store.q[q.id]
          return (
            <button
              key={q.id}
              className="qrow"
              onClick={() => navigate(`/practice?ids=${q.id}&title=${encodeURIComponent(`${q.year} · 第${q.no}题`)}`)}
            >
              <span className="idx" style={{ minWidth: 62 }}>
                {q.year}·{q.no}
              </span>
              <span className="stem">{q.stem}</span>
              <span className="row" style={{ gap: 4, flex: 'none' }}>
                {st?.star && <span className="chip warn">★</span>}
                {st?.last === 'wrong' && <span className="chip bad">错</span>}
                {st?.last === 'right' && <span className="chip ok">对</span>}
                <span className="chip">{typeLabel[q.type]}</span>
              </span>
            </button>
          )
        })}
        {!shown.length && <div className="card pad empty">没有匹配的题目，换个关键词试试。</div>}
      </div>

      {shown.length < list.length && (
        <button className="btn block" onClick={() => setLimit(limit + 60)}>
          显示更多（还有 {list.length - shown.length} 题）
        </button>
      )}
    </div>
  )
}
