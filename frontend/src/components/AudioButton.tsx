import { useCallback, useEffect, useRef } from 'react'
import { Toast } from 'antd-mobile'
import { Volume2 } from 'lucide-react'
import { getAudioUrl } from '../data/audioRepository'
import { useAppStore } from '../store/useAppStore'

interface AudioButtonProps {
  path?: string
  label?: string
  autoPlay?: boolean
  rate?: number
}

export function AudioButton({ path, label = '播放', autoPlay = false, rate }: AudioButtonProps) {
  const storeRate = useAppStore((state) => state.settings?.config.rate ?? 1)
  const played = useRef(false)
  const playbackRate = rate ?? storeRate

  const play = useCallback(() => {
    const url = getAudioUrl(path)
    if (!url) {
      Toast.show({ content: '该词暂无对应音频' })
      return
    }
    const audio = new Audio(url)
    audio.playbackRate = playbackRate
    audio.play().catch(() => {
      Toast.show({ content: '浏览器阻止自动播放，请手动点击播放键' })
    })
  }, [path, playbackRate])

  useEffect(() => {
    if (autoPlay && path && !played.current) {
      played.current = true
      play()
    }
  }, [autoPlay, path, play])

  return (
    <button className="btn" type="button" onClick={play}>
      <Volume2 size={15} />
      {label}
    </button>
  )
}
