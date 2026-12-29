export type Mode = 'listenEnWriteBoth' | 'listenZhWriteEn' | 'readZhWriteEn' | 'readEnWriteZh'
export type Strategy = 'newOnly' | 'wrongAndNew' | 'randomAll'
export type FamiliarOption = 'skip' | 'include' | 'onlyFamiliar'
export type Accent = 'us' | 'uk'

export interface WordEntry {
  word: string
  ipaUk?: string
  ipaUs?: string
  cn?: string
  en?: string
  pos?: string
  collins?: number
  oxford?: boolean
  bnc?: number
  frq?: number
  exchange?: string
  levels?: string[]
  isPhrase?: boolean
  unit?: string
}

export interface WordLevel {
  key: string
  name: string
  count: number
  file: string
}

export interface WordManifest {
  version: number
  generated?: string | null
  sources?: Array<{ name: string; license?: string; url?: string }>
  levels: WordLevel[]
}

export interface AudioPaths {
  us?: string
  uk?: string
  zh?: string
}

export type AudioIndex = Record<string, AudioPaths>

export interface FamiliarWord {
  word: string
  level: string
  cn?: string
  markedAt: string
  sourceRound?: string
  markCount: number
  note?: string
}

export interface FamiliarDoc {
  version: number
  updatedAt: string
  words: FamiliarWord[]
}

export interface Settings {
  level: string
  mode: Mode
  strategy: Strategy
  familiarOption: FamiliarOption
  accent: Accent
  autoPlay: boolean
  replayCount: number
  rate: number
  showIpa: boolean
  targetCount: number
}

export interface SettingsDoc {
  version: number
  updatedAt: string
  config: Settings
}

export interface LevelProgress {
  seen: string[]
  lastAt?: string
}

export interface ProgressDoc {
  version: number
  updatedAt: string
  levels: Record<string, LevelProgress>
}

export interface RoundItemResult {
  word: string
  correct: boolean
  correctEn?: boolean
  correctCn?: boolean
  note?: string
}

export interface HistoryRound {
  roundId: string
  startedAt: string
  finishedAt?: string
  level: string
  mode: Mode
  label?: string
  source?: 'screen' | 'paper'
  total: number
  answered: number
  correct: number
  itemTotal?: number
  itemCorrect?: number
  replacedCount?: number
  items: RoundItemResult[]
}

export interface HistoryDoc {
  version: number
  updatedAt: string
  rounds: HistoryRound[]
}

export interface MistakeWord {
  word: string
  level: string
  cn?: string
  wrongCount: number
  lastAt: string
  note?: string
}

export interface MistakesDoc {
  version: number
  updatedAt: string
  words: MistakeWord[]
}

export interface CustomWordsDoc {
  version: number
  updatedAt: string
  words: WordEntry[]
}

export interface MarkUndo {
  word: string
  original: WordEntry
  index: number
  level: string
  replacement?: string
  wasAlreadyFamiliar?: boolean
  previousRecord?: FamiliarWord
  at: number
}

export interface RoundState {
  roundId: string
  startedAt: string
  level: string
  levelName: string
  label?: string
  source?: 'screen' | 'paper'
  mode: Mode
  strategy: Strategy
  familiarOption: FamiliarOption
  queue: WordEntry[]
  seenWords: string[]
  position: number
  stage: 'recite' | 'dictation' | 'result'
  replacedCount: number
  warnings: string[]
  lastMark?: MarkUndo
}

export interface ApiEnvelope<T> {
  ok: boolean
  data?: T
  error?: { code: string; message: string }
}

export const MODE_LABELS: Record<Mode, string> = {
  listenEnWriteBoth: '🔊 听英写英和中',
  listenZhWriteEn: '🔊 听中写英',
  readZhWriteEn: '中　看中写英',
  readEnWriteZh: 'A　看英写中',
}

export const STRATEGY_LABELS: Record<Strategy, string> = {
  newOnly: '① 只抽新词',
  wrongAndNew: '② 错词 + 新词',
  randomAll: '③ 全量随机',
}

export const FAMILIAR_LABELS: Record<FamiliarOption, string> = {
  skip: '跳过已熟悉词（默认）',
  include: '已熟悉词也参与抽词',
  onlyFamiliar: '只抽已熟悉词（复习用）',
}

export const LEVEL_LABELS: Record<string, string> = {
  primary: '小学',
  junior: '初中',
  senior: '高中',
  cet4: '四级',
  cet6: '六级',
  tem4: '专四',
  tem8: '专八',
  ky: '考研',
  ielts: '雅思',
  toefl: '托福',
  gre: 'GRE',
  custom: '自定义',
}
