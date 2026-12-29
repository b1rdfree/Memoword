import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { DIST_DIR } from './store.js'
import { fail } from './http.js'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function resolveStaticPath(pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }

  const relative = decoded.replace(/^\/+/, '') || 'index.html'
  if (relative.includes('\0') || relative.includes('\\')) return null
  if (relative.split('/').some((part) => part === '..')) return null

  const full = resolve(DIST_DIR, relative)
  if (full !== DIST_DIR && !full.startsWith(`${DIST_DIR}${sep}`)) return null
  return full
}

function sendFile(req, res, full, size, status = 200) {
  const type = MIME[extname(full).toLowerCase()] || 'application/octet-stream'
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': size,
    'Cache-Control': extname(full) === '.html' ? 'no-cache' : 'public, max-age=3600',
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  const stream = createReadStream(full)
  stream.on('error', (error) => {
    console.error('[static] 读取静态文件失败:', error)
    if (!res.headersSent) {
      fail(res, 500, 'INTERNAL_ERROR', '读取静态文件失败')
    } else {
      res.destroy(error)
    }
  })
  res.on('close', () => {
    if (!stream.destroyed) stream.destroy()
  })
  stream.pipe(res)
}

async function getFileStats(full) {
  try {
    const stats = await stat(full)
    return stats.isFile() ? stats : null
  } catch {
    return null
  }
}

export async function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    fail(res, 405, 'METHOD_NOT_ALLOWED', '不支持的 HTTP 方法')
    return
  }

  const target = resolveStaticPath(pathname)
  if (!target) {
    fail(res, 403, 'PATH_FORBIDDEN', '静态资源路径被拒绝')
    return
  }

  const targetStats = await getFileStats(target)
  if (targetStats) {
    sendFile(req, res, target, targetStats.size)
    return
  }

  // HashRouter 下真实文件只可能是入口或带扩展名的资源；无扩展名路径回落到 index.html。
  const extension = extname(target)
  if (extension) {
    if (req.method === 'HEAD') {
      res.writeHead(404, { 'Content-Length': '0' })
      res.end()
      return
    }
    fail(res, 404, 'NOT_FOUND', '静态资源不存在')
    return
  }

  const index = resolve(DIST_DIR, 'index.html')
  const indexStats = await getFileStats(index)
  if (!indexStats) {
    fail(res, 500, 'INTERNAL_ERROR', 'frontend/dist/index.html 不存在，请先执行前端构建')
    return
  }

  sendFile(req, res, index, indexStats.size)
}
