import { useEffect } from 'react'
import { AppProviders } from './app/providers'
import { AppRouter } from './app/router'
import { useAppStore } from './store/useAppStore'

export default function App() {
  const bootstrap = useAppStore((state) => state.bootstrap)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  // 路由必须常驻：loading 时若卸载 HashRouter，回调里的 navigate 会指向旧 history，
  // 只改 URL 而不更新页面。加载提示改由 Layout 内部处理。
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  )
}
