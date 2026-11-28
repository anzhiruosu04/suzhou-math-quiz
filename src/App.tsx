import { useEffect, useMemo } from 'react'
import './styles.css'
import './v1.css'
import { setTheme, type Store } from './lib/core'
import { navigate, useRoute, useStore } from './lib/router'
import Home from './pages/Home'
import Practice from './pages/Practice'
import Exam from './pages/Exam'
import Browse from './pages/Browse'
import Stats from './pages/Stats'
import Settings from './pages/Settings'
import Scan from './pages/Scan'

const NAV = [
  { to: '/', label: '首页' },
  { to: '/browse', label: '题库' },
  { to: '/exam', label: '整卷模拟' },
  { to: '/scan', label: '原卷' },
  { to: '/stats', label: '统计' },
  { to: '/settings', label: '设置' },
]

function useThemeEffect(theme: Store['theme']) {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const effective = theme === 'auto' ? (mq.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = effective
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', effective === 'dark' ? '#12141a' : '#fbf9f6')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

export default function App() {
  const route = useRoute()
  const store = useStore()
  const theme = store.theme
  useThemeEffect(theme)

  const cycle = () => {
    const next: Store['theme'] = theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : 'auto'
    setTheme(next)
  }

  const page = useMemo(() => {
    switch (route.path) {
      case '/practice':
        return <Practice key={route.params.toString()} route={route} />
      case '/exam':
        return <Exam route={route} />
      case '/browse':
        return <Browse route={route} />
      case '/stats':
        return <Stats />
      case '/scan':
        return <Scan route={route} />
      case '/settings':
        return <Settings />
      default:
        return <Home />
    }
  }, [route])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [route.path])

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#/" style={{ color: 'inherit' }}>
            <span className="brand-mark">苏</span>
            <span>
              苏州中考数学
              <br />
              <small>2022–2026 · 135 题</small>
            </span>
          </a>
          <nav className="nav">
            {NAV.map((n) => {
              const on = n.to === '/' ? route.path === '/' : route.path.startsWith(n.to)
              return (
                <a key={n.to} href={`#${n.to}`} className={on ? 'on' : ''} onClick={() => navigate(n.to)}>
                  {n.label}
                </a>
              )
            })}
          </nav>
          <button className="icon-btn" onClick={cycle} title={`主题：${theme}`} aria-label="切换主题">
            {theme === 'auto' ? '◐' : theme === 'light' ? '☀' : '☾'}
          </button>
        </div>
      </header>
      <main className="wrap">{page}</main>
      <footer className="footer">
        <span>题目整理自江苏省苏州市中考数学真题（2022–2026），仅供学习使用。</span>
        <span className="dot">·</span>
        <span>进度仅存于本机浏览器</span>
      </footer>
    </div>
  )
}
