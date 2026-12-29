import { api } from '../api/client'
import type { WordEntry, WordManifest } from './types'

let manifestPromise: Promise<WordManifest> | null = null
const wordsCache = new Map<string, Promise<WordEntry[]>>()

export function getManifest(): Promise<WordManifest> {
  if (!manifestPromise) {
    manifestPromise = api.getManifest().catch((error) => {
      manifestPromise = null
      throw error
    })
  }
  return manifestPromise
}

export function getWords(level: string): Promise<WordEntry[]> {
  if (level === 'custom') {
    return api.getCustomWords().then((doc) => doc.words)
  }

  const cached = wordsCache.get(level)
  if (cached) return cached

  const pending = api.getWords(level)
    .then((result) => result.words.filter((word) => !word.isPhrase))
    .catch((error) => {
      wordsCache.delete(level)
      throw error
    })

  wordsCache.set(level, pending)
  return pending
}

export function clearWordCache() {
  manifestPromise = null
  wordsCache.clear()
}
