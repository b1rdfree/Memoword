import { useEffect, useMemo, useRef, useState } from 'react'
import { Toast } from 'antd-mobile'
import { useVirtualList } from 'ahooks'
import { Download, Upload } from 'lucide-react'
import { AudioButton } from '../components/AudioButton'
import { LEVEL_LABELS, type FamiliarWord } from '../data/types'
import { getWords } from '../data/wordRepository'
import { useAppStore } from '../store/useAppStore'

type SortKey = 'recent' | 'alpha' | 'level' | 'markCount'

export function FamiliarLibraryPage() {
  const familiar = useAppStore((state) => state.familiar)
  const audioIndex = useAppStore((state) => state.audioIndex)
  const removeFamiliar = useAppStore((state) => state.removeFamiliar)
  const batchRemoveFamiliar = useAppStore((state) => state.batchRemoveFamiliar)
  const importFamiliar = useAppStore((state) => state.importFamiliar)

  const containerRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const [search, setSearch] = useState('')
  const [level, setLevel] = useState('all')
  const [sort, setSort] = useState<SortKey>('recent')
  const [rowHeight, setRowHeight] = useState(64)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [cnMap, setCnMap] = useState<Record<string, string>>({})

  useEffect(() => {
    const element = containerRef.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      setRowHeight(entry.contentRect.width < 640 ? 96 : 64)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // 为缺少 cn 字段的已熟悉词补查词表释义
  const missingLevelsKey = useMemo(() => {
    const levels = new Set<string>()
    for (const item of familiar?.words || []) {
      if (!item.cn && item.level) levels.add(item.level)
    }
    return [...levels].sort().join(',')
  }, [familiar?.words])

  useEffect(() => {
    if (!missingLevelsKey) return
    let alive = true
    const levels = missingLevelsKey.split(',').filter(Boolean)
    Promise.all(
      levels.map(async (lvl) => {
        try {
          const list = await getWords(lvl)
          return list
        } catch {
          return []
        }
      }),
    ).then((groups) => {
      if (!alive) return
      const next: Record<string, string> = {}
      for (const group of groups) {
        for (const entry of group) {
          if (entry.cn && !next[entry.word]) next[entry.word] = entry.cn
        }
      }
      setCnMap((current) => ({ ...next, ...current }))
    })
    return () => {
      alive = false
    }
  }, [missingLevelsKey])

  const getMeaning = (item: FamiliarWord) => item.cn || cnMap[item.word] || ''

  const rows = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    const result = (familiar?.words || []).filter((item) => {
      if (level !== 'all' && item.level !== level) return false
      if (!keyword) return true
      const meaning = item.cn || cnMap[item.word] || ''
      return (
        item.word.toLowerCase().includes(keyword) ||
        meaning.toLowerCase().includes(keyword) ||
        (item.note || '').toLowerCase().includes(keyword)
      )
    })

    return result.sort((a, b) => {
      if (sort === 'alpha') return a.word.localeCompare(b.word)
      if (sort === 'level') return a.level.localeCompare(b.level)
      if (sort === 'markCount') return b.markCount - a.markCount
      return b.markedAt.localeCompare(a.markedAt)
    })
  }, [familiar?.words, cnMap, search, level, sort])

  const [virtualList, scrollTo] = useVirtualList(rows, {
    containerTarget: containerRef,
    wrapperTarget: wrapperRef,
    itemHeight: rowHeight,
    overscan: 6,
  })

  useEffect(() => {
    scrollTo(0)
  }, [search, level, sort, scrollTo])

  if (!familiar) return null

  const levelOptions = Array.from(new Set(familiar.words.map((item) => item.level))).sort()

  const toggle = (word: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(word)) next.delete(word)
      else next.add(word)
      return next
    })
  }

  const allSelected = rows.length > 0 && rows.every((item) => selected.has(item.word))
  const toggleAllVisible = () => {
    if (allSelected) {
      setSelected((current) => {
        const next = new Set(current)
        for (const item of rows) next.delete(item.word)
        return next
      })
    } else {
      setSelected((current) => {
        const next = new Set(current)
        for (const item of rows) next.add(item.word)
        return next
      })
    }
  }

  const exportFile = () => {
    const blob = new Blob([JSON.stringify(familiar, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'familiar.json'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      await importFamiliar(JSON.parse(await file.text()))
      Toast.show({ content: '已导入并保存到后端' })
    } catch (error) {
      Toast.show({ content: error instanceof Error ? error.message : '导入失败' })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const remove = async (word: string) => {
    await removeFamiliar(word)
    setSelected((current) => {
      if (!current.has(word)) return current
      const next = new Set(current)
      next.delete(word)
      return next
    })
    Toast.show({ content: `${word} 已移出，放回背诵库` })
  }

  const batchRemove = async () => {
    if (selected.size === 0) return
    if (!window.confirm(`确认移出选中的 ${selected.size} 个已熟悉词？`)) return
    await batchRemoveFamiliar([...selected])
    setSelected(new Set())
    Toast.show({ content: '已完成批量移出' })
  }

  const renderRow = (item: FamiliarWord) => {
    const paths = audioIndex[item.word] || {}
    const levelLabel = LEVEL_LABELS[item.level] || item.level
    const meaning = getMeaning(item)
    return (
      <div className="vlist-row" style={{ height: rowHeight }} key={item.word}>
        <div className="vlist-main">
          <input
            type="checkbox"
            checked={selected.has(item.word)}
            onChange={() => toggle(item.word)}
            aria-label={`选择 ${item.word}`}
            className="vlist-check"
          />
          <div className="vlist-text">
            <div className="vlist-title">
              <b>{item.word}</b>
              <span className="muted vlist-level">{levelLabel}</span>
              <span className="muted vlist-date">
                {new Date(item.markedAt).toLocaleDateString()}
              </span>
            </div>
            <div className="muted vlist-meaning">{meaning || item.note || '—'}</div>
          </div>
        </div>
        <div className="vlist-actions">
          <AudioButton path={paths.us} label="美" />
          <AudioButton path={paths.uk} label="英" />
          <AudioButton path={paths.zh} label="中" />
          <button className="btn btn-danger" type="button" onClick={() => void remove(item.word)}>
            移出
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="page-title">
        <h2>已熟悉词库</h2>
        <small>
          共 {familiar.words.length} 词 · 已熟悉 ≠ 答对
        </small>
      </div>

      <section className="card">
        <div className="toolbar">
          <input
            type="search"
            placeholder="搜索单词、中文释义或备注"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select value={level} onChange={(event) => setLevel(event.target.value)}>
            <option value="all">全部级别</option>
            {levelOptions.map((item) => (
              <option key={item} value={item}>
                {LEVEL_LABELS[item] || item}
              </option>
            ))}
          </select>
          <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
            <option value="recent">最近标记</option>
            <option value="alpha">按字母</option>
            <option value="level">按级别</option>
            <option value="markCount">按标记次数</option>
          </select>
        </div>

        <div className="actions" style={{ marginTop: 0, marginBottom: 12 }}>
          <button className="btn" type="button" disabled={rows.length === 0} onClick={toggleAllVisible}>
            {allSelected ? '取消全选' : '全选当前'}
          </button>
          <button className="btn" type="button" onClick={exportFile}>
            <Download size={15} />
            导出 familiar.json
          </button>
          <button className="btn" type="button" onClick={() => fileRef.current?.click()}>
            <Upload size={15} />
            导入 familiar.json
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => void importFile(event.target.files?.[0])}
          />
          <button
            className="btn btn-danger"
            type="button"
            disabled={selected.size === 0}
            onClick={() => void batchRemove()}
          >
            批量移出（{selected.size}）
          </button>
        </div>

        <div className="vlist-container" ref={containerRef}>
          {rows.length === 0 ? (
            <div className="vlist-empty muted">
              {familiar.words.length === 0
                ? '还没有已熟悉的词，去背诵页点「已熟悉」即可加入。'
                : '没有符合当前筛选条件的单词。'}
            </div>
          ) : (
            <div ref={wrapperRef}>
              {virtualList.map(({ data }) => renderRow(data))}
            </div>
          )}
        </div>
        <div className="hint">
          容器定高 420px · 行高按容器宽度自适应（64 / 96px）· 只渲染可视区 + 上下 6 行缓冲。
        </div>
      </section>
    </>
  )
}
