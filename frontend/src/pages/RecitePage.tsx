import { useCallback, useEffect, useState } from 'react'
import { Toast } from 'antd-mobile'
import { Check, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { WordCard } from '../components/WordCard'
import { useAppStore } from '../store/useAppStore'

export function RecitePage() {
  const navigate = useNavigate()
  const round = useAppStore((state) => state.round)
  const settings = useAppStore((state) => state.settings)
  const audioIndex = useAppStore((state) => state.audioIndex)
  const setPosition = useAppStore((state) => state.setPosition)
  const markFamiliar = useAppStore((state) => state.markFamiliar)
  const undoLastMark = useAppStore((state) => state.undoLastMark)
  const goStage = useAppStore((state) => state.goStage)
  const [undoVisible, setUndoVisible] = useState(false)
  const [playSignal, setPlaySignal] = useState(0)

  const lastMarkAt = round?.lastMark?.at
  const current = round?.queue[round.position]

  useEffect(() => {
    setPlaySignal(0)
  }, [round?.roundId, round?.position, current?.word])

  useEffect(() => {
    if (!lastMarkAt) {
      setUndoVisible(false)
      return
    }
    const remaining = 10_000 - (Date.now() - lastMarkAt)
    if (remaining <= 0) {
      setUndoVisible(false)
      return
    }
    setUndoVisible(true)
    const timer = window.setTimeout(() => setUndoVisible(false), remaining)
    return () => window.clearTimeout(timer)
  }, [lastMarkAt])

  const next = useCallback(() => {
    if (!round) return
    if (round.position + 1 >= round.queue.length) {
      goStage('dictation')
      navigate('/dictation')
      return
    }
    setPosition(round.position + 1)
  }, [round, goStage, navigate, setPosition])

  const previous = useCallback(() => {
    if (!round || round.position === 0) return
    setPosition(round.position - 1)
  }, [round, setPosition])

  const mark = useCallback(async () => {
    if (!current) return
    const result = await markFamiliar(current.word, true, current.cn)
    if (result.replaced && result.replacementWord) {
      Toast.show({ content: `${current.word} 已熟悉 → 原位补入 ${result.replacementWord}` })
    } else {
      Toast.show({ content: `${current.word} 已熟悉，本级别已无词可补，本轮减 1` })
    }
  }, [current, markFamiliar])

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
      } else if (event.code === 'Space') {
        event.preventDefault()
        setPlaySignal((value) => value + 1)
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        void mark()
      } else if (event.key.toLowerCase() === 'z' && undoVisible) {
        event.preventDefault()
        void undoLastMark()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [round, current, previous, next, mark, undoVisible, undoLastMark])

  if (!round) {
    return (
      <section className="card">
        <h2>背诵页</h2>
        <p className="muted">还没有开始一轮背诵。请先在配置页选择词库并点击「开始背诵」。</p>
        <button className="btn btn-primary" type="button" onClick={() => navigate('/')}>
          去配置页
        </button>
      </section>
    )
  }

  if (!current) {
    return (
      <section className="card">
        <h2>本轮已结束</h2>
        <button className="btn btn-primary" type="button" onClick={() => navigate('/dictation')}>
          进入听写
        </button>
      </section>
    )
  }

  const config = settings?.config
  const paths = audioIndex[current.word]
  const isReplacement = round.lastMark?.replacement === current.word
  const progress = round.queue.length ? ((round.position + 1) / round.queue.length) * 100 : 0

  return (
    <>
      <div className="page-title">
        <h2>背诵 · 先看词再听音</h2>
        <small>
          {round.position + 1} / {round.queue.length} · {round.levelName}
        </small>
      </div>

      <div className="progress-line">
        <div className="progress-track">
          <div className="progress-bar" style={{ width: `${progress}%` }} />
        </div>
        <span className="muted">已补位 {round.replacedCount} 次</span>
      </div>

      {isReplacement && <div className="hint" style={{ marginBottom: 10 }}>＋ 新补入</div>}

      <WordCard
        key={`${round.roundId}-${round.position}-${current.word}`}
        word={current}
        accent={config?.accent}
        showIpa={config?.showIpa}
        paths={paths}
        autoPlay={Boolean(config?.autoPlay)}
        replayCount={config?.replayCount ?? 1}
        rate={config?.rate}
        playSignal={playSignal}
      >
        <div className="actions" style={{ justifyContent: 'center' }}>
          <button className="btn btn-danger" type="button" onClick={() => void mark()}>
            <Check size={15} />
            已熟悉
          </button>
          {undoVisible && (
            <button className="btn" type="button" onClick={() => void undoLastMark()}>
              <RotateCcw size={15} />
              撤销（10 秒）
            </button>
          )}
        </div>
      </WordCard>

      {round.warnings.length > 0 && (
        <div className="hint" style={{ marginTop: 10 }}>
          {round.warnings[round.warnings.length - 1]}
        </div>
      )}

      <div className="actions">
        <button className="btn" type="button" disabled={round.position === 0} onClick={previous}>
          <ChevronLeft size={15} />
          上一词
        </button>
        <button className="btn btn-primary" type="button" onClick={next}>
          {round.position + 1 >= round.queue.length ? '进入听写' : '下一词'}
          <ChevronRight size={15} />
        </button>
      </div>
      <div className="hint">快捷键：← 上一词 · → 下一词 · 空格 重播 · F 设为已熟悉 · Z 撤销</div>
    </>
  )
}
