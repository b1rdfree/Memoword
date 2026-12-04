import type { ReactNode } from 'react'
import type { WordEntry } from '../data/types'
import { AudioButton } from './AudioButton'

interface WordCardProps {
  word: WordEntry
  accent?: 'us' | 'uk'
  showIpa?: boolean
  paths?: { us?: string; uk?: string; zh?: string }
  children?: ReactNode
}

export function WordCard({ word, accent = 'us', showIpa = false, paths, children }: WordCardProps) {
  const ipa = accent === 'uk' ? word.ipaUk : word.ipaUs

  return (
    <div className="card word-card">
      <div className="word">{word.word}</div>
      {showIpa && ipa && <div className="ipa">/{ipa.replace(/^\/+|\/+$/g, '')}/</div>}
      {word.cn && <div className="cn">{word.cn}</div>}
      {word.en && <div className="en">{word.en}</div>}
      <div className="actions" style={{ justifyContent: 'center' }}>
        <AudioButton path={paths?.us} label="美音" />
        <AudioButton path={paths?.uk} label="英音" />
        <AudioButton path={paths?.zh} label="中文释义" />
      </div>
      {children}
    </div>
  )
}
