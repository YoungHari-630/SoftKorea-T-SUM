import { useRef, useState } from 'react'
import { Settings, Volume2, VolumeX } from 'lucide-react'
import { getSpaceBgm, getTheaterAudio, type TheaterSpace } from '../theater/assets'
import type { AudioChannel, TheaterAudio, TheaterAudioState } from '../theater/audio'
import { IconButton, TheaterDialog } from '../theater/ui'

export interface OpeningSound {
  audio: TheaterAudio | null
  state: TheaterAudioState
}

/** 프롤로그와 로비가 한 믹서를 공유한다. 등록 음원이 있으면 사용자 조작에서 재생을 시작한다. */
export function startOpeningSound(audio: TheaterAudio | null, space: TheaterSpace, effect?: string) {
  if (!audio) return
  const music = getSpaceBgm(space)
  const sound = effect && getTheaterAudio(effect, 'effect')
  // 음원이 없는 공간으로 이동해도 직전 공간에서 읽는 중이던 음악 요청을 취소한다.
  void audio.setBgm(music)
  if (sound) void audio.playEffect(sound)
}

const channelNames: Record<AudioChannel, string> = { master: '전체 소리', bgm: '배경 음악', effect: '효과음', voice: '이야기 음성' }

export function OpeningControls({ sound, space }: { sound: OpeningSound; space: TheaterSpace }) {
  const [settings, setSettings] = useState(false)
  const muted = sound.state.muted
  const hasMusic = Boolean(getSpaceBgm(space))
  return <>
    <IconButton label="음소거" selected={muted} onClick={() => {
      sound.audio?.setMuted(!muted)
      if (!muted) sound.audio?.stopVoice()
      if (muted) startOpeningSound(sound.audio, space)
    }}>{muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}</IconButton>
    <IconButton label="소리 설정" onClick={() => setSettings(true)}><Settings aria-hidden="true" /></IconButton>
    <TheaterDialog open={settings} title="소리 설정" onClose={() => setSettings(false)}>
      {!hasMusic && <p className="opening-sound-note">이 공간의 배경 음악은 아직 등록되지 않았어요.</p>}
      <div className="opening-levels">
        {(Object.keys(channelNames) as AudioChannel[]).map((channel) => <label key={channel}>{channelNames[channel]} <span>{Math.round(sound.state.volumes[channel] * 100)}%</span>
          <input type="range" min="0" max="100" value={Math.round(sound.state.volumes[channel] * 100)} onChange={(e) => sound.audio?.setVolume(channel, Number(e.currentTarget.value) / 100)} />
        </label>)}
      </div>
    </TheaterDialog>
  </>
}

/** 짧은 안내를 등록 음성이나 현재 기기의 한국어 TTS로 읽는다. */
export function useOpeningNarration(sound: OpeningSound, voiceURI: string | null, rate: number) {
  const [note, setNote] = useState('')
  const generation = useRef(0)
  const line = (text: string, assetId: string) => {
    const mixer = sound.audio
    if (!mixer) return
    const request = ++generation.current
    const playBrowser = () => {
      if (request !== generation.current) return
      const synth = window.speechSynthesis
      const voices = synth?.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('ko')) ?? []
      const voice = voices.find((item) => item.voiceURI === voiceURI) ?? voices[0]
      if (!voice || typeof SpeechSynthesisUtterance === 'undefined') {
        setNote('이 기기에서 한국어 음성을 재생할 수 없어요. 글을 읽고 계속할 수 있어요.')
        return
      }
      const finish = mixer.beginExternalVoice(() => synth.cancel())
      if (!finish) return
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = voice.lang
      utterance.voice = voice
      utterance.rate = rate
      utterance.volume = mixer.getVoiceVolume()
      utterance.onend = () => finish()
      utterance.onerror = (event) => {
        finish()
        if (request === generation.current && event.error !== 'canceled' && event.error !== 'interrupted') setNote('소리를 읽지 못했어요. 글을 읽고 계속할 수 있어요.')
      }
      try { synth.speak(utterance) } catch { finish(); setNote('소리를 읽지 못했어요.') }
    }
    setNote('')
    if (sound.state.muted) { setNote('소리를 켜면 안내를 들을 수 있어요.'); return }
    const registered = getTheaterAudio(assetId, 'voice')
    if (!registered) { playBrowser(); return }
    void mixer.playVoice(registered).then((result) => { if (result === 'error' || result === 'blocked' || result === 'missing') playBrowser() })
  }
  const stop = () => { ++generation.current; sound.audio?.stopVoice(); setNote('') }
  return { line, note, stop }
}
