import { useMemo } from 'react'
import { QUESTIONS, TOPICS, YEARS, overall, streak, topicStats, wrongIds, yearTotal, yearQuestions } from '../lib/core'
import { navigate, useStore } from '../lib/router'

export default function Home() {
  const store = useStore()
  const stats = useMemo(() => overall(store), [store])
  const tstats = useMemo(() => topicStats(store), [store])
  const wrong = useMemo(() => wrongIds(store).length, [store])
  const unseen = QUESTIONS.length - stats.done
  const days = streak(store)

  return (
    <div className="stack">
      <section className="hero">
        <h1>苏州中考数学 · 五年真题</h1>
        <p>
          2022–2026 共 135 道真题。按考点刷、按年份刷、整卷模拟，做错的题自动进错题本，进度存在你自己的浏览器里。
        </p>
        <div className="hero-actions">
          <button className="btn primary lg" onClick={() => navigate('/practice?mode=random&n=10')}>
            开始刷题 · 随机 10 题
          </button>
          <button className="btn lg" onClick={() => navigate('/exam')}>
            整卷模拟 · 120 分钟
          </button>
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat">
          <b>
            {stats.done}
            <span className="muted" style={{ fontSize: 13, fontWeight: 400 }}>
              /{stats.total}
            </span>
          </b>
          <span>已练过</span>
        </div>
        <div className="stat">
          <b>{stats.attempts ? `${Math.round(stats.accuracy * 100)}%` : '—'}</b>
          <span>正确率</span>
        </div>
        <div className="stat">
          <b>{wrong}</b>
          <span>待订正错题</span>
        </div>
        <div className="stat">
          <b>{days}</b>
          <span>连续练习天数</span>
        </div>
      </section>

      <section className="entry-grid">
        <button className="entry" onClick={() => document.getElementById('topics')?.scrollIntoView({ behavior: 'smooth' })}>
          <span className="t">按考点专项</span>
          <span className="d">17 个考点分组，专攻薄弱环节</span>
          <span className="e">选择考点 →</span>
        </button>
        <button className="entry" onClick={() => document.getElementById('years')?.scrollIntoView({ behavior: 'smooth' })}>
          <span className="t">按年份整套</span>
          <span className="d">一年 27 题，按题号顺序推进</span>
          <span className="e">选择年份 →</span>
        </button>
        <button className="entry" onClick={() => navigate('/practice?mode=wrong')}>
          <span className="t">错题重练</span>
          <span className="d">{wrong ? `当前有 ${wrong} 道做错过的题` : '还没有错题，先去刷几题'}</span>
          <span className="e">开始订正 →</span>
        </button>
        <button className="entry" onClick={() => navigate('/practice?mode=unseen')}>
          <span className="t">没做过的题</span>
          <span className="d">还剩 {unseen} 道没练过</span>
          <span className="e">继续推进 →</span>
        </button>
      </section>

      <section id="topics" className="card pad stack">
        <div className="spread">
          <h2 style={{ fontSize: 17 }}>考点专项</h2>
          <span className="small muted">点击开始该考点</span>
        </div>
        <div className="topic-list">
          {TOPICS.map((t) => {
            const st = tstats.find((x) => x.topic.id === t.id)!
            const pct = t.count ? Math.round((st.seen / t.count) * 100) : 0
            return (
              <button key={t.id} className="topic-item" onClick={() => navigate(`/practice?topic=${t.id}`)}>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span className="name">
                    <span className="muted tiny mono">{t.id}</span> {t.name}
                  </span>
                  <span className="small muted" style={{ display: 'block', marginTop: 2 }}>
                    {t.blurb || `${t.count} 题`}
                  </span>
                  <span className="bar" style={{ marginTop: 7 }}>
                    <i style={{ width: `${pct}%` }} />
                  </span>
                </span>
                <span className="meta">
                  {st.seen}/{t.count}
                  {st.wrong > 0 && <span style={{ color: 'var(--bad)' }}> · 错 {st.wrong}</span>}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section id="years" className="card pad stack">
        <div className="spread">
          <h2 style={{ fontSize: 17 }}>整年真题</h2>
          <span className="small muted">满分 130 分</span>
        </div>
        <div className="list">
          {YEARS.map((y) => {
            const qs = yearQuestions(y)
            const done = qs.filter((q) => store.q[q.id]?.seen).length
            return (
              <div key={y} className="row" style={{ gap: 10 }}>
                <button className="btn" onClick={() => navigate(`/practice?year=${y}`)} style={{ flex: 1, justifyContent: 'flex-start' }}>
                  <b style={{ fontFamily: 'var(--serif)', fontSize: 16 }}>{y}</b>
                  <span className="small muted" style={{ marginLeft: 8 }}>
                    {qs.length} 题 · {yearTotal(y)} 分
                  </span>
                  <span className="small muted" style={{ marginLeft: 'auto' }}>
                    {done}/{qs.length}
                  </span>
                </button>
                <button className="btn soft" onClick={() => navigate(`/exam?year=${y}`)}>
                  模拟
                </button>
              </div>
            )
          })}
        </div>
      </section>

      <p className="small muted" style={{ textAlign: 'center', marginTop: 8 }}>
        题目来自 2022–2026 苏州中考数学真题卷 · 每道题都附原卷扫描图，可直接对照
      </p>
    </div>
  )
}
