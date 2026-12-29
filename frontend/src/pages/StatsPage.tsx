import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Flame, RotateCcw } from 'lucide-react'
import { LEVEL_LABELS, type HistoryRound } from '../data/types'
import { useAppStore } from '../store/useAppStore'

function itemStats(round: HistoryRound) {
  const total = round.itemTotal ?? round.answered ?? 0
  const correct = round.itemCorrect ?? round.correct ?? 0
  return { total, correct, rate: total > 0 ? (correct / total) * 100 : 0 }
}

function dateKey(iso?: string) {
  if (!iso) return ''
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function calculateStreakDays(rounds: HistoryRound[]) {
  const days = new Set(rounds.map((round) => dateKey(round.finishedAt || round.startedAt)).filter(Boolean))
  if (days.size === 0) return 0

  const cursor = new Date()
  if (!days.has(dateKey(cursor.toISOString()))) {
    cursor.setDate(cursor.getDate() - 1)
    if (!days.has(dateKey(cursor.toISOString()))) return 0
  }

  let streak = 0
  for (;;) {
    const key = dateKey(cursor.toISOString())
    if (!key || !days.has(key)) break
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function calculateLongestStreak(rounds: HistoryRound[]) {
  let longest = 0
  let current = 0
  for (const round of rounds) {
    for (const item of round.items || []) {
      if (item.correct) {
        current += 1
        longest = Math.max(longest, current)
      } else {
        current = 0
      }
    }
  }
  return longest
}

function TrendChart({ rounds }: { rounds: HistoryRound[] }) {
  if (rounds.length === 0) {
    return <div className="hint">还没有历史轮次，完成一轮听写后这里会出现趋势。</div>
  }

  const width = 320
  const height = 104
  const padding = 12
  const points = rounds.map((round, index) => {
    const ratio = rounds.length === 1 ? 0 : index / (rounds.length - 1)
    const x = padding + ratio * (width - padding * 2)
    const y = height - padding - (itemStats(round).rate / 100) * (height - padding * 2)
    return { x, y, rate: itemStats(round).rate, round }
  })
  const line = points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="trend-chart" role="img" aria-label="最近五次正确率趋势">
        <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="var(--line)" />
        <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="var(--line)" strokeDasharray="4 4" />
        {points.length > 1 && <polyline points={line} fill="none" stroke="var(--primary)" strokeWidth="3" />}
        {points.map((point) => (
          <circle
            key={point.round.roundId}
            cx={point.x}
            cy={point.y}
            r={point.rate >= 100 ? 6 : 4}
            fill={point.rate >= 100 ? 'var(--primary)' : 'var(--card)'}
            stroke="var(--primary)"
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="chart-labels">
        {points.map((point, index) => (
          <span key={point.round.roundId}>
            {index + 1} · {Math.round(point.rate)}%
          </span>
        ))}
      </div>
    </div>
  )
}

export function StatsPage() {
  const navigate = useNavigate()
  const history = useAppStore((state) => state.history)
  const progress = useAppStore((state) => state.progress)
  const familiar = useAppStore((state) => state.familiar)
  const mistakes = useAppStore((state) => state.mistakes)
  const round = useAppStore((state) => state.round)
  const startMistakeRound = useAppStore((state) => state.startMistakeRound)

  const rounds = useMemo(
    () =>
      [...(history?.rounds || [])].sort((a, b) =>
        (a.finishedAt || a.startedAt).localeCompare(b.finishedAt || b.startedAt),
      ),
    [history?.rounds],
  )

  const totals = useMemo(() => {
    const all = rounds.reduce(
      (sum, item) => {
        const stat = itemStats(item)
        sum.total += stat.total
        sum.correct += stat.correct
        return sum
      },
      { total: 0, correct: 0 },
    )
    return {
      ...all,
      rate: all.total > 0 ? (all.correct / all.total) * 100 : 0,
    }
  }, [rounds])

  const lastRound = rounds[rounds.length - 1]
  const lastStat = lastRound ? itemStats(lastRound) : null
  const recent = rounds.slice(-5)
  const streakDays = useMemo(() => calculateStreakDays(rounds), [rounds])
  const longestStreak = useMemo(() => calculateLongestStreak(rounds), [rounds])
  const seenCount = Object.values(progress?.levels || {}).reduce(
    (sum, level) => sum + (level.seen?.length || 0),
    0,
  )
  const familiarCount = familiar?.words.length || 0
  const levelProgress = Object.entries(progress?.levels || {})
    .map(([key, value]) => ({ key, count: value.seen?.length || 0, lastAt: value.lastAt }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)

  const encouragement =
    totals.total === 0
      ? '先完成一轮听写，统计会从你登记的结果开始。'
      : totals.rate >= 90
        ? '稳得很，保持这个节奏就行。'
        : totals.rate >= 70
          ? '不错，错词再过一轮会更稳。'
          : '别急，错词本已经帮你把薄弱点攒好了。'

  return (
    <>
      <div className="page-title">
        <h2>学习统计</h2>
        <small>根据你登记的结果统计 · 已熟悉词不计入正确率</small>
      </div>

      <section className="card">
        <div className="stat-grid">
          <div className="stat">
            <b>{rounds.length}</b>
            <span>累计轮数</span>
          </div>
          <div className="stat">
            <b>{totals.total}</b>
            <span>累计答题项</span>
          </div>
          <div className="stat">
            <b>{Math.round(totals.rate)}%</b>
            <span>总正确率</span>
          </div>
          <div className="stat">
            <b>{longestStreak}</b>
            <span>最长连对</span>
          </div>
        </div>

        <div className="hint" style={{ marginTop: 12 }}>
          听英写英和中模式每题按 2 个答题项计算，两个都对才算该题全对。
        </div>
      </section>

      <div className="grid" style={{ marginTop: 14 }}>
        <section className="card">
          <h3>最近 5 次正确率</h3>
          <TrendChart rounds={recent} />
          <div className="hint">从左到右是由旧到新，满分用实心绿点标出。</div>
        </section>

        <section className="card">
          <h3>正确率环形图</h3>
          <div
            className="ring"
            style={{ background: `conic-gradient(var(--primary) ${totals.rate}%, var(--line) 0)` }}
          >
            <div className="ring-inner">{Math.round(totals.rate)}%</div>
          </div>
          <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <span className="muted">答对 {totals.correct} 项</span>
            <span className="muted">答错 {totals.total - totals.correct} 项</span>
          </div>
          {lastStat && lastRound && (
            <div className="hint">
              最近一轮：{lastRound.label || LEVEL_LABELS[lastRound.level] || lastRound.level} ·{' '}
              {Math.round(lastStat.rate)}% ·{' '}
              {lastRound.finishedAt && lastRound.startedAt
                ? `${Math.max(1, Math.round((new Date(lastRound.finishedAt).getTime() - new Date(lastRound.startedAt).getTime()) / 60000))} 分钟`
                : '用时未记录'}
            </div>
          )}
        </section>
      </div>

      <section className="card" style={{ marginTop: 14 }}>
        <h3>鼓励一下</h3>
        <div className="row">
          <div className="bubble">{encouragement}</div>
          <div className="streak">
            <Flame size={18} />
            <b>{streakDays}</b>
            <span className="muted">连续打卡天数</span>
          </div>
        </div>
      </section>

      <div className="grid" style={{ marginTop: 14 }}>
        <section className="card">
          <h3>扩展指标</h3>
          <div className="stat-grid">
            <div className="stat">
              <b>{familiarCount}</b>
              <span>已熟悉词数</span>
            </div>
            <div className="stat">
              <b>{seenCount}</b>
              <span>背诵已见词</span>
            </div>
            <div className="stat">
              <b>{round ? round.replacedCount : lastRound?.replacedCount ?? 0}</b>
              <span>本轮补位次数</span>
            </div>
            <div className="stat">
              <b>{mistakes?.words.length || 0}</b>
              <span>错题本词数</span>
            </div>
          </div>
          <div className="actions">
            <button className="btn" type="button" onClick={() => navigate('/library')}>
              查看已熟悉词库
              <ArrowRight size={15} />
            </button>
            <button
              className="btn btn-accent"
              type="button"
              disabled={(mistakes?.words.length || 0) === 0}
              onClick={async () => {
                if (await startMistakeRound()) navigate('/recite')
              }}
            >
              <RotateCcw size={15} />
              重练错题
            </button>
          </div>
        </section>

        <section className="card">
          <h3>各级别已见词</h3>
          {levelProgress.length === 0 ? (
            <div className="hint">还没有级别进度，先背一轮吧。</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>级别</th>
                  <th>已见词</th>
                  <th>最近学习</th>
                </tr>
              </thead>
              <tbody>
                {levelProgress.map((item) => (
                  <tr key={item.key}>
                    <td>{LEVEL_LABELS[item.key] || item.key}</td>
                    <td>{item.count}</td>
                    <td className="muted">{item.lastAt ? dateKey(item.lastAt) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {(mistakes?.words.length || 0) > 0 && (
        <section className="card" style={{ marginTop: 14 }}>
          <h3>最近错题</h3>
          <table>
            <thead>
              <tr>
                <th>单词</th>
                <th>级别</th>
                <th>错次</th>
                <th>备注</th>
              </tr>
            </thead>
            <tbody>
              {[...(mistakes?.words || [])]
                .sort((a, b) => b.lastAt.localeCompare(a.lastAt))
                .slice(0, 10)
                .map((item) => (
                  <tr key={item.word}>
                    <td>{item.word}</td>
                    <td>{LEVEL_LABELS[item.level] || item.level}</td>
                    <td>{item.wrongCount}</td>
                    <td className="muted">{item.note || '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}
