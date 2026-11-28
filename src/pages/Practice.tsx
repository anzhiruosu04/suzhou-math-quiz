import { useMemo, useState } from 'react'
import {
  amend,
  buildRandomSession,
  buildStarSession,
  buildTopicSession,
  buildUnseenSession,
  buildWrongSession,
  buildYearSession,
  getQuestion,
  record,
  type QType,
  type Session,
} from '../lib/core'
import { navigate, useStore, type Route } from '../lib/router'
import { PracticeCard } from '../components/ui'

function buildFromRoute(route: Route): Session {
  const p = route.params
  const topic = p.get('topic')
  if (topic) return buildTopicSession(topic)
  const year = p.get('year')
  if (year) return buildYearSession(Number(year))
  const ids = p.get('ids')
  if (ids)
    return {
      title: p.get('title') ?? '自定义练习',
      sub: p.get('sub') ?? '',
      ids: ids.split(',').filter(Boolean),
    }
  const n = Number(p.get('n') ?? 10)
  const type = (p.get('type') as QType | null) ?? undefined
  return buildRandomSession(n, type)
}

export default function Practice({ route }: { route: Route }) {
  const store = useStore()
  const [session, setSession] = useState<Session>(() => {
    const p = route.params
    const mode = p.get('mode')
    if (mode === 'wrong') return buildWrongSession(store)
    if (mode === 'unseen') return buildUnseenSession(store, Number(p.get('n') ?? 15))
    if (mode === 'star') return buildStarSession(store)
    return buildFromRoute(route)
  })
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<Record<string, 'right' | 'wrong' | 'partial'>>({})
  const [finished, setFinished] = useState(false)

  const ids = session.ids
  const q = ids.length ? getQuestion(ids[Math.min(index, ids.length - 1)]) : undefined

  const counts = useMemo(() => {
    const vals = Object.values(results)
    return {
      right: vals.filter((v) => v === 'right').length,
      wrong: vals.filter((v) => v === 'wrong').length,
      partial: vals.filter((v) => v === 'partial').length,
      done: vals.length,
    }
  }, [results])

  if (!ids.length) {
    return (
      <div className="card pad empty">
        <p>这一组没有题目。</p>
        <button className="btn primary" onClick={() => navigate('/')}>
          回首页
        </button>
      </div>
    )
  }

  if (finished) {
    const pct = counts.right + counts.wrong ? Math.round((counts.right / (counts.right + counts.wrong)) * 100) : 0
    return (
      <div className="card pad stack">
        <h2 style={{ fontFamily: 'var(--serif)', fontSize: 24 }}>
          {counts.right + counts.wrong ? `${pct}% 正确` : '已完成'}
        </h2>
        <div className="row">
          <span className="chip ok">正确 {counts.right}</span>
          <span className="chip bad">错误 {counts.wrong}</span>
          {counts.partial > 0 && <span className="chip warn">自评/待核对 {counts.partial}</span>}
          <span className="chip">共 {counts.done} 题</span>
        </div>
        <div className="divider" />
        <div className="row">
          <button
            className="btn primary"
            onClick={() => {
              setResults({})
              setIndex(0)
              setFinished(false)
              setSession({ ...session, ids: [...session.ids] })
            }}
          >
            再来一遍
          </button>
          {counts.wrong > 0 && (
            <button className="btn soft" onClick={() => navigate('/practice?mode=wrong')}>
              去练错题（{Object.values(results).filter((v) => v === 'wrong').length}）
            </button>
          )}
          <button className="btn ghost" onClick={() => navigate('/')}>
            回首页
          </button>
        </div>
      </div>
    )
  }

  if (!q) return null

  const goNext = () => {
    if (index + 1 >= ids.length) setFinished(true)
    else {
      setIndex(index + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <div style={{ fontWeight: 700, fontFamily: 'var(--serif)', fontSize: 17 }}>{session.title}</div>
          <div className="small muted">{session.sub}</div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn ghost small" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            ← 上一题
          </button>
          <span className="small muted mono">
            {index + 1} / {ids.length}
          </span>
        </div>
      </div>

      <div className="qprog">
        <div className="bar" style={{ flex: 1 }}>
          <i style={{ width: `${((index + 1) / ids.length) * 100}%` }} />
        </div>
        <div className="dots">
          {ids.map((id, i) => {
            const r = results[id]
            return (
              <button
                key={id}
                className={`dot ${i === index ? 'cur' : r === 'right' ? 'right' : r === 'wrong' ? 'wrong' : r ? 'done' : ''}`}
                onClick={() => setIndex(i)}
                title={`第 ${i + 1} 题`}
                aria-label={`第 ${i + 1} 题`}
              />
            )
          })}
        </div>
      </div>

      <PracticeCard
        key={q.id}
        q={q}
        onSkip={() => {
          setResults((r) => ({ ...r, [q.id]: 'partial' }))
          goNext()
        }}
        onNext={goNext}
        onResult={(res) => {
          setResults((r) => ({ ...r, [q.id]: res.result }))
          if (res.override) amend(q.id)
          else if (!results[q.id]) record(q.id, res.result)
        }}
      />
    </div>
  )
}
