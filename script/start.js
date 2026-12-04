#!/usr/bin/env node
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const distIndex = resolve(root, 'frontend/dist/index.html')

if (!existsSync(distIndex)) {
  console.error('[start] 找不到 frontend/dist/index.html')
  console.error('[start] 请先在 frontend/ 目录执行：pnpm build')
  process.exit(1)
}

const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '0.0.0.0'

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`[start] PORT 不合法: ${process.env.PORT}`)
  process.exit(1)
}

try {
  const { startServer } = await import('../backend/server.js')
  await startServer({ port, host })
} catch (error) {
  console.error('[start] 启动失败:', error?.message || error)
  process.exit(1)
}
