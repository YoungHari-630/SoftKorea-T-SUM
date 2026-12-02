import type { StoryAudioTrack } from '../types'

export const TTS_PREFERENCES_KEY = 'story-explorers-tts-preferences-v1'
export const TTS_PREVIEW_TEXT = '안녕하세요. 이야기 탐험대와 함께 동화를 읽어 봐요.'

export interface TTSPreferences {
  browserVoiceURI: string | null
  audioVoiceId: string | null
  rate: number
}

export interface StoryAudioVoice {
  voiceId: string
  voiceName: string
  provider: StoryAudioTrack['provider']
  previewAudioPath?: string
}

const DEFAULT_PREFERENCES: TTSPreferences = { browserVoiceURI: null, audioVoiceId: null, rate: 1 }

// 읽기 설정은 진행 기록과 분리해 이 브라우저의 다음 방문에도 유지한다.
export function readTTSPreferences(): TTSPreferences {
  try {
    const stored = window.localStorage.getItem(TTS_PREFERENCES_KEY)
    if (!stored) return DEFAULT_PREFERENCES
    const value = JSON.parse(stored) as Partial<TTSPreferences>
    const rate = Number(value.rate)
    return {
      browserVoiceURI: typeof value.browserVoiceURI === 'string' ? value.browserVoiceURI : null,
      audioVoiceId: typeof value.audioVoiceId === 'string' ? value.audioVoiceId : null,
      rate: Number.isFinite(rate) ? Math.min(1.2, Math.max(0.7, rate)) : 1,
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

export function saveTTSPreferences(preferences: TTSPreferences): void {
  try { window.localStorage.setItem(TTS_PREFERENCES_KEY, JSON.stringify(preferences)) } catch { /* 저장할 수 없어도 읽기 기능은 계속 사용할 수 있다. */ }
}

// 동화에 등록되고 승인된 음성만 선택지로 보여 준다.
export function collectStoryAudioVoices(assets: { audioTracks?: StoryAudioTrack[] }[], storyVersion: string): StoryAudioVoice[] {
  const voices = new Map<string, StoryAudioVoice>()
  for (const asset of assets) {
    for (const track of asset.audioTracks ?? []) {
      if (track.status !== 'approved' || track.storyVersion !== storyVersion) continue
      if (!voices.has(track.voiceId)) {
        voices.set(track.voiceId, {
          voiceId: track.voiceId,
          voiceName: track.voiceName,
          provider: track.provider,
          previewAudioPath: track.previewAudioPath,
        })
      }
    }
  }
  return [...voices.values()]
}
