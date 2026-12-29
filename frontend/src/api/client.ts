import type {
  AudioIndex,
  CustomWordsDoc,
  FamiliarDoc,
  HistoryDoc,
  HistoryRound,
  MistakesDoc,
  ProgressDoc,
  SettingsDoc,
  WordEntry,
  WordManifest,
} from '../data/types'

const API = '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, init)
  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    throw new Error(`接口返回不是 JSON: ${path}`)
  }

  const envelope = payload as { ok?: boolean; data?: T; error?: { code: string; message: string } }
  if (!envelope.ok) {
    throw new Error(envelope.error?.message || `请求失败: ${path}`)
  }
  return envelope.data as T
}

function jsonInit(method: 'PUT' | 'POST', body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export const api = {
  health: () => request<{ status: string; port: number; time: string }>('/health'),

  getManifest: () => request<WordManifest>('/words'),
  getWords: (level: string) =>
    request<{ level: string; name: string; total: number; words: WordEntry[] }>(
      `/words/${encodeURIComponent(level)}`,
    ),

  getAudioIndex: () => request<AudioIndex>('/audio/index'),

  getFamiliar: () => request<FamiliarDoc>('/familiar'),
  putFamiliar: (data: FamiliarDoc) =>
    request<{ updatedAt: string }>('/familiar', jsonInit('PUT', data)),

  getSettings: () => request<SettingsDoc>('/settings'),
  putSettings: (data: SettingsDoc) =>
    request<{ updatedAt: string }>('/settings', jsonInit('PUT', data)),

  getProgress: () => request<ProgressDoc>('/progress'),
  putProgress: (data: ProgressDoc) =>
    request<{ updatedAt: string }>('/progress', jsonInit('PUT', data)),

  getHistory: () => request<HistoryDoc>('/history'),
  postHistory: (round: HistoryRound) =>
    request<{ roundId: string; updatedAt: string }>('/history', jsonInit('POST', round)),

  getMistakes: () => request<MistakesDoc>('/mistakes'),
  putMistakes: (data: MistakesDoc) =>
    request<{ updatedAt: string }>('/mistakes', jsonInit('PUT', data)),

  getCustomWords: () => request<CustomWordsDoc>('/custom-words'),
  putCustomWords: (data: CustomWordsDoc) =>
    request<{ updatedAt: string }>('/custom-words', jsonInit('PUT', data)),
}

export function audioSrc(path: string): string {
  return `${API}/audio/${path}`
}
