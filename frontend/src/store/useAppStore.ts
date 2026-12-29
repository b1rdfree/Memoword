import { create } from 'zustand'
import { api } from '../api/client'
import { buildQueue, makeRoundId, pickReplacement, shuffle, uniqueWords } from '../data/round'
import { clearWordCache, getWords } from '../data/wordRepository'
import type {
  AudioIndex,
  CustomWordsDoc,
  FamiliarDoc,
  HistoryDoc,
  HistoryRound,
  MistakesDoc,
  ProgressDoc,
  RoundItemResult,
  RoundState,
  Settings,
  SettingsDoc,
  WordEntry,
  WordManifest,
} from '../data/types'

type Theme = 'light' | 'dark'

interface MarkResult {
  replaced: boolean
  replacementWord?: string
}

interface AppState {
  manifest: WordManifest | null
  audioIndex: AudioIndex
  familiar: FamiliarDoc | null
  settings: SettingsDoc | null
  progress: ProgressDoc | null
  history: HistoryDoc | null
  mistakes: MistakesDoc | null
  customWords: CustomWordsDoc | null
  round: RoundState | null
  theme: Theme
  booted: boolean
  loading: boolean
  error: string | null

  bootstrap: () => Promise<void>
  setTheme: (theme: Theme) => void
  clearError: () => void
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  startRound: (stage: 'recite' | 'dictation') => Promise<void>
  startMistakeRound: () => Promise<boolean>
  startPaperBatch: (words: WordEntry[], label?: string) => void
  goStage: (stage: RoundState['stage']) => void
  setPosition: (position: number) => void
  markFamiliar: (word: string, fromRound: boolean, cn?: string) => Promise<MarkResult>
  removeFamiliar: (word: string) => Promise<void>
  batchRemoveFamiliar: (words: string[]) => Promise<void>
  undoLastMark: () => Promise<void>
  importFamiliar: (doc: FamiliarDoc) => Promise<void>
  saveCustomWords: (doc: CustomWordsDoc) => Promise<void>
  removeMistake: (word: string) => Promise<void>
  completeRound: (items: RoundItemResult[]) => Promise<void>
  cancelRound: () => void
}

let bootstrapPromise: Promise<void> | null = null

function isoNow() {
  return new Date().toISOString()
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function readTheme(): Theme {
  try {
    return localStorage.getItem('memoword-theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  manifest: null,
  audioIndex: {},
  familiar: null,
  settings: null,
  progress: null,
  history: null,
  mistakes: null,
  customWords: null,
  round: null,
  theme: readTheme(),
  booted: false,
  loading: false,
  error: null,

  async bootstrap() {
    if (bootstrapPromise) return bootstrapPromise
    if (get().booted && get().manifest) return

    set({ loading: true, error: null })
    bootstrapPromise = (async () => {
      try {
        const [manifest, audioIndex, familiar, settingsData, progress, history, mistakes, customWords] =
          await Promise.all([
            api.getManifest(),
            api.getAudioIndex().catch(() => ({})),
            api.getFamiliar(),
            api.getSettings(),
            api.getProgress(),
            api.getHistory(),
            api.getMistakes(),
            api.getCustomWords(),
          ])

        let settings = settingsData
        if (manifest && !settings.config.level && manifest.levels[0]) {
          settings = {
            ...settings,
            config: { ...settings.config, level: manifest.levels[0].key },
            updatedAt: isoNow(),
          }
          try {
            await api.putSettings(settings)
          } catch {
            // 写入失败不影响本次启动，下次启动会重新补默认值
          }
        }

        set({
          manifest,
          audioIndex,
          familiar,
          settings,
          progress,
          history,
          mistakes,
          customWords,
        })
      } catch (error) {
        set({ error: errorMessage(error) })
      } finally {
        set({ loading: false, booted: true })
        bootstrapPromise = null
      }
    })()

    return bootstrapPromise
  },

  setTheme(theme) {
    try {
      localStorage.setItem('memoword-theme', theme)
    } catch {
      // 隐私模式下忽略即可
    }
    set({ theme })
  },

  clearError() {
    set({ error: null })
  },

  async updateSettings(patch) {
    const current = get().settings
    if (!current) return

    const next: SettingsDoc = {
      ...current,
      config: { ...current.config, ...patch },
      updatedAt: isoNow(),
    }
    set({ settings: next })

    try {
      await api.putSettings(next)
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  async startRound(stage) {
    const { settings, manifest, familiar, progress, mistakes } = get()
    if (!settings || !manifest || !familiar) {
      set({ error: '数据尚未加载完成' })
      return
    }

    const level = settings.config.level
    if (!level) {
      set({ error: '请先在配置页选择一个词库级别' })
      return
    }

    set({ loading: true, error: null })
    try {
      const words = await getWords(level)
      const levelName =
        manifest.levels.find((item) => item.key === level)?.name ||
        (level === 'custom' ? '自定义' : level)

      const familiarSet = new Set(familiar.words.map((item) => item.word))
      const seenSet = new Set(progress?.levels?.[level]?.seen || [])
      const wrongSet = new Set(mistakes?.words.map((item) => item.word) || [])

      const { queue, warnings } = buildQueue({
        words,
        strategy: settings.config.strategy,
        familiarOption: settings.config.familiarOption,
        familiarSet,
        seenSet,
        wrongSet,
        targetCount: settings.config.targetCount,
      })

      if (queue.length === 0) {
        set({ error: '当前条件下没有可抽的词，请调整抽词策略或候选池' })
        return
      }

      const round: RoundState = {
        roundId: makeRoundId(),
        startedAt: isoNow(),
        level,
        levelName,
        mode: settings.config.mode,
        strategy: settings.config.strategy,
        familiarOption: settings.config.familiarOption,
        queue,
        seenWords: [],
        position: 0,
        stage,
        replacedCount: 0,
        warnings,
      }
      set({ round })
    } catch (error) {
      set({ error: errorMessage(error) })
    } finally {
      set({ loading: false })
    }
  },

  async startMistakeRound() {
    const { settings, manifest, mistakes } = get()
    if (!settings || !manifest) {
      set({ error: '数据尚未加载完成' })
      return false
    }

    const mistakeEntries = mistakes?.words || []
    if (mistakeEntries.length === 0) {
      set({ error: '错题本还是空的，先录几道错题再来重练' })
      return false
    }

    const level = settings.config.level || 'custom'
    set({ loading: true, error: null })
    try {
      const uniqueLevels = Array.from(
        new Set(mistakeEntries.map((item) => item.level).filter(Boolean)),
      )
      const dict = new Map<string, WordEntry>()
      await Promise.all(
        uniqueLevels.map(async (lvl) => {
          try {
            const list = await getWords(lvl)
            for (const entry of list) {
              if (!dict.has(entry.word)) dict.set(entry.word, entry)
            }
          } catch {
            // 某些自定义/已删级别可能读取失败，下面用错题记录兜底
          }
        }),
      )

      const queue = shuffle(
        uniqueWords(
          mistakeEntries.map((entry) => {
            const matched = dict.get(entry.word)
            return matched || { word: entry.word, cn: entry.cn || '', levels: [entry.level] }
          }),
        ),
      )

      if (queue.length === 0) {
        set({ error: '错题本中没有可重练的单词' })
        return false
      }

      set({
        round: {
          roundId: makeRoundId(),
          startedAt: isoNow(),
          level,
          levelName: `错题重练（${queue.length} 词）`,
          mode: settings.config.mode,
          strategy: 'wrongAndNew',
          familiarOption: settings.config.familiarOption,
          queue,
          seenWords: [],
          position: 0,
          stage: 'recite',
          replacedCount: 0,
          warnings: [`已汇总错题本共 ${queue.length} 词（跨级别自动去重）`],
        },
      })
      return true
    } catch (error) {
      set({ error: errorMessage(error) })
      return false
    } finally {
      set({ loading: false })
    }
  },

  startPaperBatch(words, label) {
    const settings = get().settings
    const source = uniqueWords(words)
    if (source.length === 0) {
      set({ error: '没有可录入的纸质批次单词' })
      return
    }

    const level = settings?.config.level || 'paper'
    set({
      round: {
        roundId: makeRoundId(),
        startedAt: isoNow(),
        level,
        levelName: label || '纸质批次',
        label: label || '纸质批次',
        source: 'paper',
        mode: settings?.config.mode || 'readZhWriteEn',
        strategy: settings?.config.strategy || 'randomAll',
        familiarOption: settings?.config.familiarOption || 'skip',
        queue: source,
        seenWords: [],
        position: 0,
        stage: 'result',
        replacedCount: 0,
        warnings: ['纸质批次：在纸上核对后逐题录入对/错'],
      },
    })
  },

  goStage(stage) {
    const round = get().round
    if (!round) return
    // 背诵结束后进入听写要从第 1 题重过这批词，不能沿用背诵页的最后一题进度
    const position = stage === 'dictation' ? 0 : round.position
    set({ round: { ...round, stage, position } })
  },

  setPosition(position) {
    const round = get().round
    if (!round) return
    const clamped = Math.max(0, Math.min(position, Math.max(0, round.queue.length - 1)))
    set({ round: { ...round, position: clamped } })
  },

  async markFamiliar(word, fromRound, cn) {
    const familiar = get().familiar
    if (!familiar) return { replaced: false }

    const existing = familiar.words.find((item) => item.word === word)
    const previousRecord = existing ? { ...existing } : undefined
    const round = get().round
    const queueMatch = round?.queue.find((item) => item.word === word)
    const level = round?.level || get().settings?.config.level || ''
    const resolvedCn = cn ?? queueMatch?.cn ?? existing?.cn ?? ''
    const markedAt = isoNow()

    const words = existing
      ? familiar.words.map((item) =>
          item.word === word
            ? {
                ...item,
                markCount: item.markCount + 1,
                markedAt,
                cn: resolvedCn || item.cn,
              }
            : item,
        )
      : [
          ...familiar.words,
          {
            word,
            level,
            cn: resolvedCn,
            markedAt,
            sourceRound: round?.roundId,
            markCount: 1,
            note: '',
          },
        ]

    const nextFamiliar: FamiliarDoc = { ...familiar, words, updatedAt: markedAt }
    set({ familiar: nextFamiliar })

    try {
      await api.putFamiliar(nextFamiliar)
    } catch (error) {
      set({ error: errorMessage(error) })
    }

    if (!fromRound || !round) return { replaced: false }

    const targetRoundId = round.roundId
    const targetLevel = round.level
    const sourceWords = get().manifest ? await getWords(targetLevel) : round.queue

    // 重新读取最新状态，避免异步加载期间用户切换/撤销造成覆盖
    const latestRound = get().round
    const latestFamiliar = get().familiar
    if (!latestRound || latestRound.roundId !== targetRoundId) return { replaced: false }

    const index = latestRound.queue.findIndex((item) => item.word === word)
    if (index < 0) return { replaced: false }

    const original = latestRound.queue[index]
    const queueWords = new Set(latestRound.queue.map((item) => item.word))
    const familiarSet = new Set((latestFamiliar?.words || words).map((item) => item.word))
    const roundSeenSet = new Set([...latestRound.seenWords, word])
    const progressSeenSet = new Set(get().progress?.levels?.[targetLevel]?.seen || [])
    const wrongSet = new Set(get().mistakes?.words.map((item) => item.word) || [])

    const replacement = pickReplacement({
      words: sourceWords,
      queueWords,
      familiarSet,
      roundSeenSet,
      strategy: latestRound.strategy,
      familiarOption: latestRound.familiarOption,
      progressSeenSet,
      wrongSet,
    })

    const queue = [...latestRound.queue]
    const warnings = [...latestRound.warnings]
    let nextPosition = latestRound.position

    if (replacement) {
      queue[index] = replacement
    } else {
      queue.splice(index, 1)
      nextPosition = Math.min(latestRound.position, Math.max(0, queue.length - 1))
      warnings.push('本级别已无词可补，本轮减 1')
    }

    set({
      round: {
        ...latestRound,
        queue,
        position: nextPosition,
        seenWords: [...roundSeenSet],
        replacedCount: latestRound.replacedCount + (replacement ? 1 : 0),
        warnings,
        lastMark: {
          word,
          original,
          index,
          level: targetLevel,
          replacement: replacement?.word,
          wasAlreadyFamiliar: Boolean(existing),
          previousRecord,
          at: Date.now(),
        },
      },
    })

    return { replaced: Boolean(replacement), replacementWord: replacement?.word }
  },

  async removeFamiliar(word) {
    const familiar = get().familiar
    if (!familiar) return

    const next: FamiliarDoc = {
      ...familiar,
      words: familiar.words.filter((item) => item.word !== word),
      updatedAt: isoNow(),
    }
    set({ familiar: next })

    try {
      await api.putFamiliar(next)
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  async batchRemoveFamiliar(words) {
    const familiar = get().familiar
    if (!familiar) return

    const targets = new Set(words)
    const next: FamiliarDoc = {
      ...familiar,
      words: familiar.words.filter((item) => !targets.has(item.word)),
      updatedAt: isoNow(),
    }
    set({ familiar: next })

    try {
      await api.putFamiliar(next)
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  async undoLastMark() {
    const { round, familiar } = get()
    if (!round?.lastMark || !familiar) return
    if (Date.now() - round.lastMark.at > 10_000) return

    const { word, original, index, replacement, wasAlreadyFamiliar, previousRecord } = round.lastMark
    const queue = replacement ? round.queue.filter((item) => item.word !== replacement) : [...round.queue]
    const clampedIndex = Math.max(0, Math.min(index, queue.length))
    const restored = [...queue.slice(0, clampedIndex), original, ...queue.slice(clampedIndex)]

    const words =
      wasAlreadyFamiliar && previousRecord
        ? familiar.words.some((item) => item.word === word)
          ? familiar.words.map((item) => (item.word === word ? previousRecord : item))
          : [...familiar.words, previousRecord]
        : familiar.words.filter((item) => item.word !== word)

    const nextFamiliar: FamiliarDoc = {
      ...familiar,
      words,
      updatedAt: isoNow(),
    }

    set({
      familiar: nextFamiliar,
      round: {
        ...round,
        queue: restored,
        position: clampedIndex,
        seenWords: round.seenWords.filter((item) => item !== word),
        replacedCount: Math.max(0, round.replacedCount - (replacement ? 1 : 0)),
        lastMark: undefined,
      },
    })

    try {
      await api.putFamiliar(nextFamiliar)
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  async importFamiliar(doc) {
    if (!doc || !Array.isArray(doc.words)) {
      set({ error: '导入文件格式错误：缺少 words 数组' })
      return
    }

    const next: FamiliarDoc = { ...doc, updatedAt: isoNow() }
    set({ familiar: next })

    try {
      await api.putFamiliar(next)
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  async saveCustomWords(doc) {
    const next: CustomWordsDoc = { ...doc, updatedAt: isoNow() }
    set({ customWords: next })
    clearWordCache()

    try {
      await api.putCustomWords(next)
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  async removeMistake(word) {
    const mistakes = get().mistakes
    if (!mistakes) return
    const next: MistakesDoc = {
      ...mistakes,
      updatedAt: isoNow(),
      words: mistakes.words.filter((item) => item.word !== word),
    }
    set({ mistakes: next })

    try {
      await api.putMistakes(next)
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  async completeRound(items) {
    const round = get().round
    if (!round) return

    const finishedAt = isoNow()
    const level = round.level
    const total = round.queue.length
    const isDual = round.mode === 'listenEnWriteBoth'

    const gradedItems = items.filter((item) =>
      isDual
        ? typeof item.correctEn === 'boolean' || typeof item.correctCn === 'boolean'
        : typeof item.correct === 'boolean',
    )
    const answered = gradedItems.length
    const correct = isDual
      ? gradedItems.filter((item) => item.correctEn === true && item.correctCn === true).length
      : gradedItems.filter((item) => item.correct === true).length
    const itemTotal = isDual
      ? gradedItems.reduce(
          (sum, item) =>
            sum +
            (typeof item.correctEn === 'boolean' ? 1 : 0) +
            (typeof item.correctCn === 'boolean' ? 1 : 0),
          0,
        )
      : answered
    const itemCorrect = isDual
      ? gradedItems.reduce(
          (sum, item) => sum + (item.correctEn === true ? 1 : 0) + (item.correctCn === true ? 1 : 0),
          0,
        )
      : correct

    const historyRound: HistoryRound = {
      roundId: round.roundId,
      startedAt: round.startedAt,
      finishedAt,
      level,
      mode: round.mode,
      label: round.label,
      source: round.source || 'screen',
      total,
      answered,
      correct,
      itemTotal,
      itemCorrect,
      replacedCount: round.replacedCount,
      items: gradedItems,
    }

    const progress = get().progress
    const nextProgress: ProgressDoc = progress
      ? {
          ...progress,
          updatedAt: finishedAt,
          levels: {
            ...progress.levels,
            [level]: {
              seen: Array.from(
                new Set([...(progress.levels?.[level]?.seen || []), ...round.queue.map((item) => item.word)]),
              ),
              lastAt: finishedAt,
            },
          },
        }
      : { version: 1, updatedAt: finishedAt, levels: { [level]: { seen: [], lastAt: finishedAt } } }

    const wordMap = new Map(round.queue.map((entry) => [entry.word, entry]))
    const mistakes = get().mistakes
    const nextMistakes: MistakesDoc = {
      ...(mistakes || { version: 1, updatedAt: finishedAt, words: [] }),
      updatedAt: finishedAt,
      words: [...(mistakes?.words || [])],
    }
    for (const item of gradedItems) {
      const hasWrong = isDual
        ? item.correctEn === false || item.correctCn === false
        : item.correct === false
      if (!hasWrong) continue
      const wrongParts = isDual
        ? [item.correctEn === false ? '英文' : '', item.correctCn === false ? '中文' : '']
            .filter(Boolean)
            .join('、')
        : ''
      const note = [wrongParts, item.note || ''].filter(Boolean).join('：')
      const entryCn = wordMap.get(item.word)?.cn || ''
      const existingIndex = nextMistakes.words.findIndex((entry) => entry.word === item.word)
      if (existingIndex >= 0) {
        const existing = nextMistakes.words[existingIndex]
        nextMistakes.words[existingIndex] = {
          ...existing,
          cn: entryCn || existing.cn,
          wrongCount: existing.wrongCount + 1,
          lastAt: finishedAt,
          note: note || existing.note,
        }
      } else {
        nextMistakes.words.push({
          word: item.word,
          level,
          cn: entryCn,
          wrongCount: 1,
          lastAt: finishedAt,
          note,
        })
      }
    }

    const history = get().history
    const nextHistory: HistoryDoc = {
      ...(history || { version: 1, updatedAt: finishedAt, rounds: [] }),
      updatedAt: finishedAt,
      rounds: [...(history?.rounds || []), historyRound],
    }

    set({
      progress: nextProgress,
      mistakes: nextMistakes,
      history: nextHistory,
      round: null,
    })

    try {
      await Promise.all([
        api.putProgress(nextProgress),
        api.putMistakes(nextMistakes),
        api.postHistory(historyRound),
      ])
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  cancelRound() {
    set({ round: null })
  },
}))
