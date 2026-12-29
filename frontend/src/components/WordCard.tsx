import type { ReactNode } from 'react'
import type { WordEntry } from '../data/types'
import { AudioButton } from './AudioButton'

interface WordCardProps {
  word: WordEntry
  accent?: 'us' | 'uk'
  showIpa?: boolean
  paths?: { us?: string; uk?: string; zh?: string }
  autoPlay?: boolean
  replayCount?: number
  rate?: number
  playSignal?: number
  children?: ReactNode
}

export function WordCard({
  word,
  accent = 'us',
  showIpa = false,
  paths,
  autoPlay = false,
  replayCount = 1,
  rate,
  playSignal = 0,
  children,
}: WordCardProps) {
  const ipa = accent === 'uk' ? word.ipaUk : word.ipaUs
  const autoTarget = accent === 'uk' ? (paths?.uk ? 'uk' : 'us') : paths?.us ? 'us' : 'uk'

  return (
    <div className="card word-card">
      <div className="word">{word.word}</div>
      {showIpa && ipa && <div className="ipa">/{ipa.replace(/^\/+|\/+$/g, '')}/</div>}
      {word.cn && <div className="cn">{word.cn}</div>}
      <div className="actions" style={{ justifyContent: 'center' }}>
        <AudioButton
          path={paths?.us}
          label="美音"
          autoPlay={autoPlay && autoTarget === 'us'}
          replayCount={replayCount}
          rate={rate}
          playSignal={autoTarget === 'us' ? playSignal : 0}
        />
        <AudioButton
          path={paths?.uk}
          label="英音"
          autoPlay={autoPlay && autoTarget === 'uk'}
          replayCount={replayCount}
          rate={rate}
          playSignal={autoTarget === 'uk' ? playSignal : 0}
        />
        <AudioButton path={paths?.zh} label="中文释义" rate={rate} />
      </div>
      {children}
    </div>
  )
}
