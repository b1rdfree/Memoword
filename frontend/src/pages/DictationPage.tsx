import { useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AudioButton } from '../components/AudioButton'
import { MODE_LABELS, type Mode } from '../data/types'
import { useAppStore } from '../store/useAppStore'

function promptFor(mode: Mode, cn: string) {
  if (mode === 'listenEnWriteBoth') return '在纸上写英文单词和中文释义'
  if (mode === 'listenZhWriteEn') return '听中文释义，在纸上写英文单词'
  if (mode === 'readZhWriteEn') return `看中文写英文：${cn || '（无中文释义）'}`
  return '看英文写中文'
}

export function DictationPage() {
  const navigate = useNavigate()
  const round = useAppStore((state) => state.round)
  const settings = useAppStore((state) => state.settings)
  const audioIndex = useAppStore((state) => state.audioIndex)
  const setPosition = useAppStore((state) => state.setPosition)
  const goStage = useAppStore((state) => state.goStage)
  const [replayKey, setReplayKey] = useState(0)

  if (!round) {
    return (
      <section className="card">
        <h2>听写页</h2>
        <p className="muted">还没有进行中的轮次。请先到配置页开始背诵或听写。</p>
        <button className="btn btn-primary" type="button" onClick={() => navigate('/')}>
          去配置页
        </button>
      </section>
    )
  }

  const current = round.queue[round.position]
  if (!current) {
    return (
      <section className="card">
        <h2>本轮已结束</h2>
        <button className="btn btn-primary" type="button" onClick={() => navigate('/result')}>
          去录入结果
        </button>
      </section>
    )
  }

  const config = settings?.config
  const mode = round.mode
  const paths = audioIndex[current.word]
  const isListening = mode === 'listenEnWriteBoth' || mode === 'listenZhWriteEn'
  const audioPath =
    mode === 'listenZhWriteEn'
      ? paths?.zh
      : config?.accent === 'uk'
        ? paths?.uk || paths?.us
        : paths?.us || paths?.uk

  const previous = () => {
    setReplayKey((value) => value + 1)
    setPosition(round.position - 1)
  }

  const next = () => {
    if (round.position + 1 >= round.queue.length) {
      goStage('result')
      navigate('/result')
      return
    }
    setReplayKey((value) => value + 1)
    setPosition(round.position + 1)
  }

  return (
    <>
      <div className="page-title">
        <h2>听写 · 纸笔作答</h2>
        <small>
          {MODE_LABELS[mode]} · {round.position + 1} / {round.queue.length}
        </small>
      </div>

      <div className="progress-line">
        <div className="progress-track">
          <div
            className="progress-bar"
            style={{ width: `${((round.position + 1) / round.queue.length) * 100}%` }}
          />
        </div>
        <span className="muted">网页不输入答案</span>
      </div>

      <section className="card word-card">
        {isListening ? (
          <>
            <div className="word" style={{ fontSize: 'clamp(24px, 4vw, 36px)' }}>
              {mode === 'listenZhWriteEn' ? '请听中文释义' : '请听英文发音'}
            </div>
            <div key={replayKey} className="actions" style={{ justifyContent: 'center' }}>
              <AudioButton
                path={audioPath}
                label={mode === 'listenZhWriteEn' ? '播放中文' : '播放英文'}
                autoPlay={config?.autoPlay && replayKey === 0}
                rate={config?.rate}
              />
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setReplayKey((value) => value + 1)
                }}
              >
                <RotateCcw size={15} />
                重播
              </button>
            </div>
          </>
        ) : (
          <div className="word" style={{ fontSize: 'clamp(24px, 5vw, 42px)' }}>
            {mode === 'readZhWriteEn' ? current.cn || '（无中文释义）' : current.word}
          </div>
        )}
        <div className="cn">{promptFor(mode, current.cn || '')}</div>
      </section>

      <div className="actions">
        <button className="btn" type="button" disabled={round.position === 0} onClick={previous}>
          <ChevronLeft size={15} />
          上一题
        </button>
        <button className="btn btn-primary" type="button" onClick={next}>
          {round.position + 1 >= round.queue.length ? '完成听写，录入结果' : '下一题'}
          <ChevronRight size={15} />
        </button>
      </div>
    </>
  )
}
