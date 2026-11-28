import { useEffect, useMemo, useRef, useState } from 'react'
import {
  QUESTIONS,
  checkBlank,
  record,
  saveExam,
  updateExam,
  typeLabel,
  yearQuestions,
  yearTotal,
  type Question,
} from '../lib/core'
import { navigate, useStore, type Route } from '../lib/router'
import { Options, QuestionHead, QuestionImage, Stem, answerText } from '../components/ui'

const DURATION_MS = 120 * 60 * 1000

interface AnswerSheet {
  [qid: string]: { choice?: string; text?: string }
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

export default function Exam({ route }: { route: Route }) {
  const store = useStore()
  const [year, setYear] = useState<number>(() => Number(route.params.get('year') ?? 2024))
  const [phase, setPhase] = useState<'setup' | 'run' | 'result'>('setup')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<AnswerSheet>({})
  const [selfScores, setSelfScores] = useState<Record<string, number>>({})
  const [startedAt, setStartedAt] = useState(0)
  const [now, setNow] = useState(Date.now())
  const submittedRef = useRef(false)
  const [result, setResult] = useState<{ at: number; used: number } | null>(null)
  const [examId, setExamId] = useState('')

  const qs = useMemo(() => yearQuestions(year), [year])
  const total = useMemo(() => yearTotal(year), [year])

  useEffect(() => {
    if (phase !== 'run') return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [phase])

  const remain = startedAt + DURATION_MS - now
  const used = startedAt ? now - startedAt : 0

  const grade = useMemo(() => {
    let auto = 0
    let right = 0
    let wrong = 0
    let blank = 0
    for (const q of qs) {
      const a = answers[q.id]
      const filled = q.type === 'choice' ? !!a?.choice : !!a?.text?.trim()
      if (!filled) blank += 1
      if (q.type === 'solution') continue
      const key = (q.answer.value || q.answer.raw).toUpperCase()
      if (q.type === 'choice') {
        if (a?.choice && a.choice === key) {
          auto += q.score
          right += 1
        } else if (a?.choice) wrong += 1
      } else if (q.type === 'blank') {
        if (a?.text && q.answer.kind === 'value' && checkBlank(a.text, q.answer.value || q.answer.raw)) {
          auto += q.score
          right += 1
        } else if (a?.text) wrong += 1
      }
    }
    const self = qs.reduce((s, q) => s + (selfScores[q.id] ?? 0), 0)
    return { auto, self, right, wrong, blank, score: auto + self }
  }, [answers, qs, selfScores])

  const submit = () => {
    if (submittedRef.current) return
    submittedRef.current = true
    for (const q of qs) {
      if (q.type === 'solution') continue
      const a = answers[q.id]
      if (!a) continue
      if (q.type === 'choice' && a.choice)
        record(q.id, a.choice === (q.answer.value || q.answer.raw).toUpperCase() ? 'right' : 'wrong')
      if (q.type === 'blank' && a.text && q.answer.kind === 'value')
        record(q.id, checkBlank(a.text, q.answer.value || q.answer.raw) ? 'right' : 'wrong')
    }
    const at = Date.now()
    const id = `${year}-${at}`
    setResult({ at, used: used || DURATION_MS })
    setExamId(id)
    setPhase('result')
    saveExam({
      id,
      year,
      at,
      score: grade.score,
      total,
      right: grade.right,
      wrong: grade.wrong,
      blank: grade.blank,
      usedMs: used || DURATION_MS,
    })
  }

  /* 自评解答题后把最新总分写回同一条模考记录 */
  useEffect(() => {
    if (phase !== 'result' || !examId) return
    updateExam(examId, { score: grade.score, right: grade.right, wrong: grade.wrong, blank: grade.blank })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, grade.score, grade.right, grade.wrong, grade.blank, phase])

  useEffect(() => {
    if (phase === 'run' && remain <= 0) submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remain, phase])

  /* ---------------- setup ---------------- */
  if (phase === 'setup') {
    return (
      <div className="stack">
        <div className="card pad stack">
          <h1 style={{ fontFamily: 'var(--serif)', fontSize: 26 }}>整卷模拟</h1>
          <p className="muted small" style={{ margin: 0 }}>
            按真实考试节奏：27 题、{total} 分、120 分钟。选择与填空自动判分，解答题交卷后对照原卷自评。
          </p>
          <div className="list" style={{ marginTop: 6 }}>
            {[2026, 2025, 2024, 2023, 2022].map((y) => (
              <button
                key={y}
                className="qrow"
                onClick={() => setYear(y)}
                style={{ borderColor: y === year ? 'var(--accent)' : undefined, background: y === year ? 'var(--accent-soft)' : undefined }}
              >
                <span className="idx">{y}</span>
                <span className="stem">
                  {yearQuestions(y).length} 题 · {yearTotal(y)} 分 · 120 分钟
                </span>
                {store.exams.find((e) => e.year === y) && (
                  <span className="chip">{store.exams.filter((e) => e.year === y)[0].score} 分</span>
                )}
              </button>
            ))}
          </div>
          <button
            className="btn primary lg block"
            onClick={() => {
              setAnswers({})
              setSelfScores({})
              setIndex(0)
              setStartedAt(Date.now())
              setNow(Date.now())
              submittedRef.current = false
              setPhase('run')
            }}
          >
            开始 {year} 年模拟考试
          </button>
        </div>
        <p className="small muted" style={{ textAlign: 'center' }}>
          交卷后分数会计入「统计」页；中途退出不会保存作答。
        </p>
      </div>
    )
  }

  /* ---------------- result ---------------- */
  if (phase === 'result') {
    const pct = Math.round((grade.score / total) * 100)
    return (
      <div className="stack">
        <div className="card pad stack">
          <div className="spread">
            <div>
              <div className="small muted">{year} 年 · 整卷模拟</div>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 40, fontWeight: 700, lineHeight: 1.1 }}>
                {grade.score}
                <span className="muted" style={{ fontSize: 18 }}>
                  {' '}
                  / {total}
                </span>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="chip accent">得分率 {pct}%</div>
              <div className="small muted" style={{ marginTop: 6 }}>
                用时 {fmt(result?.used ?? used)}
              </div>
            </div>
          </div>
          <div className="row">
            <span className="chip ok">选择填空对 {grade.right}</span>
            <span className="chip bad">错 {grade.wrong}</span>
            <span className="chip">未作答 {grade.blank}</span>
            <span className="chip">解答自评 {grade.self} 分</span>
          </div>
          <div className="divider" />
          <div className="small muted">
            自动判分 {grade.auto} 分（选择 {qs.filter((q) => q.type === 'choice').reduce((s, q) => s + q.score, 0)} + 填空{' '}
            {qs.filter((q) => q.type === 'blank').reduce((s, q) => s + q.score, 0)}），解答题请逐题自评：
          </div>
          <div className="list">
            {qs.filter((q) => q.type === 'solution').map((q) => (
              <div key={q.id} className="card pad" style={{ boxShadow: 'none' }}>
                <div className="spread">
                  <div className="small">
                    <b>
                      {q.no}. {q.topicName}
                    </b>
                    <span className="muted"> · {q.score} 分</span>
                  </div>
                  <div className="row" style={{ gap: 4 }}>
                    {[0, Math.floor(q.score / 2), q.score].map((v, i) => (
                      <button
                        key={i}
                        className={`btn small ${(selfScores[q.id] ?? 0) === v ? 'primary' : ''}`}
                        onClick={() => setSelfScores((s) => ({ ...s, [q.id]: v }))}
                      >
                        {i === 0 ? '0' : i === 1 ? '部分' : '满分'} {v}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="small muted" style={{ marginTop: 6 }}>
                  参考答案：{answerText(q)}
                </div>
              </div>
            ))}
          </div>
          <div className="row">
            <button className="btn primary" onClick={() => navigate('/stats')}>
              查看统计
            </button>
            <button className="btn" onClick={() => setPhase('setup')}>
              再考一次
            </button>
            <button className="btn ghost" onClick={() => navigate('/')}>
              回首页
            </button>
          </div>
          <p className="tiny muted" style={{ margin: 0 }}>
            提示：自评分不写回题目记录，只影响本次成绩。
          </p>
        </div>
      </div>
    )
  }

  /* ---------------- run ---------------- */
  const q = qs[index]
  if (!q) return null
  const a = answers[q.id] ?? {}
  const setAnswer = (patch: Partial<AnswerSheet[string]>) =>
    setAnswers((prev) => ({ ...prev, [q.id]: { ...prev[q.id], ...patch } }))
  const filled = (qq: Question) => {
    const aa = answers[qq.id]
    return qq.type === 'choice' ? !!aa?.choice : !!aa?.text?.trim()
  }

  return (
    <div className="stack">
      <div className="card pad" style={{ padding: 14 }}>
        <div className="spread">
          <div className="row" style={{ gap: 8 }}>
            <span className="chip accent">{year} 整卷</span>
            <span className="small muted">
              {qs.filter(filled).length}/{qs.length} 已答
            </span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <span className={`timer ${remain < 10 * 60 * 1000 ? 'low' : ''}`}>{fmt(remain)}</span>
            <button className="btn primary small" onClick={submit}>
              交卷
            </button>
          </div>
        </div>
        <div className="sheet" style={{ marginTop: 12 }}>
          {qs.map((qq, i) => (
            <button
              key={qq.id}
              className={`${filled(qq) ? 'filled' : ''} ${i === index ? 'cur' : ''}`}
              onClick={() => {
                setIndex(i)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              {qq.no}
            </button>
          ))}
        </div>
      </div>

      <div className="card pad">
        <div className="spread" style={{ marginBottom: 6 }}>
          <QuestionHead q={q} />
          <span className="small muted mono">
            {index + 1} / {qs.length}
          </span>
        </div>
        <Stem text={q.stem} />
        {q.type === 'choice' && (
          <Options q={q} selected={a.choice ?? null} onPick={(k) => setAnswer({ choice: k })} />
        )}
        {q.type === 'blank' && (
          <div className="answer-in">
            <input
              className="input"
              placeholder="填写答案"
              value={a.text ?? ''}
              onChange={(e) => setAnswer({ text: e.target.value })}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        )}
        {q.type === 'solution' && (
          <div className="answer-in">
            <textarea
              className="input"
              rows={4}
              placeholder="这里可以打草稿（不参与判分）"
              value={a.text ?? ''}
              onChange={(e) => setAnswer({ text: e.target.value })}
              style={{ resize: 'vertical', fontFamily: 'var(--sans)', fontSize: 14 }}
            />
          </div>
        )}
        <QuestionImage q={q} />

        <div className="row" style={{ marginTop: 16, justifyContent: 'space-between' }}>
          <button className="btn ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            ← 上一题
          </button>
          <button
            className="btn"
            disabled={index + 1 >= qs.length}
            onClick={() => {
              setIndex(index + 1)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          >
            下一题 →
          </button>
        </div>
      </div>

      <p className="tiny muted" style={{ textAlign: 'center' }}>
        {typeLabel[q.type]} · 第 {q.no} 题 · {q.score} 分 · 全卷共 {QUESTIONS.filter((x) => x.year === year).length} 题
      </p>
    </div>
  )
}
