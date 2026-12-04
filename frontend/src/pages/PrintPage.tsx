import { useEffect, useMemo, useState } from 'react'
import { Printer, RotateCcw } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LEVEL_LABELS, type WordEntry } from '../data/types'
import { uniqueWords } from '../data/round'
import { getWords } from '../data/wordRepository'
import { useAppStore } from '../store/useAppStore'

type Source = 'round' | 'level' | 'mistakes' | 'custom' | 'familiar'
type Layout = 'zhToEn' | 'dual'

function todayLabel() {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size))
  }
  return result
}

export function PrintPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const round = useAppStore((state) => state.round)
  const settings = useAppStore((state) => state.settings)
  const manifest = useAppStore((state) => state.manifest)
  const familiar = useAppStore((state) => state.familiar)
  const mistakes = useAppStore((state) => state.mistakes)
  const customWords = useAppStore((state) => state.customWords)
  const startPaperBatch = useAppStore((state) => state.startPaperBatch)

  const level = settings?.config.level || ''
  const levelName =
    manifest?.levels.find((item) => item.key === level)?.name ||
    (level === 'custom' ? '自定义' : LEVEL_LABELS[level] || level || '未选择')

  const initialSource = searchParams.get('source')
  const [source, setSource] = useState<Source>(
    initialSource && ['round', 'level', 'mistakes', 'custom', 'familiar'].includes(initialSource)
      ? (initialSource as Source)
      : round
        ? 'round'
        : 'level',
  )
  const [layout, setLayout] = useState<Layout>('zhToEn')
  const [perPage, setPerPage] = useState(10)
  const [levelWords, setLevelWords] = useState<WordEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [batchLabel, setBatchLabel] = useState(`${todayLabel()} ${levelName}听写`)

  useEffect(() => {
    if (source !== 'level' || !level) return
    let alive = true
    setLoading(true)
    getWords(level)
      .then((words) => {
        if (alive) setLevelWords(words)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [source, level])

  const words = useMemo(() => {
    if (source === 'round') return round?.queue || []
    if (source === 'level') return levelWords
    if (source === 'custom') return customWords?.words || []
    if (source === 'familiar') {
      return (familiar?.words || []).map((item) => ({
        word: item.word,
        cn: item.note || '',
        levels: [item.level],
      }))
    }
    return (mistakes?.words || []).map((item) => ({
      word: item.word,
      cn: item.note || '',
      levels: [item.level],
    }))
  }, [source, round, levelWords, customWords, familiar, mistakes])

  const sheetWords = useMemo(() => uniqueWords(words), [words])
  const pages = useMemo(() => chunk(sheetWords, perPage), [sheetWords, perPage])
  const answerPages = useMemo(() => chunk(sheetWords, perPage * 2), [sheetWords, perPage])
  const date = todayLabel()

  const recordBatch = () => {
    if (sheetWords.length === 0) return
    startPaperBatch(sheetWords, batchLabel || `${date} 纸质听写`)
    navigate('/result')
  }

  return (
    <>
      <div className="page-title">
        <h2>打印听写纸</h2>
        <small>纸笔作答 · 答案页独立 · 写完回网页录入结果</small>
      </div>

      <section className="card no-print">
        <h3>打印设置</h3>
        <div className="grid">
          <div className="field">
            <label htmlFor="source">打印来源</label>
            <select id="source" value={source} onChange={(event) => setSource(event.target.value as Source)}>
              <option value="round">当前轮次（背诵后的最终词表）</option>
              <option value="level">当前级别词库：{levelName}</option>
              <option value="mistakes">错题本</option>
              <option value="custom">自定义词库</option>
              <option value="familiar">已熟悉词清单</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="layout">版式</label>
            <select id="layout" value={layout} onChange={(event) => setLayout(event.target.value as Layout)}>
              <option value="zhToEn">看中文写英文（一题一行）</option>
              <option value="dual">双项版（英文 + 中文两行）</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="perPage">每页题数</label>
            <select id="perPage" value={perPage} onChange={(event) => setPerPage(Number(event.target.value))}>
              <option value={8}>8 题 / 页</option>
              <option value={10}>10 题 / 页</option>
              <option value={12}>12 题 / 页</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="batchLabel">批次名称</label>
            <input
              id="batchLabel"
              value={batchLabel}
              onChange={(event) => setBatchLabel(event.target.value)}
            />
          </div>
        </div>

        <div className="hint">
          共 {sheetWords.length} 词 · 题目 {pages.length} 页 · 答案 {answerPages.length} 页
          {source === 'round' && !round && ' · 当前没有进行中的轮次，请换一个来源'}
        </div>

        <div className="actions">
          <button className="btn btn-primary" type="button" disabled={sheetWords.length === 0} onClick={() => window.print()}>
            <Printer size={15} />
            打印听写纸与答案页
          </button>
          <button className="btn btn-accent" type="button" disabled={sheetWords.length === 0} onClick={recordBatch}>
            <RotateCcw size={15} />
            打印后回录这批结果
          </button>
          <button className="btn" type="button" onClick={() => navigate('/result')}>
            已有纸质批次，去录入
          </button>
        </div>
      </section>

      {loading ? (
        <section className="card">正在读取词表...</section>
      ) : sheetWords.length === 0 ? (
        <section className="card">
          <h3>暂无可打印内容</h3>
          <div className="hint">换个打印来源，或先到配置页开始一轮背诵。</div>
        </section>
      ) : (
        <section className="card print-sheet">
          {pages.map((page, pageIndex) => (
            <div className="sheet-page" key={`sheet-${pageIndex}`}>
              <div className="sheet-header">
                <h2>听写纸</h2>
                <span>
                  日期：{date} · 共 {sheetWords.length} 词 · 第 {pageIndex + 1}/{pages.length} 页
                </span>
              </div>
              <div className="sheet-note">
                根据中文释义，在横线上写出对应的英文单词；最后一页是答案，写完再核对。
              </div>
              {page.map((word, index) => {
                const number = pageIndex * perPage + index + 1
                return (
                  <div className="sheet-item" key={`${word.word}-${number}`}>
                    <div className="sheet-item-head">
                      <b>{number}.</b>
                      <span>{word.cn || '（无中文释义）'}</span>
                    </div>
                    {layout === 'dual' ? (
                      <>
                        <div className="sheet-line">英文：</div>
                        <div className="sheet-line">中文：</div>
                      </>
                    ) : (
                      <div className="sheet-line" />
                    )}
                  </div>
                )
              })}
            </div>
          ))}

          {answerPages.map((page, pageIndex) => (
            <div className="sheet-page answer-page" key={`answer-${pageIndex}`}>
              <div className="sheet-header">
                <h2>答案页</h2>
                <span>
                  日期：{date} · 第 {pageIndex + 1}/{answerPages.length} 页
                </span>
              </div>
              <div className="sheet-note">请自行核对，核对后回网页录入对/错。</div>
              <table>
                <thead>
                  <tr>
                    <th>序号</th>
                    <th>英文</th>
                    <th>中文</th>
                  </tr>
                </thead>
                <tbody>
                  {page.map((word, index) => (
                    <tr key={`${word.word}-answer-${index}`}>
                      <td>{pageIndex * perPage * 2 + index + 1}</td>
                      <td>{word.word}</td>
                      <td>{word.cn || word.en || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
