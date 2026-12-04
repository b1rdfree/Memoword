import { useEffect } from 'react'
import { Switch } from 'antd-mobile'
import { useNavigate } from 'react-router-dom'
import {
  FAMILIAR_LABELS,
  MODE_LABELS,
  STRATEGY_LABELS,
  type Accent,
  type FamiliarOption,
  type Mode,
  type Strategy,
} from '../data/types'
import { useAppStore } from '../store/useAppStore'

export function ConfigPage() {
  const navigate = useNavigate()
  const settings = useAppStore((state) => state.settings)
  const manifest = useAppStore((state) => state.manifest)
  const familiar = useAppStore((state) => state.familiar)
  const progress = useAppStore((state) => state.progress)
  const customWords = useAppStore((state) => state.customWords)
  const theme = useAppStore((state) => state.theme)
  const setTheme = useAppStore((state) => state.setTheme)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const startRound = useAppStore((state) => state.startRound)
  const loading = useAppStore((state) => state.loading)

  useEffect(() => {
    if (!settings || !manifest || settings.config.level) return
    const first = manifest.levels[0]
    if (first) void updateSettings({ level: first.key })
  }, [settings, manifest, updateSettings])

  if (!settings) return null
  const config = settings.config
  const levels = [...(manifest?.levels || [])]
  if (customWords?.words?.length) {
    levels.push({ key: 'custom', name: '自定义词库', count: customWords.words.length, file: '' })
  }
  const selected = levels.find((item) => item.key === config.level)
  const seenCount = progress?.levels?.[config.level]?.seen?.length || 0

  const start = async (stage: 'recite' | 'dictation') => {
    await startRound(stage)
    if (useAppStore.getState().round) {
      navigate(stage === 'recite' ? '/recite' : '/dictation')
    }
  }

  return (
    <>
      <div className="page-title">
        <h2>词库配置台</h2>
        <small>
          已熟悉 {familiar?.words.length || 0} 词 · 当前级别已见 {seenCount} 词
        </small>
      </div>

      <div className="grid">
        <section className="card">
          <h3>词库与抽词</h3>
          <div className="field">
            <label htmlFor="level">级别（单选）</label>
            <select
              id="level"
              value={config.level}
              onChange={(event) => void updateSettings({ level: event.target.value })}
            >
              {levels.map((level) => (
                <option key={level.key} value={level.key}>
                  {level.name} · {level.count.toLocaleString()} 词
                </option>
              ))}
            </select>
            <div className="hint">每轮只从一个级别抽词，不会跨级别重复。</div>
          </div>

          <div className="field">
            <label htmlFor="mode">练习模式</label>
            <select
              id="mode"
              value={config.mode}
              onChange={(event) => void updateSettings({ mode: event.target.value as Mode })}
            >
              {Object.entries(MODE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="strategy">抽词策略</label>
            <select
              id="strategy"
              value={config.strategy}
              onChange={(event) => void updateSettings({ strategy: event.target.value as Strategy })}
            >
              {Object.entries(STRATEGY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="familiarOption">已熟悉词怎么处理</label>
            <select
              id="familiarOption"
              value={config.familiarOption}
              onChange={(event) =>
                void updateSettings({ familiarOption: event.target.value as FamiliarOption })
              }
            >
              {Object.entries(FAMILIAR_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="targetCount">本轮词数</label>
            <input
              id="targetCount"
              type="number"
              min={1}
              max={200}
              value={config.targetCount}
              onChange={(event) =>
                void updateSettings({ targetCount: Math.max(1, Number(event.target.value) || 1) })
              }
            />
            <div className="hint">候选不足时按实际数量出题，不用重复词凑数。</div>
          </div>
        </section>

        <section className="card">
          <h3>音频与作答</h3>
          <div className="field">
            <label htmlFor="accent">英文口音</label>
            <select
              id="accent"
              value={config.accent}
              onChange={(event) => void updateSettings({ accent: event.target.value as Accent })}
            >
              <option value="us">美音</option>
              <option value="uk">英音</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="rate">倍速</label>
            <select
              id="rate"
              value={config.rate}
              onChange={(event) => void updateSettings({ rate: Number(event.target.value) })}
            >
              <option value={0.75}>0.75×</option>
              <option value={1}>1×</option>
              <option value={1.25}>1.25×</option>
            </select>
          </div>

          <div className="field row">
            <span>自动播放</span>
            <Switch
              checked={config.autoPlay}
              onChange={(value) => void updateSettings({ autoPlay: value })}
            />
          </div>

          <div className="field row">
            <span>显示音标</span>
            <Switch
              checked={config.showIpa}
              onChange={(value) => void updateSettings({ showIpa: value })}
            />
          </div>

          <div className="field">
            <label htmlFor="replayCount">每题自动播放次数</label>
            <input
              id="replayCount"
              type="number"
              min={0}
              max={5}
              value={config.replayCount}
              onChange={(event) =>
                void updateSettings({ replayCount: Math.max(0, Number(event.target.value) || 0) })
              }
            />
          </div>

          <div className="field row">
            <span>深色主题</span>
            <Switch checked={theme === 'dark'} onChange={(value) => setTheme(value ? 'dark' : 'light')} />
          </div>

          <div className="hint">
            当前词库：{selected ? `${selected.name}（${selected.count.toLocaleString()} 词）` : '未选择'}
            <br />
            网页只放题与记录，答案请在纸上书写。
          </div>
        </section>
      </div>

      <div className="actions">
        <button className="btn btn-primary" type="button" disabled={loading} onClick={() => void start('recite')}>
          开始背诵
        </button>
        <button className="btn btn-accent" type="button" disabled={loading} onClick={() => void start('dictation')}>
          跳过背诵，直接听写
        </button>
      </div>
    </>
  )
}
