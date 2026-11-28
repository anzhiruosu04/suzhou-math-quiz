import { useMemo } from 'react'
import { QUESTIONS, TOPICS, overall, streak, topicStats, typeLabel, wrongIds } from '../lib/core'
import { navigate, useStore } from '../lib/router'

const pct = (x: number) => `${Math.round(x * 100)}%`
const dt = (ms: number) => {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function Stats() {
  const store = useStore()
  const ov = useMemo(() => overall(store), [store])
  const ts = useMemo(() => topicStats(store), [store])
  const bad = useMemo(() => wrongIds(store), [store])
  const days = useMemo(() => {
    const out: { key: string; n: number; label: string }[] = []
    const d = new Date()
    for (let i = 34; i >= 0; i -= 1) {
      const x = new Date(d)
      x.setDate(d.getDate() - i)
      const p = (n: number) => String(n).padStart(2, '0')
      const key = `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`
      out.push({ key, n: store.days[key] ?? 0, label: `${x.getMonth() + 1}/${x.getDate()}` })
    }
    return out
  }, [store])
  const maxDay = Math.max(1, ...days.map((d) => d.n))
  const weak = [...ts]
    .filter((t) => t.total > 0)
    .map((t) => ({ ...t, rate: t.seen ? t.right / Math.max(t.right + t.wrong, 1) : 0, unseen: t.total - t.seen }))
    .sort((a, b) => b.unseen - a.unseen || a.rate - b.rate)

  return (
    <div className="stack">
      <div className="spread">
        <h1 style={{ fontFamily: 'var(--serif)', fontSize: 26 }}>统计</h1>
        <span className="chip accent">连续 {streak(store)} 天</span>
      </div>

      <div className="grid4">
        <div className="card pad stat">
          <div className="k">总进度</div>
          <div className="v">
            {ov.done}
            <span className="muted" style={{ fontSize: 15 }}>
              /{ov.total}
            </span>
          </div>
          <div className="bar">
            <i style={{ width: pct(ov.done / ov.total) }} />
          </div>
        </div>
        <div className="card pad stat">
          <div className="k">正确率</div>
          <div className="v">{ov.attempts ? pct(ov.accuracy) : '—'}</div>
          <div className="small muted">
            对 {ov.right} · 错 {ov.wrong}
          </div>
        </div>
        <div className="card pad stat">
          <div className="k">错题本</div>
          <div className="v">{bad.length}</div>
          <button className="btn small" style={{ marginTop: 6 }} onClick={() => navigate('/practice?mode=wrong')}>
            去练错题
          </button>
        </div>
        <div className="card pad stat">
          <div className="k">收藏</div>
          <div className="v">{ov.stars}</div>
          <button className="btn small" style={{ marginTop: 6 }} onClick={() => navigate('/practice?mode=star')}>
            练收藏题
          </button>
        </div>
      </div>

      <div className="card pad stack">
        <div className="spread">
          <h2 style={{ fontSize: 16, margin: 0 }}>近 5 周练习量</h2>
          <span className="small muted">共 {days.reduce((s, d) => s + d.n, 0)} 题次</span>
        </div>
        <div className="heat">
          {days.map((d) => (
            <div
              key={d.key}
              className="cell"
              title={`${d.label} · ${d.n} 题`}
              style={{ opacity: d.n ? 0.25 + 0.75 * (d.n / maxDay) : 0.08 }}
            />
          ))}
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="tiny muted">{days[0].label}</span>
          <span className="tiny muted">{days[days.length - 1].label}</span>
        </div>
      </div>

      <div className="card pad stack">
        <div className="spread">
          <h2 style={{ fontSize: 16, margin: 0 }}>考点掌握</h2>
          <span className="small muted">{TOPICS.length} 个考点</span>
        </div>
        <div className="list">
          {ts.map((t) => {
            const rate = t.right + t.wrong ? t.right / (t.right + t.wrong) : 0
            return (
              <button
                key={t.topic.id}
                className="topic-row"
                onClick={() => navigate(`/practice?mode=topic&topic=${t.topic.id}`)}
              >
                <span className="chip">{t.topic.id}</span>
                <span className="grow">
                  <span style={{ fontSize: 14 }}>{t.topic.name}</span>
                  <span className="bar slim">
                    <i style={{ width: pct(t.seen / Math.max(t.total, 1)) }} />
                  </span>
                </span>
                <span className="small muted" style={{ minWidth: 74, textAlign: 'right' }}>
                  {t.seen}/{t.total}
                  {t.right + t.wrong ? ` · ${pct(rate)}` : ''}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="card pad stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>薄弱考点（按未做题量）</h2>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {weak.slice(0, 6).map((t) => (
            <button
              key={t.topic.id}
              className="chip"
              onClick={() => navigate(`/practice?mode=topic&topic=${t.topic.id}`)}
            >
              {t.topic.id} {t.topic.name} · 未做 {t.unseen}
            </button>
          ))}
        </div>
      </div>

      <div className="card pad stack">
        <div className="spread">
          <h2 style={{ fontSize: 16, margin: 0 }}>模拟考试记录</h2>
          <span className="small muted">{store.exams.length} 次</span>
        </div>
        {!store.exams.length && <div className="small muted">还没有模考记录，去「整卷模拟」测一次。</div>}
        <div className="list">
          {[...store.exams]
            .sort((a, b) => b.at - a.at)
            .slice(0, 12)
            .map((e) => (
              <div key={e.id} className="qrow" style={{ cursor: 'default' }}>
                <span className="idx">{e.year}</span>
                <span className="stem">
                  {e.score} / {e.total} 分 · 得分率 {pct(e.score / Math.max(e.total, 1))}
                  <span className="small muted">
                    {' '}
                    · 对 {e.right} 错 {e.wrong} 未答 {e.blank}
                  </span>
                </span>
                <span className="small muted" style={{ flex: 'none' }}>
                  {dt(e.at)}
                </span>
              </div>
            ))}
        </div>
      </div>

      <div className="card pad stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>做题记录明细</h2>
        <div className="small muted">
          已作答 {ov.done} 题 / 共 {QUESTIONS.length} 题；其中待重做（答错未订正）{bad.length} 题。
        </div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {bad.slice(0, 12).map((id) => {
            const q = QUESTIONS.find((x) => x.id === id)!
            return (
              <button
                key={id}
                className="chip bad"
                onClick={() => navigate(`/practice?ids=${id}&title=${encodeURIComponent(`${q.year} · 第${q.no}题`)}`)}
              >
                {q.year}·{q.no} {typeLabel[q.type]}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
