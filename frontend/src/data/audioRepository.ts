import { audioSrc } from '../api/client'

export function getAudioUrl(path: string | undefined): string | null {
  return path ? audioSrc(path) : null
}
