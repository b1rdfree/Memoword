import { ConfigProvider } from 'antd-mobile'
import { useEffect, type ReactNode } from 'react'
import { useAppStore } from '../store/useAppStore'

export function AppProviders({ children }: { children: ReactNode }) {
  const theme = useAppStore((state) => state.theme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return <ConfigProvider>{children}</ConfigProvider>
}
