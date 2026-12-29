import { useCallback, useEffect, useState } from 'react'
import { Toast } from 'antd-mobile'
import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AudioButton } from '../components/AudioButton'
import { MODE_LABELS, type Mode } from '../data/types'
import { useAppStore } from '../store/useAppStore'

function promptFor(mode: Mode) {
  if (mode === 'listenEnWriteBoth') return '在纸上写英文单词和中文释义'
  if (mode === 'listenZhWriteEn') return '听中文释义，在纸上写英文单词'
  if (mode === 'readZhWriteEn') return '看中文释义，在纸上写英文单词'
  return '看英文单词，在纸上写中文释义'
}

export function DictationPage() {
  const navigate = useNavigate()
  const round = useAppStore((state) => state.round)
  const settings = useAppStore((state) => state.settings)
  const familiar = useAppStore((state) => state.familiar)
  const audioIndex = useAppStore((state) => state.audioIndex)
  const setPosition = useAppStore((state) => state.setPosition)
  const markFamiliar = useAppStore((state) => state.markFamiliar)
  const goStage = useAppStore((state) => state.goStage)
  const [playSignal, setPlaySignal] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)

  const current = round?.queue[round.position]
  const mode = round?.mode
  const isListening = mode === 'listenEnWriteBoth' || mode === 'listenZhWriteEn'

  useEffect(() => {
    setPlaySignal(0)
    setShowAnswer(false)
  }, [round?.roundId, round?.position])

  const previous = useCallback(() => {
    if (!round || round.position === 0) return
    setPosition(round.position - 1)
  }, [round, setPosition])

  const next = useCallback(() => {
    if (!round) return
    if (round.position + 1 >= round.queue.length) {
      goStage('result')
      navigate('/result')
      return
    }
    setPosition(round.position + 1)
  }, [round, goStage, navigate, setPosition])

  const replay = useCallback(() => {
    if (!isListening) return
    setPlaySignal((value) => value + 1)
  }, [isListening])

  useEffect(() => {
    if (!round || !current) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        previous()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        next()
      } else if (event.code === 'Space' && isListening) {
        event.preventDefault()
        replay()
      } else if (event.key.toLowerCase() === 'a') {
        event.preventDefault()
        setShowAnswer((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [round, current, previous, next, replay, isListening])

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

  if (!current || !mode) {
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
  const paths = audioIndex[current.word]
  const isFamiliar = Boolean(familiar?.words.some((item) => item.word === current.word))
  const audioPath =
    mode === 'listenZhWriteEn'
      ? paths?.zh
      : config?.accent === 'uk'
        ? paths?.uk || paths?.us
        : paths?.us || paths?.uk
  const ipa = config?.accent === 'uk' ? current.ipaUk : current.ipaUs

  const handleMarkFamiliar = async () => {
    await markFamiliar(current.word, false, current.cn)
    Toast.show({ content: `${current.word} 已标为已熟悉（下一轮生效）` })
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
            {mode === 'listenEnWriteBoth' && config?.showIpa && ipa && (
              <div className="ipa">/{ipa.replace(/^\/+|\/+$/g, '')}/</div>
            )}
            <div className="actions" style={{ justifyContent: 'center' }}>
              <AudioButton
                key={`${round.roundId}-${round.position}-${current.word}`}
                path={audioPath}
                label={mode === 'listenZhWriteEn' ? '播放中文' : '播放英文'}
                autoPlay={Boolean(config?.autoPlay)}
                replayCount={config?.replayCount ?? 1}
                playSignal={playSignal}
                rate={config?.rate}
              />
              <button className="btn" type="button" onClick={replay}>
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
        <div className="cn">{promptFor(mode)}</div>

        {showAnswer && (
          <div className="answer-peek">
            <b>{current.word}</b>
            {ipa && <span className="muted"> /{ipa.replace(/^\/+|\/+$/g, '')}/</span>}
            {current.cn && <div className="muted">{current.cn}</div>}
          </div>
        )}

        <div className="actions" style={{ justifyContent: 'center' }}>
          <button className="btn" type="button" onClick={() => setShowAnswer((value) => !value)}>
            {showAnswer ? <EyeOff size={15} /> : <Eye size={15} />}
            {showAnswer ? '隐藏答案' : '显示答案'}
          </button>
          <button
            className={isFamiliar ? 'btn' : 'btn btn-danger'}
            type="button"
            disabled={isFamiliar}
            onClick={() => void handleMarkFamiliar()}
          >
            <Check size={15} />
            {isFamiliar ? '已熟悉' : '标为已熟悉'}
          </button>
        </div>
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
      <div className="hint">快捷键：← 上一题 · → 下一题 · 空格 重播（听力模式） · A 显示/隐藏答案</div>
    </>
  )
}
