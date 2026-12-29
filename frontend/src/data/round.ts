import type { FamiliarOption, Strategy, WordEntry } from './types'

export function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function uniqueWords(words: WordEntry[]): WordEntry[] {
  const seen = new Set<string>()
  return words.filter((item) => {
    if (!item.word || seen.has(item.word)) return false
    seen.add(item.word)
    return true
  })
}

interface BuildQueueOptions {
  words: WordEntry[]
  strategy: Strategy
  familiarOption: FamiliarOption
  familiarSet: Set<string>
  seenSet: Set<string>
  wrongSet: Set<string>
  targetCount: number
}

export function buildQueue(options: BuildQueueOptions): { queue: WordEntry[]; warnings: string[] } {
  const { words, strategy, familiarOption, familiarSet, seenSet, wrongSet, targetCount } = options
  const source = uniqueWords(words)
  const warnings: string[] = []

  let pool: WordEntry[]
  if (familiarOption === 'onlyFamiliar') {
    pool = source.filter((item) => familiarSet.has(item.word))
  } else if (familiarOption === 'skip') {
    pool = source.filter((item) => !familiarSet.has(item.word))
  } else {
    pool = source
  }

  if (familiarOption !== 'onlyFamiliar') {
    if (strategy === 'newOnly') {
      pool = pool.filter((item) => !seenSet.has(item.word))
    } else if (strategy === 'wrongAndNew') {
      pool = pool.filter((item) => wrongSet.has(item.word) || !seenSet.has(item.word))
    }
  }

  const queue = shuffle(pool).slice(0, Math.max(0, targetCount))

  if (queue.length < targetCount) {
    warnings.push(`候选词只有 ${queue.length} 个，本轮按实际数量出题，不用重复词凑数`)
  }
  if (pool.length === 0 && familiarOption === 'onlyFamiliar') {
    warnings.push('当前级别还没有已熟悉词，请切换候选池或先去背诵页标记')
  }

  return { queue, warnings }
}

interface ReplacementOptions {
  words: WordEntry[]
  queueWords: Set<string>
  familiarSet: Set<string>
  roundSeenSet: Set<string>
  strategy?: Strategy
  familiarOption?: FamiliarOption
  progressSeenSet?: Set<string>
  wrongSet?: Set<string>
}

export function pickReplacement(options: ReplacementOptions): WordEntry | null {
  const {
    words,
    queueWords,
    familiarSet,
    roundSeenSet,
    strategy = 'randomAll',
    familiarOption = 'skip',
    progressSeenSet = new Set<string>(),
    wrongSet = new Set<string>(),
  } = options
  const source = uniqueWords(words)

  const eligibleBase = source.filter((item) => {
    if (queueWords.has(item.word) || roundSeenSet.has(item.word)) return false
    if (familiarOption === 'onlyFamiliar') return familiarSet.has(item.word)
    if (familiarOption === 'skip') return !familiarSet.has(item.word)
    return true
  })

  const tier1 = eligibleBase.filter((item) => {
    if (familiarOption === 'onlyFamiliar') return true
    if (strategy === 'newOnly') return !progressSeenSet.has(item.word)
    if (strategy === 'wrongAndNew') return wrongSet.has(item.word) || !progressSeenSet.has(item.word)
    return true
  })

  const tiers = [tier1, eligibleBase]

  for (const tier of tiers) {
    if (tier.length > 0) return tier[Math.floor(Math.random() * tier.length)]
  }
  return null
}

export function makeRoundId(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`
}
