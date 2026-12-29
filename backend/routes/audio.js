import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { AUDIO_DIR } from '../lib/store.js'
import { serveAudio } from '../lib/audio.js'
import { fail } from '../lib/http.js'

const INDEX_FILE = resolve(AUDIO_DIR, 'index.json')
let cachedIndex = null // { mtimeMs, size, body }

async function loadIndexBody() {
  const stats = await stat(INDEX_FILE)
  if (
    cachedIndex &&
    cachedIndex.mtimeMs === stats.mtimeMs &&
    cachedIndex.size === stats.size
  ) {
    return cachedIndex.body
  }
  const text = await readFile(INDEX_FILE, 'utf8')
  const body = JSON.stringify({ ok: true, data: JSON.parse(text) })
  cachedIndex = { mtimeMs: stats.mtimeMs, size: stats.size, body }
  return body
}

export async function audioIndex(req, res) {
  try {
    const body = await loadIndexBody()
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, max-age=60',
      'Content-Length': Buffer.byteLength(body),
    })
    res.end(body)
  } catch (error) {
    if (error?.code === 'ENOENT') {
      cachedIndex = null
      fail(res, 404, 'NOT_FOUND', 'backend/audio/index.json 不存在，请先放入音频资源')
      return
    }
    throw error
  }
}

export async function audioFile(req, res, params) {
  await serveAudio(req, res, params.file || '')
}
