#!/usr/bin/env node
import { startServer } from '../backend/server.js'

const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '127.0.0.1'

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`[dev] PORT 不合法: ${process.env.PORT}`)
  process.exit(1)
}

try {
  await startServer({ port, host, requireDist: false })
  console.log('[dev] API 已启动；前端请另开终端执行：cd frontend && pnpm dev')
} catch (error) {
  console.error('[dev] 启动失败:', error?.message || error)
  process.exit(1)
}
