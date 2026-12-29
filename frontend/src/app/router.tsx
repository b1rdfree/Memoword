import type { ReactNode } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { ConfigPage } from '../pages/ConfigPage'
import { RecitePage } from '../pages/RecitePage'
import { FamiliarLibraryPage } from '../pages/FamiliarLibraryPage'
import { DictationPage } from '../pages/DictationPage'
import { ResultEntryPage } from '../pages/ResultEntryPage'
import { WordsPage } from '../pages/WordsPage'
import { StatsPage } from '../pages/StatsPage'
import { PrintPage } from '../pages/PrintPage'
import { useAppStore } from '../store/useAppStore'

const LINKS = [
  { to: '/', label: '配置', end: true },
  { to: '/recite', label: '背诵' },
  { to: '/library', label: '已熟悉词库' },
  { to: '/dictation', label: '听写' },
  { to: '/result', label: '录入结果' },
  { to: '/words', label: '词库与错题' },
  { to: '/stats', label: '统计' },
  { to: '/print', label: '打印' },
]

function Layout({ children }: { children: ReactNode }) {
  const booted = useAppStore((state) => state.booted)
  const error = useAppStore((state) => state.error)
  const clearError = useAppStore((state) => state.clearError)

  if (!booted) {
    return <div className="app muted">正在读取本地数据...</div>
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo">M</div>
          <div>
            <h1>Memoword</h1>
            <p>本地背词与纸笔听写 · 先背诵再听写</p>
          </div>
        </div>
      </header>

      <nav className="nav">
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.end}>
            {link.label}
          </NavLink>
        ))}
      </nav>

      {error && (
        <div className="banner" onClick={clearError} role="alert">
          {error}（点击关闭）
        </div>
      )}

      {children}
    </div>
  )
}

export function AppRouter() {
  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<ConfigPage />} />
          <Route path="/recite" element={<RecitePage />} />
          <Route path="/library" element={<FamiliarLibraryPage />} />
          <Route path="/dictation" element={<DictationPage />} />
          <Route path="/result" element={<ResultEntryPage />} />
          <Route path="/words" element={<WordsPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/print" element={<PrintPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </HashRouter>
  )
}
