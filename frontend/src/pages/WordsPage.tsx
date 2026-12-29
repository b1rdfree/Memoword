import { useEffect, useMemo, useRef, useState } from 'react'
import { Toast } from 'antd-mobile'
import { Download, Printer, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AudioButton } from '../components/AudioButton'
import { uniqueWords } from '../data/round'
import { LEVEL_LABELS, type CustomWordsDoc, type WordEntry } from '../data/types'
import { useAppStore } from '../store/useAppStore'

function parseLines(text: string): WordEntry[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [word, cn] = line.split(/[|｜\t]/, 2)
      return { word: word.trim(), cn: (cn || '').trim() }
    })
    .filter((item) => item.word.length > 0)
}

export function WordsPage() {
  const navigate = useNavigate()
  const customWords = useAppStore((state) => state.customWords)
  const mistakes = useAppStore((state) => state.mistakes)
  const audioIndex = useAppStore((state) => state.audioIndex)
  const saveCustomWords = useAppStore((state) => state.saveCustomWords)
  const removeMistake = useAppStore((state) => state.removeMistake)
  const startMistakeRound = useAppStore((state) => state.startMistakeRound)
  const fileRef = useRef<HTMLInputElement>(null)

  const [draft, setDraft] = useState('')

  useEffect(() => {
    setDraft((customWords?.words || []).map((item) => `${item.word}|${item.cn || ''}`).join('\n'))
  }, [customWords?.updatedAt])

  const parsed = useMemo(() => parseLines(draft), [draft])
  const saved = customWords?.words || []

  const docFrom = (words: WordEntry[]): CustomWordsDoc => ({
    version: 1,
    updatedAt: new Date().toISOString(),
    words: uniqueWords(words),
  })

  const append = async () => {
    const merged = uniqueWords([...saved, ...parsed])
    await saveCustomWords(docFrom(merged))
    Toast.show({ content: `已追加，自定义词库共 ${merged.length} 词` })
  }

  const replace = async () => {
    if (!window.confirm(`用当前文本框的 ${parsed.length} 词替换整个自定义词库？`)) return
    await saveCustomWords(docFrom(parsed))
    Toast.show({ content: `已替换，自定义词库共 ${parsed.length} 词` })
  }

  const clear = async () => {
    if (!window.confirm(`确认清空 ${saved.length} 个自定义词？此操作不可撤销。`)) return
    await saveCustomWords(docFrom([]))
    setDraft('')
    Toast.show({ content: '自定义词库已清空' })
  }

  const exportFile = () => {
    const blob = new Blob([JSON.stringify(customWords || docFrom([]), null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'custom-words.json'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const payload = JSON.parse(await file.text())
      const words = Array.isArray(payload) ? payload : payload?.words
      if (!Array.isArray(words)) throw new Error('文件格式错误：缺少 words 数组')
      const normalized = words
        .map((item: unknown) => {
          if (typeof item === 'string') return { word: item, cn: '' }
          const entry = item as { word?: string; cn?: string }
          return { word: entry.word || '', cn: entry.cn || '' }
        })
        .filter((item: WordEntry) => item.word.length > 0)
      await saveCustomWords(docFrom(normalized))
      Toast.show({ content: `已导入 ${normalized.length} 词` })
    } catch (error) {
      Toast.show({ content: error instanceof Error ? error.message : '导入失败' })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <>
      <div className="page-title">
        <h2>词库与错题本</h2>
        <small>自定义词库可加入抽词；错题本用于重练</small>
      </div>

      <section className="card">
        <h3>自定义词库</h3>
        <div className="hint" style={{ marginBottom: 10 }}>
          每行一个词，格式：<code>word|中文释义</code>，也支持 Tab 分隔。保存到后端后可到配置页选择「自定义词库」。
        </div>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={'abacus|算盘\nbanana|香蕉'}
          rows={10}
        />
        <div className="hint">当前文本框：{parsed.length} 词 · 已保存：{saved.length} 词</div>
        <div className="actions">
          <button className="btn btn-primary" type="button" disabled={parsed.length === 0} onClick={() => void append()}>
            追加到词库
          </button>
          <button className="btn btn-accent" type="button" disabled={parsed.length === 0} onClick={() => void replace()}>
            替换整个词库
          </button>
          <button className="btn" type="button" onClick={exportFile}>
            <Download size={15} />
            导出 JSON
          </button>
          <button className="btn" type="button" onClick={() => fileRef.current?.click()}>
            <Upload size={15} />
            导入 JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => void importFile(event.target.files?.[0])}
          />
          <button className="btn btn-danger" type="button" disabled={saved.length === 0} onClick={() => void clear()}>
            <Trash2 size={15} />
            清空
          </button>
          <button
            className="btn"
            type="button"
            disabled={saved.length === 0}
            onClick={() => navigate('/print?source=custom')}
          >
            <Printer size={15} />
            生成听写纸
          </button>
        </div>

        {saved.length > 0 && (
          <>
            <table style={{ marginTop: 14 }}>
              <thead>
                <tr>
                  <th>单词</th>
                  <th>中文</th>
                  <th>播放</th>
                </tr>
              </thead>
              <tbody>
                {saved.slice(0, 30).map((word) => {
                  const paths = audioIndex[word.word] || {}
                  return (
                    <tr key={word.word}>
                      <td>{word.word}</td>
                      <td className="muted">{word.cn || '—'}</td>
                      <td>
                        <AudioButton path={paths.us} label="美" />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {saved.length > 30 && (
              <div className="hint">仅预览前 30 词，共已保存 {saved.length} 词。</div>
            )}
          </>
        )}
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <h3>错题本</h3>
        {(mistakes?.words.length || 0) === 0 ? (
          <div className="hint">还没有错题。完成一轮听写并录入错词后，这里会自动出现。</div>
        ) : (
          <>
            <div className="actions" style={{ marginTop: 0, marginBottom: 12 }}>
              <button
                className="btn btn-accent"
                type="button"
                onClick={async () => {
                  if (await startMistakeRound()) navigate('/recite')
                }}
              >
                <RotateCcw size={15} />
                重练错题
              </button>
              <button className="btn" type="button" onClick={() => navigate('/print?source=mistakes')}>
                <Printer size={15} />
                打印错题听写纸
              </button>
            </div>
            <table>
              <thead>
                <tr>
                  <th>单词</th>
                  <th>级别</th>
                  <th>错次</th>
                  <th>备注</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {[...(mistakes?.words || [])]
                  .sort((a, b) => b.lastAt.localeCompare(a.lastAt))
                  .map((item) => (
                    <tr key={item.word}>
                      <td>{item.word}</td>
                      <td>{LEVEL_LABELS[item.level] || item.level}</td>
                      <td>{item.wrongCount}</td>
                      <td className="muted">{item.note || '—'}</td>
                      <td>
                        <button className="btn btn-danger" type="button" onClick={() => void removeMistake(item.word)}>
                          移出
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </>
        )}
      </section>
    </>
  )
}
