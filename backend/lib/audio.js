import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { AUDIO_DIR } from './store.js'
import { fail } from './http.js'

const MIME = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
}

export function resolveAudioPath(relativePath) {
  let decoded
  try {
    decoded = decodeURIComponent(relativePath)
  } catch {
    return null
  }

  if (!decoded || decoded.includes('\0')) return null
  if (decoded.startsWith('/') || /^[A-Za-z]:/.test(decoded) || decoded.includes('\\')) return null

  const relative = decoded.startsWith('audio/') ? decoded.slice('audio/'.length) : decoded
  const parts = relative.split('/')
  if (parts.some((part) => part === '..' || part === '.' || part === '')) return null

  const full = resolve(AUDIO_DIR, relative)
  if (full !== AUDIO_DIR && !full.startsWith(`${AUDIO_DIR}${sep}`)) return null
  return full
}

function rangeNotSatisfiable(res, size) {
  if (res.headersSent) return
  res.writeHead(416, {
    'Content-Range': `bytes */${size}`,
    'Content-Length': '0',
  })
  res.end()
}

function pipeFileStream(full, res, options) {
  const stream = createReadStream(full, options)
  stream.on('error', (error) => {
    console.error('[audio] 读取音频流失败:', error)
    if (!res.headersSent) {
      fail(res, 500, 'INTERNAL_ERROR', '读取音频文件失败')
    } else {
      res.destroy(error)
    }
  })
  res.on('close', () => {
    if (!stream.destroyed) stream.destroy()
  })
  stream.pipe(res)
}

export async function serveAudio(req, res, relativePath) {
  const full = resolveAudioPath(relativePath)
  if (!full) {
    fail(res, 403, 'PATH_FORBIDDEN', '音频路径被拒绝')
    return
  }

  let stats
  try {
    stats = await stat(full)
  } catch (error) {
    if (error?.code === 'ENOENT') {
      fail(res, 404, 'NOT_FOUND', '音频文件不存在')
      return
    }
    throw error
  }

  if (!stats.isFile()) {
    fail(res, 404, 'NOT_FOUND', '音频文件不存在')
    return
  }

  const size = stats.size
  const type = MIME[extname(full).toLowerCase()] || 'application/octet-stream'
  const baseHeaders = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=86400',
  }

  const rangeHeader = req.headers.range
  if (!rangeHeader) {
    res.writeHead(200, { ...baseHeaders, 'Content-Length': size })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    pipeFileStream(full, res)
    return
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim())
  if (!match || (!match[1] && !match[2])) {
    rangeNotSatisfiable(res, size)
    return
  }

  let start
  let end

  if (!match[1]) {
    const suffixLength = Number(match[2])
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
      rangeNotSatisfiable(res, size)
      return
    }
    start = Math.max(0, size - suffixLength)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Number(match[2]) : size - 1
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      rangeNotSatisfiable(res, size)
      return
    }
    end = Math.min(end, size - 1)
  }

  if (start < 0 || start > end || start >= size) {
    rangeNotSatisfiable(res, size)
    return
  }

  res.writeHead(206, {
    ...baseHeaders,
    'Content-Range': `bytes ${start}-${end}/${size}`,
    'Content-Length': end - start + 1,
  })

  if (req.method === 'HEAD') {
    res.end()
    return
  }

  pipeFileStream(full, res, { start, end })
}
