import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
export const DATA_DIR = resolve(ROOT, 'backend/data')
export const WORDS_DIR = resolve(ROOT, 'backend/words')
export const AUDIO_DIR = resolve(ROOT, 'backend/audio')
export const DIST_DIR = resolve(ROOT, 'frontend/dist')

const WRITE_DELAY = 300
const cache = new Map()
const timers = new Map()
const queues = new Map()

export function now() {
  return new Date().toISOString()
}

const DEFAULTS = {
  'familiar.json': () => ({ version: 1, updatedAt: now(), words: [] }),
  'settings.json': () => ({
    version: 1,
    updatedAt: now(),
    config: {
      level: '',
      mode: 'listenEnWriteBoth',
      strategy: 'newOnly',
      familiarOption: 'skip',
      accent: 'us',
      autoPlay: true,
      replayCount: 1,
      rate: 1,
      showIpa: false,
      targetCount: 20,
    },
  }),
  'progress.json': () => ({ version: 1, updatedAt: now(), levels: {} }),
  'history.json': () => ({ version: 1, updatedAt: now(), rounds: [] }),
  'mistakes.json': () => ({ version: 1, updatedAt: now(), words: [] }),
  'custom-words.json': () => ({ version: 1, updatedAt: now(), words: [] }),
}

function filePath(name) {
  return resolve(DATA_DIR, name)
}

async function writeAtomic(name, data) {
  const target = filePath(name)
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`
  await mkdir(DATA_DIR, { recursive: true })
  await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  await rename(tmp, target)
}

function enqueue(name, task) {
  const previous = queues.get(name) || Promise.resolve()
  const next = previous.then(task, task)
  queues.set(name, next)
  next.finally(() => {
    if (queues.get(name) === next) queues.delete(name)
  })
  return next
}

function flushOne(name) {
  const timer = timers.get(name)
  if (timer) {
    clearTimeout(timer)
    timers.delete(name)
  }
  const data = cache.get(name)
  if (!data) return Promise.resolve()
  return enqueue(name, () => writeAtomic(name, data))
}

export async function initStore() {
  await mkdir(DATA_DIR, { recursive: true })

  for (const [name, factory] of Object.entries(DEFAULTS)) {
    const target = filePath(name)
    try {
      const text = await readFile(target, 'utf8')
      cache.set(name, JSON.parse(text))
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
      const initial = factory()
      await writeAtomic(name, initial)
      cache.set(name, initial)
    }
  }
}

export function readJson(name) {
  const value = cache.get(name)
  return value === undefined ? null : structuredClone(value)
}

export function updateJson(name, updater, { touch = true } = {}) {
  const current = readJson(name)
  if (!current) throw new Error(`未知的数据文件: ${name}`)

  const next = updater(structuredClone(current)) ?? current
  if (touch) next.updatedAt = now()

  cache.set(name, next)
  clearTimeout(timers.get(name))
  timers.set(
    name,
    setTimeout(() => {
      timers.delete(name)
      flushOne(name).catch((error) => {
        console.error(`[store] 写入 ${name} 失败:`, error)
      })
    }, WRITE_DELAY),
  )

  return structuredClone(next)
}

export async function flushStore() {
  await Promise.all([...cache.keys()].map((name) => flushOne(name)))
}

export function dataFileMap() {
  return {
    familiar: 'familiar.json',
    settings: 'settings.json',
    progress: 'progress.json',
    history: 'history.json',
    mistakes: 'mistakes.json',
    customWords: 'custom-words.json',
  }
}
