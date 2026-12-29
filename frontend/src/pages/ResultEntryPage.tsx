import { useEffect, useMemo, useState } from 'react'
import { Toast } from 'antd-mobile'
import { Check, Grid2X2, List, X } from 'lucide-react'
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
type ViewMode = 'matrix' | 'detail'
type Preset = 'defaultRight' | 'defaultWrong'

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
        className={value === 'wrong' ? 'active wrong' : ''}
        onClick={() => onChange('wrong')}
      >
        错
      </button>
      <button
        type="button"
        className={value === 'unset' ? 'active unset' : ''}
        onClick={() => onChange('unset')}
      >
        未录入
      </button>
    </div>
  )
}

function buildPresetAnswers(
  words: string[],
  isDual: boolean,
  value: boolean | undefined,
  prev?: Record<string, Answer>,
): Record<string, Answer> {
  const next: Record<string, Answer> = {}
  for (const word of words) {
    const note = prev?.[word]?.note
    next[word] = isDual
      ? { correctEn: value, correctCn: value, note }
      : { correct: value, note }
  }
  return next
}

export function ResultEntryPage() {
  const navigate = useNavigate()
  const round = useAppStore((state) => state.round)
  const familiar = useAppStore((state) => state.familiar)
  const completeRound = useAppStore((state) => state.completeRound)
  const markFamiliar = useAppStore((state) => state.markFamiliar)
  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [viewMode, setViewMode] = useState<ViewMode>('matrix')
  const [preset, setPreset] = useState<Preset>('defaultRight')

  const isDual = round?.mode === 'listenEnWriteBoth'

  useEffect(() => {
    if (!round) return
    const words = round.queue.map((item) => item.word)
    setAnswers(buildPresetAnswers(words, round.mode === 'listenEnWriteBoth', true))
    setPreset('defaultRight')
  }, [round?.roundId])

  const familiarSet = useMemo(
    () => new Set((familiar?.words || []).map((item) => item.word)),
    [familiar?.words],
  )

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
  void mode

  let rightItems = 0
  let wrongItems = 0
  let unsetItems = 0
  let gradedWords = 0
  const wrongEntries: Array<{ word: string; cn?: string; tag: string; note: string }> = []

  for (const entry of round.queue) {
    const answer = answers[entry.word] || {}
    if (isDual) {
      const hasEn = typeof answer.correctEn === 'boolean'
      const hasCn = typeof answer.correctCn === 'boolean'
      if (hasEn || hasCn) gradedWords += 1
      if (answer.correctEn === true) rightItems += 1
      else if (answer.correctEn === false) wrongItems += 1
      else unsetItems += 1
      if (answer.correctCn === true) rightItems += 1
      else if (answer.correctCn === false) wrongItems += 1
      else unsetItems += 1

      if (answer.correctEn === false || answer.correctCn === false) {
        const tag = [answer.correctEn === false ? '英文' : '', answer.correctCn === false ? '中文' : '']
          .filter(Boolean)
          .join('、')
        wrongEntries.push({ word: entry.word, cn: entry.cn, tag, note: answer.note || '' })
      }
    } else {
      if (typeof answer.correct === 'boolean') gradedWords += 1
      if (answer.correct === true) rightItems += 1
      else if (answer.correct === false) {
        wrongItems += 1
        wrongEntries.push({ word: entry.word, cn: entry.cn, tag: '', note: answer.note || '' })
      } else {
        unsetItems += 1
      }
    }
  }

  const gradedItemTotal = rightItems + wrongItems
  const liveRate = gradedItemTotal > 0 ? Math.round((rightItems / gradedItemTotal) * 100) : 0

  const setAnswer = (word: string, patch: Partial<Answer>) => {
    setAnswers((current) => ({ ...current, [word]: { ...current[word], ...patch } }))
  }

  const applyPreset = (target: Preset) => {
    const value = target === 'defaultRight'
    setPreset(target)
    setAnswers((current) =>
      buildPresetAnswers(
        round.queue.map((entry) => entry.word),
        isDual,
        value,
        current,
      ),
    )
  }

  const resetAllUnset = () => {
    setAnswers((current) =>
      buildPresetAnswers(
        round.queue.map((entry) => entry.word),
        isDual,
        undefined,
        current,
      ),
    )
  }

  const toggleSingleCell = (word: string) => {
    const current = answers[word]?.correct
    setAnswer(word, { correct: current === true ? false : true })
  }

  const toggleDualWholeCell = (word: string) => {
    const ans = answers[word] || {}
    const bothRight = ans.correctEn === true && ans.correctCn === true
    setAnswer(word, { correctEn: !bothRight, correctCn: !bothRight })
  }

  const toggleDualPart = (word: string, part: 'en' | 'cn') => {
    const ans = answers[word] || {}
    if (part === 'en') {
      setAnswer(word, { correctEn: ans.correctEn === true ? false : true })
    } else {
      setAnswer(word, { correctCn: ans.correctCn === true ? false : true })
    }
  }

  const handleMarkFamiliar = async (word: string, cn?: string) => {
    await markFamiliar(word, false, cn)
    Toast.show({ content: `${word} 已加入已熟悉词库` })
  }

  const save = async () => {
    const items: RoundItemResult[] = []
    for (const entry of round.queue) {
      const answer = answers[entry.word] || {}
      const hasJudgement = isDual
        ? typeof answer.correctEn === 'boolean' || typeof answer.correctCn === 'boolean'
        : typeof answer.correct === 'boolean'
      if (!hasJudgement) continue
      const correct = isDual
        ? answer.correctEn === true && answer.correctCn === true
        : answer.correct === true
      items.push({
        word: entry.word,
        correct,
        correctEn: isDual ? answer.correctEn : undefined,
        correctCn: isDual ? answer.correctCn : undefined,
        note: answer.note || '',
      })
    }

    if (items.length === 0) {
      Toast.show({ content: '请至少录入 1 题结果后再保存' })
      return
    }

    await completeRound(items)
    navigate('/stats')
  }

  return (
    <>
      <div className="page-title">
        <h2>结果录入</h2>
        <small>点选例外词，其余自动归为相反结果</small>
      </div>

      <section className="card">
        <div className="result-toolbar">
          <div className="result-presets">
            <button
              className={preset === 'defaultRight' ? 'btn btn-primary' : 'btn'}
              type="button"
              onClick={() => applyPreset('defaultRight')}
            >
              <Check size={15} />
              默认全对 · 点错题
            </button>
            <button
              className={preset === 'defaultWrong' ? 'btn btn-danger-solid' : 'btn'}
              type="button"
              onClick={() => applyPreset('defaultWrong')}
            >
              <X size={15} />
              默认全错 · 点对题
            </button>
            {viewMode === 'detail' && (
              <button className="btn" type="button" onClick={resetAllUnset}>
                全部重置未录入
              </button>
            )}
          </div>

          <div className="segmented" role="tablist" aria-label="录入视图切换">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'matrix'}
              className={viewMode === 'matrix' ? 'active view' : ''}
              onClick={() => setViewMode('matrix')}
            >
              <Grid2X2 size={14} /> 矩阵快录
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'detail'}
              className={viewMode === 'detail' ? 'active view' : ''}
              onClick={() => setViewMode('detail')}
            >
              <List size={14} /> 详细列表
            </button>
          </div>
        </div>

        <div className="result-summary">
          <span>
            {preset === 'defaultRight'
              ? '当前为「默认全对」：直接点选做错的词，其余未点选的自动算对。'
              : '当前为「默认全错」：直接点选做对的词，其余未点选的自动算错。'}
            {round.source === 'paper' && `（纸质批次：${round.label || round.levelName}）`}
          </span>
          <strong className="result-stats">
            对 {rightItems} 项 · 错 {wrongItems} 项
            {unsetItems > 0 && ` · 未录入 ${unsetItems} 项`}
            {' · '}已录 {gradedWords}/{round.queue.length} 题 · 正确率 {liveRate}%
          </strong>
        </div>

        {viewMode === 'matrix' ? (
          <>
            <div className="result-matrix">
              {round.queue.map((entry, index) => {
                const answer = answers[entry.word] || {}
                if (isDual) {
                  const en = answer.correctEn
                  const cn = answer.correctCn
                  const stateClass =
                    en === true && cn === true
                      ? 'is-right'
                      : en === false && cn === false
                        ? 'is-wrong'
                        : en === undefined && cn === undefined
                          ? 'is-unset'
                          : 'is-partial'
                  return (
                    <div className={`matrix-cell matrix-cell-dual ${stateClass}`} key={entry.word}>
                      <button
                        type="button"
                        className="matrix-dual-head"
                        onClick={() => toggleDualWholeCell(entry.word)}
                        title="点击切换整词英文与中文"
                      >
                        <div className="matrix-head">
                          <span className="matrix-index">#{index + 1}</span>
                          <span className="matrix-badge">
                            {stateClass === 'is-right'
                              ? '全对'
                              : stateClass === 'is-wrong'
                                ? '全错'
                                : stateClass === 'is-unset'
                                  ? '未录入'
                                  : '半对'}
                          </span>
                        </div>
                        <div className="matrix-word">{entry.word}</div>
                        <div className="matrix-cn">{entry.cn || entry.en || '—'}</div>
                      </button>
                      <div className="matrix-dual-btns">
                        <button
                          type="button"
                          className={`matrix-pill ${en === true ? 'is-right' : en === false ? 'is-wrong' : ''}`}
                          onClick={() => toggleDualPart(entry.word, 'en')}
                        >
                          英 {en === true ? '✓' : en === false ? '✗' : '—'}
                        </button>
                        <button
                          type="button"
                          className={`matrix-pill ${cn === true ? 'is-right' : cn === false ? 'is-wrong' : ''}`}
                          onClick={() => toggleDualPart(entry.word, 'cn')}
                        >
                          中 {cn === true ? '✓' : cn === false ? '✗' : '—'}
                        </button>
                      </div>
                    </div>
                  )
                }

                const state = answer.correct
                const stateClass =
                  state === true ? 'is-right' : state === false ? 'is-wrong' : 'is-unset'
                return (
                  <button
                    type="button"
                    key={entry.word}
                    className={`matrix-cell ${stateClass}`}
                    onClick={() => toggleSingleCell(entry.word)}
                    aria-pressed={state === true}
                  >
                    <div className="matrix-head">
                      <span className="matrix-index">#{index + 1}</span>
                      <span className="matrix-badge">
                        {state === true ? '✓ 对' : state === false ? '✗ 错' : '未录入'}
                      </span>
                    </div>
                    <div className="matrix-word">{entry.word}</div>
                    <div className="matrix-cn">{entry.cn || entry.en || '—'}</div>
                  </button>
                )
              })}
            </div>

            {wrongEntries.length > 0 && (
              <div className="wrong-notes">
                <h3>错题备注（可选，共 {wrongEntries.length} 词）</h3>
                <div className="wrong-notes-list">
                  {wrongEntries.map((item) => (
                    <div className="wrong-note-row" key={item.word}>
                      <div className="wrong-note-word">
                        <b>{item.word}</b>
                        {item.tag && <span className="wrong-tag">{item.tag}</span>}
                      </div>
                      <input
                        type="text"
                        placeholder="错因备注（可选）"
                        value={item.note}
                        onChange={(event) => setAnswer(item.word, { note: event.target.value })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          round.queue.map((entry, index) => {
            const answer = answers[entry.word] || {}
            const isFamiliar = familiarSet.has(entry.word)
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
                    className={isFamiliar ? 'btn' : 'btn btn-danger'}
                    type="button"
                    disabled={isFamiliar}
                    style={{ marginTop: 6 }}
                    onClick={() => void handleMarkFamiliar(entry.word, entry.cn)}
                  >
                    {isFamiliar ? '已熟悉 ✓' : '标为已熟悉'}
                  </button>
                </div>
                <div className="answer-controls">
                  {isDual ? (
                    <>
                      <div className="control-pair">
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
                      <div className="control-pair">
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
          })
        )}

        <div className="actions">
          <button
            className="btn"
            type="button"
            onClick={() => navigate(round.source === 'paper' ? '/print' : '/dictation')}
          >
            {round.source === 'paper' ? '返回打印页' : '返回听写'}
          </button>
          <button className="btn btn-primary" type="button" onClick={() => void save()}>
            保存本轮结果（{gradedWords} 题）
          </button>
        </div>
      </section>
    </>
  )
}
