import { unstableSetRender } from 'antd-mobile'
import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from './App'
import './styles/theme.css'

type ContainerWithRoot = (Element | DocumentFragment) & { _reactRoot?: Root }

// antd-mobile v5 需要为 React 19 注入 createRoot 适配器，否则 Toast.show 等命令式组件会抛错
unstableSetRender((node, container) => {
  const host = container as ContainerWithRoot
  host._reactRoot ||= createRoot(container)
  const root = host._reactRoot
  root.render(node)
  return async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
    root.unmount()
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
