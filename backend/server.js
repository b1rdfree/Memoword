import http from 'node:http'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fail, methodNotAllowed, ok } from './lib/http.js'
import { DIST_DIR, flushStore, initStore, now } from './lib/store.js'
import { serveStatic } from './lib/static.js'
import { getWordLevel, listWords } from './routes/words.js'
import { audioFile, audioIndex } from './routes/audio.js'
import { getFamiliar, putFamiliar } from './routes/familiar.js'
import { getSettings, putSettings } from './routes/settings.js'
import { getProgress, putProgress } from './routes/progress.js'
import { getHistory, postHistory } from './routes/history.js'
import { getMistakes, putMistakes } from './routes/mistakes.js'
import { getCustomWords, putCustomWords } from './routes/custom-words.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const EXACT_ROUTES = {
  '/api/health': {
    GET: (req, res, ctx) =>
      ok(res, {
        status: 'ok',
        port: ctx.port,
        dist: 'frontend/dist',
        time: now(),
      }),
  },
  '/api/words': { GET: listWords },
  '/api/audio/index': { GET: audioIndex },
  '/api/familiar': { GET: getFamiliar, PUT: putFamiliar },
  '/api/settings': { GET: getSettings, PUT: putSettings },
  '/api/progress': { GET: getProgress, PUT: putProgress },
  '/api/history': { GET: getHistory, POST: postHistory },
  '/api/mistakes': { GET: getMistakes, PUT: putMistakes },
  '/api/custom-words': { GET: getCustomWords, PUT: putCustomWords },
}

async function handleApi(req, res, pathname, ctx) {
  const exact = EXACT_ROUTES[pathname]
  if (exact) {
    const handler = exact[req.method]
    if (!handler) {
      methodNotAllowed(res)
      return
    }
    await handler(req, res, ctx)
    return
  }

  if (pathname.startsWith('/api/words/')) {
    if (req.method !== 'GET') {
      methodNotAllowed(res)
      return
    }
    await getWordLevel(req, res, { level: pathname.slice('/api/words/'.length) })
    return
  }

  if (pathname.startsWith('/api/audio/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      methodNotAllowed(res)
      return
    }
    await audioFile(req, res, { file: pathname.slice('/api/audio/'.length) })
    return
  }

  fail(res, 404, 'NOT_FOUND', `接口不存在: ${pathname}`)
}

export async function startServer({ port = 4173, host = '0.0.0.0', requireDist = true } = {}) {
  const indexFile = resolve(DIST_DIR, 'index.html')
  if (requireDist && !existsSync(indexFile)) {
    throw new Error('frontend/dist/index.html 不存在，请先在 frontend/ 执行 pnpm build')
  }

  await initStore()

  const ctx = { port, host, root: ROOT }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost')
      const pathname = url.pathname

      if (pathname === '/api' || pathname.startsWith('/api/')) {
        await handleApi(req, res, pathname, ctx)
        return
      }

      await serveStatic(req, res, pathname)
    } catch (error) {
      console.error('[server]', error)
      if (!res.headersSent) {
        fail(res, 500, 'INTERNAL_ERROR', error?.message || '服务端内部错误')
      } else if (!res.writableEnded) {
        res.end()
      }
    }
  })

  await new Promise((done, reject) => {
    server.once('error', reject)
    server.listen(port, host, () => done())
  })

  const shutdown = async (signal) => {
    console.log(`\n[server] 收到 ${signal}，正在保存数据...`)
    try {
      await flushStore()
    } catch (error) {
      console.error('[server] 保存数据失败:', error)
    }
    server.close(() => process.exit(0))
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))

  console.log(`[server] Memoword 已启动: http://localhost:${port}`)
  console.log(`[server] 局域网访问: http://<本机IP>:${port}`)
  console.log(`[server] 静态目录: ${requireDist ? 'frontend/dist' : '开发模式由 Vite 提供'}`)
  console.log(`[server] 后端数据: backend/data`)

  return server
}
