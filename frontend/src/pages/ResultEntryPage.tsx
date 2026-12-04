import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Mode, RoundItemResult } from '../data/types'
import { useAppStore } from '../store/useAppStore'

interface Answer {
  correct?: boolean
  correctEn?: boolean
  correctCn?: boolean
  note?: string
}

type Judgement = 'right' | 'wrong' | 'unset'

function toJudgement(value: boolean | undefined): Judgement {
  if (value === true) return 'right'
  if (value === false) return 'wrong'
  return 'unset'
}

function Segmented({
  value,
  onChange,
}: {
  value: Judgement
  onChange: (value: Judgement) => void
}) {
  return (
    <div className="segmented">
      <button
        type="button"
        className={value === 'right' ? 'active' : ''}
        onClick={() => onChange('right')}
      >
        对
      </button>
      <button
        type="button"
        className={value === 'wrong' ? 'active' : ''}
        onClick={() => onChange('wrong')}
      >
        错
      </button>
      <button
        type="button"
        className={value === 'unset' ? 'active' : ''}
        onClick={() => onChange('unset')}
      >
        未录入
      </button>
    </div>
  )
}

function buildAnswers(roundId: string, words: string[]): Record<string, Answer> {
  const initial: Record<string, Answer> = {}
  void roundId
  for (const word of words) initial[word] = {}
  return initial
}

export function ResultEntryPage() {
  const navigate = useNavigate()
  const round = useAppStore((state) => state.round)
  const completeRound = useAppStore((state) => state.completeRound)
  const markFamiliar = useAppStore((state) => state.markFamiliar)
  const [answers, setAnswers] = useState<Record<string, Answer>>({})

  useEffect(() => {
    if (!round) return
    setAnswers(buildAnswers(round.roundId, round.queue.map((item) => item.word)))
  }, [round?.roundId])

  if (!round) {
    return (
      <section className="card">
        <h2>结果录入页</h2>
        <p className="muted">没有进行中的轮次，无法录入结果。</p>
        <button className="btn btn-primary" type="button" onClick={() => navigate('/')}>
          去配置页
        </button>
      </section>
    )
  }

  const mode: Mode = round.mode
  const isDual = mode === 'listenEnWriteBoth'

  const setAnswer = (word: string, patch: Partial<Answer>) => {
    setAnswers((current) => ({ ...current, [word]: { ...current[word], ...patch } }))
  }

  const markAllCorrect = () => {
    setAnswers(
      Object.fromEntries(
        round.queue.map((entry) => [
          entry.word,
          isDual ? { correctEn: true, correctCn: true } : { correct: true },
        ]),
      ),
    )
  }

  const save = async () => {
    const items: RoundItemResult[] = round.queue.map((entry) => {
      const answer = answers[entry.word] || {}
      const correct = isDual
        ? answer.correctEn === true && answer.correctCn === true
        : answer.correct === true
      return {
        word: entry.word,
        correct,
        correctEn: answer.correctEn,
        correctCn: answer.correctCn,
        note: answer.note || '',
      }
    })
    await completeRound(items)
    navigate('/stats')
  }

  return (
    <>
      <div className="page-title">
        <h2>结果录入</h2>
        <small>机器不判分，只记录你核对后的结果</small>
      </div>

      <section className="card">
        <div className="actions" style={{ marginTop: 0, marginBottom: 8 }}>
          <button className="btn" type="button" onClick={markAllCorrect}>
            全部标记对
          </button>
          {round.source === 'paper' && (
            <span className="hint">纸质批次：{round.label || round.levelName}</span>
          )}
        </div>

        {round.queue.map((entry, index) => {
          const answer = answers[entry.word] || {}
          return (
            <div className="answer-item" key={entry.word}>
              <div>
                <b>
                  {index + 1}. {entry.word}
                </b>
                <div className="muted">{entry.cn || entry.en || ''}</div>
                <input
                  type="text"
                  placeholder="错因备注（可选，不是答案）"
                  value={answer.note || ''}
                  onChange={(event) => setAnswer(entry.word, { note: event.target.value })}
                />
                <button
                  className="btn btn-danger"
                  type="button"
                  style={{ marginTop: 6 }}
                  onClick={() => void markFamiliar(entry.word, false)}
                >
                  标为已熟悉
                </button>
              </div>
              <div className="row" style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
                {isDual ? (
                  <>
                    <div className="row">
                      <span className="muted">英文</span>
                      <Segmented
                        value={toJudgement(answer.correctEn)}
                        onChange={(value) =>
                          setAnswer(entry.word, {
                            correctEn: value === 'unset' ? undefined : value === 'right',
                          })
                        }
                      />
                    </div>
                    <div className="row">
                      <span className="muted">中文</span>
                      <Segmented
                        value={toJudgement(answer.correctCn)}
                        onChange={(value) =>
                          setAnswer(entry.word, {
                            correctCn: value === 'unset' ? undefined : value === 'right',
                          })
                        }
                      />
                    </div>
                  </>
                ) : (
                  <Segmented
                    value={toJudgement(answer.correct)}
                    onChange={(value) =>
                      setAnswer(entry.word, {
                        correct: value === 'unset' ? undefined : value === 'right',
                      })
                    }
                  />
                )}
              </div>
            </div>
          )
        })}

        <div className="actions">
          <button className="btn" type="button" onClick={() => navigate('/dictation')}>
            返回听写
          </button>
          <button className="btn btn-primary" type="button" onClick={() => void save()}>
            保存本轮结果
          </button>
        </div>
      </section>
    </>
  )
}
