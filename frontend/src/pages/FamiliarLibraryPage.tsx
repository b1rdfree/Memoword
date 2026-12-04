import { useEffect, useMemo, useRef, useState } from 'react'
import { Toast } from 'antd-mobile'
import { useVirtualList } from 'ahooks'
import { Download, Upload } from 'lucide-react'
import { AudioButton } from '../components/AudioButton'
import type { FamiliarWord } from '../data/types'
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
  const [rowHeight, setRowHeight] = useState(56)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  useEffect(() => {
    const element = containerRef.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      setRowHeight(entry.contentRect.width < 640 ? 72 : 56)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const rows = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    const result = (familiar?.words || []).filter((item) => {
      if (level !== 'all' && item.level !== level) return false
      if (!keyword) return true
      return (
        item.word.toLowerCase().includes(keyword) ||
        (item.note || '').toLowerCase().includes(keyword)
      )
    })

    return result.sort((a, b) => {
      if (sort === 'alpha') return a.word.localeCompare(b.word)
      if (sort === 'level') return a.level.localeCompare(b.level)
      if (sort === 'markCount') return b.markCount - a.markCount
      return b.markedAt.localeCompare(a.markedAt)
    })
  }, [familiar?.words, search, level, sort])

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
    }
  }

  const remove = async (word: string) => {
    await removeFamiliar(word)
    Toast.show({ content: `${word} 已移出，放回背诵库` })
  }

  const renderRow = (item: FamiliarWord) => {
    const paths = audioIndex[item.word] || {}
    return (
      <div className="vlist-row" style={{ height: rowHeight }} key={item.word}>
        <input
          type="checkbox"
          checked={selected.has(item.word)}
          onChange={() => toggle(item.word)}
          aria-label={`选择 ${item.word}`}
          style={{ width: 'auto' }}
        />
        <div className="grow">
          <b>{item.word}</b> <span className="muted">{item.level}</span>
          <div className="muted">{item.note || ''}</div>
        </div>
        <span className="muted">{new Date(item.markedAt).toLocaleDateString()}</span>
        <AudioButton path={paths.us} label="美" />
        <AudioButton path={paths.uk} label="英" />
        <AudioButton path={paths.zh} label="中" />
        <button className="btn btn-danger" type="button" onClick={() => void remove(item.word)}>
          移出
        </button>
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
            placeholder="搜索单词或备注"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select value={level} onChange={(event) => setLevel(event.target.value)}>
            <option value="all">全部级别</option>
            {levelOptions.map((item) => (
              <option key={item} value={item}>
                {item}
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
            onClick={() => {
              void batchRemoveFamiliar([...selected])
              setSelected(new Set())
            }}
          >
            批量移出（{selected.size}）
          </button>
        </div>

        <div className="vlist-container" ref={containerRef}>
          <div ref={wrapperRef}>
            {virtualList.map(({ data }) => renderRow(data))}
          </div>
        </div>
        <div className="hint">
          容器定高 420px · 行高按容器宽度 56 / 72px · 只渲染可视区 + 上下 6 行缓冲。
        </div>
      </section>
    </>
  )
}
