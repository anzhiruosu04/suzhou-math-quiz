import { useEffect, useMemo } from 'react'
import type { Route } from '../lib/router'
import { Zoom } from '../components/ui'

const PAGE_COUNT: Record<number, number> = { 2023: 14, 2024: 14, 2025: 16, 2026: 14 }
const PAPER_PAGES = 8

export default function Scan({ route }: { route: Route }) {
  const year = Number(route.params.get('year') ?? 2024)
  const target = Number(route.params.get('page') ?? 0)
  const count = PAGE_COUNT[year] ?? 0

  useEffect(() => {
    if (!target) return
    const el = document.getElementById(`p${target}`)
    if (el) el.scrollIntoView({ block: 'start' })
  }, [target, year])

  const pages = useMemo(() => Array.from({ length: count }, (_, i) => i + 1), [count])

  return (
    <div className="stack">
      <div className="spread">
        <h1 style={{ fontFamily: 'var(--serif)', fontSize: 26 }}>原卷扫描件</h1>
        <a className="chip" href={`pdf/${year}.pdf`} target="_blank" rel="noreferrer">
          打开 {year} 年 PDF
        </a>
      </div>

      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {[2026, 2025, 2024, 2023].map((y) => (
          <a key={y} className={`chip ${y === year ? 'accent' : ''}`} href={`#/scan?year=${y}`}>
            {y}
          </a>
        ))}
        <a className={`chip ${year === 2022 ? 'accent' : ''}`} href="#/scan?year=2022">
          2022
        </a>
      </div>

      {year === 2022 ? (
        <div className="card pad stack">
          <p className="small muted" style={{ margin: 0 }}>
            2022 年的原卷是数字版 PDF（没有扫描图），请直接打开 PDF 查看；本站 2022 的题干都从该 PDF 文字层整理而来。
          </p>
          <a className="btn" href="pdf/2022.pdf" target="_blank" rel="noreferrer">
            打开 2022 年原卷 PDF
          </a>
        </div>
      ) : (
        <>
          <p className="small muted" style={{ margin: 0 }}>
            第 1–{PAPER_PAGES} 页是试卷正文，第 {PAPER_PAGES + 1} 页起是参考答案与解析。点图可放大。
          </p>
          <div className="scan-list">
            {pages.map((p) => (
              <figure key={p} id={`p${p}`} className="scan-item">
                <figcaption className="small muted">
                  第 {p} 页
                  <span className="chip" style={{ marginLeft: 8 }}>
                    {p <= PAPER_PAGES ? '试卷' : '答案'}
                  </span>
                </figcaption>
                <Zoom
                  src={`pages/${year}-p${String(p).padStart(2, '0')}.webp`}
                  alt={`${year} 年第 ${p} 页`}
                />
              </figure>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
