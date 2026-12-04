import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { WORDS_DIR } from '../lib/store.js'
import { fail, ok } from '../lib/http.js'

const MANIFEST = resolve(WORDS_DIR, '_manifest.json')

function manifestPath(file) {
  let relative = String(file || '').replace(/^\/+/, '')
  if (relative.startsWith('words/')) relative = relative.slice('words/'.length)
  if (!relative || relative.includes('\0') || relative.includes('\\')) return null
  if (relative.split('/').some((part) => part === '..' || part === '.')) return null
  if (extname(relative) !== '.json') return null

  const full = resolve(WORDS_DIR, relative)
  if (full !== WORDS_DIR && !full.startsWith(`${WORDS_DIR}${sep}`)) return null
  return full
}

async function loadManifest() {
  try {
    const text = await readFile(MANIFEST, 'utf8')
    return JSON.parse(text)
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    throw error
  }
}

export async function listWords(req, res) {
  const manifest = await loadManifest()
  if (!manifest) {
    fail(res, 404, 'NOT_FOUND', 'backend/words/_manifest.json 不存在，请先放入词表资源')
    return
  }

  const levels = Object.entries(manifest.levels || {}).map(([key, value]) => ({
    key,
    name: value.label || key,
    count: value.count || 0,
    file: value.file || `words/${key}.json`,
  }))

  ok(res, {
    version: 1,
    generated: manifest.generated || null,
    sources: manifest.sources || [],
    levels,
  })
}

export async function getWordLevel(req, res, params) {
  let requested
  try {
    requested = decodeURIComponent(params.level || '')
  } catch {
    fail(res, 400, 'BAD_REQUEST', '级别参数无法解析')
    return
  }

  if (!requested || requested.includes('/') || requested.includes('\\') || requested.includes('..')) {
    fail(res, 400, 'BAD_REQUEST', '级别参数不合法')
    return
  }

  const manifest = await loadManifest()
  if (!manifest) {
    fail(res, 404, 'NOT_FOUND', 'backend/words/_manifest.json 不存在，请先放入词表资源')
    return
  }

  const entry = Object.entries(manifest.levels || {}).find(
    ([key, value]) => key === requested || value?.label === requested,
  )

  if (!entry) {
    fail(res, 404, 'NOT_FOUND', `词表级别不存在: ${requested}`)
    return
  }

  const [key, value] = entry
  const full = manifestPath(value.file)
  if (!full) {
    fail(res, 400, 'BAD_REQUEST', '词表文件路径不合法')
    return
  }

  let words
  try {
    const text = await readFile(full, 'utf8')
    words = JSON.parse(text)
  } catch (error) {
    if (error?.code === 'ENOENT') {
      fail(res, 404, 'NOT_FOUND', `词表文件不存在: ${value.file}`)
      return
    }
    throw error
  }

  if (!Array.isArray(words)) {
    fail(res, 500, 'INTERNAL_ERROR', '词表文件格式错误，应为 JSON 数组')
    return
  }

  ok(res, {
    level: key,
    name: value.label || key,
    total: words.length,
    words,
  })
}
