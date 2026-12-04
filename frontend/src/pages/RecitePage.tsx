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

  const current = round.queue[round.position]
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
  const canUndo = round.lastMark && Date.now() - round.lastMark.at <= 10_000
  const progress = round.queue.length ? ((round.position + 1) / round.queue.length) * 100 : 0

  const next = () => {
    if (round.position + 1 >= round.queue.length) {
      goStage('dictation')
      navigate('/dictation')
      return
    }
    setPosition(round.position + 1)
  }

  const previous = () => setPosition(round.position - 1)

  const mark = async () => {
    await markFamiliar(current.word, true)
    Toast.show({ content: '已加入已熟悉词库，并原位补 1 词' })
  }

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

      <WordCard word={current} accent={config?.accent} showIpa={config?.showIpa} paths={paths}>
        <div className="actions" style={{ justifyContent: 'center' }}>
          <button className="btn btn-danger" type="button" onClick={() => void mark()}>
            <Check size={15} />
            已熟悉
          </button>
          {canUndo && (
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
          下一词
          <ChevronRight size={15} />
        </button>
      </div>
    </>
  )
}
