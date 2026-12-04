import { useEffect } from 'react'
import { AppProviders } from './app/providers'
import { AppRouter } from './app/router'
import { useAppStore } from './store/useAppStore'

export default function App() {
  const bootstrap = useAppStore((state) => state.bootstrap)
  const booted = useAppStore((state) => state.booted)
  const loading = useAppStore((state) => state.loading)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  if (!booted || loading) {
    return <div className="app muted">正在读取本地数据...</div>
  }

  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  )
}
