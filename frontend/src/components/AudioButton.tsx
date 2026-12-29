import { useCallback, useEffect, useRef } from 'react'
import { Toast } from 'antd-mobile'
import { Volume2 } from 'lucide-react'
import { getAudioUrl } from '../data/audioRepository'
import { useAppStore } from '../store/useAppStore'

interface AudioButtonProps {
  path?: string
  label?: string
  autoPlay?: boolean
  replayCount?: number
  playSignal?: number
  rate?: number
}

// 全局只保留一个活跃播放，避免背诵页切换美音/英音/中文或翻词时叠音
let activeStop: (() => void) | null = null

export function AudioButton({
  path,
  label = '播放',
  autoPlay = false,
  replayCount = 1,
  playSignal = 0,
  rate,
}: AudioButtonProps) {
  const storeRate = useAppStore((state) => state.settings?.config.rate ?? 1)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const timerRef = useRef<number | null>(null)
  const runIdRef = useRef(0)
  const lastSignalRef = useRef<number>(playSignal)
  const rateRef = useRef<number>(rate ?? storeRate)
  rateRef.current = rate ?? storeRate

  const stop = useCallback(() => {
    runIdRef.current += 1
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (audioRef.current) {
      audioRef.current.onended = null
      audioRef.current.onerror = null
      audioRef.current.pause()
      audioRef.current = null
    }
    if (activeStop === stop) activeStop = null
  }, [])

  const playTimes = useCallback(
    (times: number, isAuto = false) => {
      const url = getAudioUrl(path)
      if (!url) {
        if (!isAuto) Toast.show({ content: '该词暂无对应音频' })
        return
      }
      if (times <= 0) return

      if (activeStop && activeStop !== stop) activeStop()
      stop()
      activeStop = stop
      const currentRun = runIdRef.current

      const playOnce = (remaining: number) => {
        if (runIdRef.current !== currentRun) return
        const audio = new Audio(url)
        audio.playbackRate = rateRef.current
        audioRef.current = audio

        audio.onended = () => {
          if (runIdRef.current !== currentRun) return
          if (remaining > 1) {
            timerRef.current = window.setTimeout(() => playOnce(remaining - 1), 350)
          } else if (activeStop === stop) {
            activeStop = null
          }
        }
        audio.onerror = () => {
          if (runIdRef.current !== currentRun) return
          if (activeStop === stop) activeStop = null
          Toast.show({ content: '音频加载失败，请检查本地音频文件' })
        }
        audio.play().catch(() => {
          if (runIdRef.current !== currentRun) return
          if (activeStop === stop) activeStop = null
          Toast.show({ content: '浏览器阻止自动播放，请手动点击播放键' })
        })
      }

      playOnce(times)
    },
    [path, stop],
  )

  useEffect(() => {
    if (!autoPlay || !path) return
    const times = Math.max(0, Math.min(5, replayCount))
    if (times > 0) playTimes(times, true)
    return () => stop()
  }, [autoPlay, path, replayCount, playTimes, stop])

  useEffect(() => {
    if (playSignal !== lastSignalRef.current) {
      lastSignalRef.current = playSignal
      if (playSignal > 0) playTimes(1, false)
    }
  }, [playSignal, playTimes])

  useEffect(() => stop, [stop])

  return (
    <button className="btn" type="button" onClick={() => playTimes(1, false)}>
      <Volume2 size={15} />
      {label}
    </button>
  )
}
