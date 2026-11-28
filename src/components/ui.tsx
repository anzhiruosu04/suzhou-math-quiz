import { useEffect, useMemo, useState } from 'react'
import type { Question } from '../lib/core'
import { cropSrc, pageSrc, pdfHref, typeLabel, checkBlank, norm } from '../lib/core'

/* ------------------------------------------------------------------ */
/*  zoomable image                                                     */
/* ------------------------------------------------------------------ */

export function Zoom({
  src,
  alt,
  className,
}: {
  src: string
  alt: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <img src={src} alt={alt} className={className} loading="lazy" onClick={() => setOpen(true)} />
      {open && (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <button className="icon-btn modal-close" onClick={() => setOpen(false)} aria-label="关闭">
            ✕
          </button>
          <img src={src} alt={alt} className="modal-img" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/*  question figure / scan                                             */
/* ------------------------------------------------------------------ */

export function QuestionImage({ q, defaultOpen }: { q: Question; defaultOpen?: boolean }) {
  const crop = cropSrc(q)
  const page = pageSrc(q)
  const pdf = pdfHref(q)
  const extras = q.extras ?? []
  if (!crop && !page && !pdf && !extras.length) return null

  return (
    <div className="figure">
      {crop ? (
        <Zoom src={crop} alt={`${q.id} 原题图`} />
      ) : page ? (
        <details open={defaultOpen}>
          <summary className="small muted" style={{ cursor: 'pointer' }}>
            整页扫描图（第 {q.image?.page} 页）
          </summary>
          <div style={{ marginTop: 8 }}>
            <Zoom src={page} alt={`${q.year} 年第 ${q.image?.page} 页`} />
          </div>
        </details>
      ) : null}
      {extras.map((e) => (
        <figure key={e.src} className="figure-extra">
          <Zoom src={e.src} alt={`${q.id} 补充图`} />
          {e.note && <figcaption className="tiny muted">{e.note}</figcaption>}
        </figure>
      ))}
      <div className="figure-row">
        {crop && page && (
          <a className="chip" href={page} target="_blank" rel="noreferrer">
            整页原图
          </a>
        )}
        {pdf && (
          <a className="chip" href={pdf} target="_blank" rel="noreferrer">
            原卷 PDF 第 {q.pdfPage} 页
          </a>
        )}
        {page && (
          <a className="chip" href={`#/scan?year=${q.year}&page=${q.type === 'solution' ? 9 : q.image?.page ?? 1}`}>
            {q.type === 'solution' ? '答案扫描页' : '整卷扫描页'}
          </a>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  question header + stem                                             */
/* ------------------------------------------------------------------ */

export function QuestionHead({ q }: { q: Question }) {
  return (
    <div className="qhead">
      <span className="no">
        {q.year} · {q.no}
      </span>
      <span className="chip">{typeLabel[q.type]}</span>
      <span className="chip">{q.score} 分</span>
      <span className="chip accent">{q.topicName}</span>
    </div>
  )
}

export function Stem({ text }: { text: string }) {
  return <div className="qstem">{text}</div>
}

/* ------------------------------------------------------------------ */
/*  options                                                            */
/* ------------------------------------------------------------------ */

export type Mark = 'none' | 'sel' | 'right' | 'wrong'

export function Options({
  q,
  selected,
  marked,
  onPick,
  disabled,
}: {
  q: Question
  selected?: string | null
  marked?: Record<string, Mark>
  onPick?: (key: string) => void
  disabled?: boolean
}) {
  const opts = q.options ?? []
  if (!opts.length) return null
  return (
    <div className="opts">
      {opts.map((o) => {
        const m = marked?.[o.key] ?? (selected === o.key ? 'sel' : 'none')
        return (
          <button
            key={o.key}
            className={`opt ${m === 'none' ? '' : m}`}
            onClick={() => !disabled && onPick?.(o.key)}
            disabled={disabled}
            type="button"
          >
            <span className="k">{o.key}</span>
            <span className="v">{o.text}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  answer / feedback                                                  */
/* ------------------------------------------------------------------ */

export function answerText(q: Question): string {
  const { kind, raw } = q.answer
  if (kind === 'letter') return `${raw}`
  if (kind === 'pending') return '待核对'
  return raw
}

export function Feedback({
  state,
  q,
  input,
  onOverride,
}: {
  state: 'right' | 'wrong' | 'partial' | 'pending'
  q: Question
  input?: string
  onOverride?: () => void
}) {
  if (state === 'pending')
    return (
      <div className="fb warn">
        <span>⚠️</span>
        <div>
          <b>本题答案待核对。</b>请对照原卷答案页自行判断。
          <div className="small" style={{ marginTop: 4 }}>
            你的作答：<b>{input || '—'}</b>
            {onOverride && (
              <button className="btn ghost small" style={{ marginLeft: 10 }} onClick={onOverride}>
                我写对了
              </button>
            )}
          </div>
        </div>
      </div>
    )

  if (state === 'right')
    return (
      <div className="fb ok">
        <span>✅</span>
        <div>
          <b>回答正确</b>
          <div className="small" style={{ marginTop: 2 }}>
            标准答案：{answerText(q)}
            {q.answerNote ? `（${q.answerNote}）` : ''}
          </div>
        </div>
      </div>
    )

  if (state === 'partial')
    return (
      <div className="fb info">
        <span>🟡</span>
        <div>
          <b>部分正确 / 已看过解析</b>
          <div className="small" style={{ marginTop: 2 }}>
            参考答案：{answerText(q)}
          </div>
        </div>
      </div>
    )

  return (
    <div className="fb bad">
      <span>❌</span>
      <div>
        <b>回答不正确</b>
        <div className="small" style={{ marginTop: 2 }}>
          你的作答：{input || '—'}　·　标准答案：<b>{answerText(q)}</b>
          {q.answerNote ? `（${q.answerNote}）` : ''}
        </div>
        {onOverride && (
          <button className="btn ghost small" style={{ marginTop: 8 }} onClick={onOverride}>
            我其实写对了（判为正确）
          </button>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  practice card                                                      */
/* ------------------------------------------------------------------ */

export interface CardResult {
  result: 'right' | 'wrong' | 'partial'
  input: string
}

export function PracticeCard({
  q,
  onResult,
  onSkip,
  onNext,
}: {
  q: Question
  onResult: (r: CardResult) => void
  onSkip?: () => void
  onNext?: () => void
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'right' | 'wrong' | 'partial' | 'pending'>('idle')
  const [revealed, setRevealed] = useState(false)
  const [selfMarked, setSelfMarked] = useState(false)

  // reset when question changes
  const key = q.id
  useEffect(() => {
    setSelected(null)
    setText('')
    setState('idle')
    setRevealed(false)
    setSelfMarked(false)
  }, [key])

  const isChoice = q.type === 'choice' && (q.options?.length ?? 0) > 0

  const submit = () => {
    if (q.answer.kind === 'pending') {
      setState('pending')
      setRevealed(true)
      onResult({ result: 'partial', input: isChoice ? (selected ?? '') : text })
      return
    }
    if (isChoice) {
      if (!selected) return
      const ok = selected === q.answer.raw.toUpperCase()
      setState(ok ? 'right' : 'wrong')
      setRevealed(true)
      onResult({ result: ok ? 'right' : 'wrong', input: selected })
      return
    }
    if (q.type === 'blank') {
      if (!text.trim()) return
      const ok = checkBlank(text, q.answer.value || q.answer.raw)
      setState(ok ? 'right' : 'wrong')
      setRevealed(true)
      onResult({ result: ok ? 'right' : 'wrong', input: text })
      return
    }
    // solution
    setRevealed(true)
    setState('partial')
    onResult({ result: 'partial', input: '' })
  }

  const override = () => {
    setState('right')
    setSelfMarked(true)
    onResult({ result: 'right', input: isChoice ? (selected ?? '') : text })
  }

  const marks = useMemo(() => {
    const m: Record<string, Mark> = {}
    if (revealed && isChoice) {
      m[q.answer.raw.toUpperCase()] = 'right'
      if (selected && selected !== q.answer.raw.toUpperCase()) m[selected] = 'wrong'
    }
    return m
  }, [revealed, isChoice, q.answer.raw, selected])

  const answered = state !== 'idle'

  return (
    <div className="card pad">
      <QuestionHead q={q} />
      <Stem text={q.stem} />

      {isChoice ? (
        <Options
          q={q}
          selected={selected}
          marked={revealed ? marks : undefined}
          onPick={setSelected}
          disabled={revealed}
        />
      ) : q.type === 'blank' ? (
        <div className="answer-in">
          <input
            className="input"
            placeholder="输入答案，例如 5/12、√3、x≥3"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !revealed && submit()}
            disabled={revealed}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>
      ) : null}

      {q.type === 'solution' && (
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn soft" onClick={submit}>
            {revealed ? '已看解析' : '查看解析（原卷 PDF）'}
          </button>
        </div>
      )}

      {revealed && q.type === 'solution' && (
        <div className="fb info" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <div>
            <b>解答题：请对照答案自评</b>
            <div className="small" style={{ marginTop: 2 }}>
              参考答案：{answerText(q)}
              {q.answerNote ? `（${q.answerNote}）` : ''}
            </div>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <a className="btn small" href={pdfHref(q) ?? '#'} target="_blank" rel="noreferrer">
              打开原卷解析 P{q.pdfPage ?? '?'}
            </a>
            <button className="btn small" onClick={override} disabled={selfMarked}>
              ✔ 我做对了
            </button>
          </div>
        </div>
      )}

      {revealed && q.type !== 'solution' && (
        <Feedback state={state as 'right' | 'wrong' | 'pending'} q={q} input={isChoice ? (selected ?? '') : text} onOverride={state === 'wrong' ? override : undefined} />
      )}

      {q.type === 'solution' && revealed && state === 'partial' && !selfMarked && (
        <div className="fb warn" style={{ marginTop: 10 }}>
          <span>🟡</span>
          <div className="small">尚未自评：点上方「我做对了」记为正确，或直接进入下一题记为「部分会」。</div>
        </div>
      )}

      {revealed && <QuestionImage q={q} defaultOpen />}
      {!revealed && <QuestionImage q={q} />}

      <div className="row" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
        {answered ? (
          <button className="btn primary" onClick={onNext}>
            下一题 →
          </button>
        ) : (
          <div className="row">
            {onSkip && (
              <button className="btn ghost" onClick={onSkip}>
                跳过
              </button>
            )}
            <button
              className="btn primary"
              onClick={submit}
              disabled={(isChoice && !selected) || (q.type === 'blank' && !text.trim())}
            >
              {q.type === 'solution' ? '查看解析' : '提交答案'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  small helpers                                                      */
/* ------------------------------------------------------------------ */

export function ScoreRing({ value, total }: { value: number; total: number }) {
  const pct = total ? Math.round((value / total) * 100) : 0
  return (
    <div className="row" style={{ gap: 14 }}>
      <div
        style={{
          width: 84,
          height: 84,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          background: `conic-gradient(var(--accent) ${pct * 3.6}deg, var(--surface-2) 0deg)`,
          flex: 'none',
        }}
      >
        <div
          style={{
            width: 66,
            height: 66,
            borderRadius: '50%',
            background: 'var(--surface)',
            display: 'grid',
            placeItems: 'center',
            fontFamily: 'var(--serif)',
            fontSize: 19,
            fontWeight: 700,
          }}
        >
          {pct}%
        </div>
      </div>
      <div>
        <div style={{ fontFamily: 'var(--serif)', fontSize: 26, fontWeight: 700 }}>
          {value}
          <span className="muted" style={{ fontSize: 15 }}>
            {' '}
            / {total}
          </span>
        </div>
        <div className="small muted">标答分（选择+填空，解答自评）</div>
      </div>
    </div>
  )
}

export const normalizeForDisplay = norm
