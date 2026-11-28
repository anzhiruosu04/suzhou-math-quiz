import { useRef, useState } from 'react'
import { QUESTIONS, TOPICS, YEARS, exportJSON, importJSON, resetAll, setTheme, typeLabel } from '../lib/core'
import { useStore } from '../lib/router'

export default function Settings() {
  const store = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)

  const counts = {
    choice: QUESTIONS.filter((q) => q.type === 'choice').length,
    blank: QUESTIONS.filter((q) => q.type === 'blank').length,
    solution: QUESTIONS.filter((q) => q.type === 'solution').length,
  }

  const download = () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `suzhou-math-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    setMsg('已导出进度文件')
  }

  const upload = async (f: File) => {
    const text = await f.text()
    const r = importJSON(text)
    setMsg(r.ok ? '导入成功，进度已合并' : `导入失败：${r.msg}`)
  }

  return (
    <div className="stack">
      <h1 style={{ fontFamily: 'var(--serif)', fontSize: 26 }}>设置</h1>

      <div className="card pad stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>外观</h2>
        <div className="row" style={{ gap: 8 }}>
          {(
            [
              ['auto', '跟随系统'],
              ['light', '浅色'],
              ['dark', '深色'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              className={`btn ${store.theme === k ? 'primary' : ''}`}
              onClick={() => setTheme(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          顶栏的太阳/月亮按钮也可以快速切换。
        </p>
      </div>

      <div className="card pad stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>数据</h2>
        <p className="small muted" style={{ margin: 0 }}>
          所有进度（做题记录、错题、收藏、笔记、模考成绩）只保存在这台设备的浏览器里，不会上传。
          换设备或清理浏览器数据前，建议先导出备份。
        </p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={download}>
            导出进度 JSON
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            导入进度 JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) upload(f)
              e.target.value = ''
            }}
          />
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {!confirmReset ? (
            <button className="btn ghost" onClick={() => setConfirmReset(true)}>
              清空全部进度
            </button>
          ) : (
            <>
              <button
                className="btn danger"
                onClick={() => {
                  resetAll()
                  setConfirmReset(false)
                  setMsg('进度已清空')
                }}
              >
                确认清空（不可恢复）
              </button>
              <button className="btn ghost" onClick={() => setConfirmReset(false)}>
                取消
              </button>
            </>
          )}
        </div>
        {msg && <div className="small accent-text">{msg}</div>}
      </div>

      <div className="card pad stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>题库信息</h2>
        <div className="kv small">
          <span>题目总数</span>
          <b>{QUESTIONS.length} 题</b>
          <span>年份</span>
          <b>{YEARS.join(' · ')}</b>
          <span>题型</span>
          <b>
            选择 {counts.choice} · 填空 {counts.blank} · 解答 {counts.solution}
          </b>
          <span>考点</span>
          <b>{TOPICS.length} 个</b>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          题目来自江苏省苏州市中考数学真题（2022–2026），仅用于个人学习。选择题、填空题的题干已按原卷手工校订，
          公式以纯文本呈现（如 √3/2、x²、10⁷），每题配有原卷截图可核对。
        </p>
      </div>

      <div className="card pad stack">
        <h2 style={{ fontSize: 16, margin: 0 }}>关于判分</h2>
        <ul className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
          <li>选择题：按选项字母判分。</li>
          <li>
            填空题：自动比对答案，支持全角/半角、空格、√、π、°、分数与等价的数值写法（如 0.5 = 1/2 = 1/2）。
            若你的写法其实正确但被判错，可在反馈框点「我其实写对了」改判。
          </li>
          <li>解答题：本站不自动判分，答题后对照参考答案自评（满分 / 部分 / 未对）。</li>
          <li>整卷模拟：选择填空交卷自动判分，解答题自评后计入总分（满分 130）。</li>
        </ul>
      </div>

      <p className="tiny muted" style={{ textAlign: 'center' }}>
        题库整理自公开真题资料，题面以原卷截图为准。发现错漏欢迎提 issue 指正。
      </p>
      <p className="tiny muted" style={{ textAlign: 'center', marginTop: -6 }}>
        {typeLabel.choice} / {typeLabel.blank} / {typeLabel.solution} · v1.0
      </p>
    </div>
  )
}
