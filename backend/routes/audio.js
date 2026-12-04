import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { AUDIO_DIR } from '../lib/store.js'
import { serveAudio } from '../lib/audio.js'
import { fail, ok } from '../lib/http.js'

const INDEX_FILE = resolve(AUDIO_DIR, 'index.json')

export async function audioIndex(req, res) {
  try {
    const text = await readFile(INDEX_FILE, 'utf8')
    ok(res, JSON.parse(text))
  } catch (error) {
    if (error?.code === 'ENOENT') {
      fail(res, 404, 'NOT_FOUND', 'backend/audio/index.json 不存在，请先放入音频资源')
      return
    }
    throw error
  }
}

export async function audioFile(req, res, params) {
  await serveAudio(req, res, params.file || '')
}
