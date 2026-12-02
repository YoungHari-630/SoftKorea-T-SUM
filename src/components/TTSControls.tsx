import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Settings2, Volume2 } from 'lucide-react'
import { type OpeningSound } from './OpeningControls'
import { collectStoryAudioVoices, TTS_PREVIEW_TEXT } from '../services/ttsPreferences'
import { IconButton, TheaterButton, TheaterDialog } from '../theater/ui'
import type { StoryAsset } from '../types'

interface TTSControlsProps {
  text: string
  sceneId: string
  storyVersion: string
  rate: number
  browserVoiceURI: string | null
  audioVoiceId: string | null
  sceneAsset?: StoryAsset
  storyAssets: StoryAsset[]
  autoRead: boolean
  sound: OpeningSound
  pending: boolean
  onRateChange: (rate: number) => void
  onBrowserVoiceChange: (voiceURI: string | null) => void
  onAudioVoiceChange: (voiceId: string | null) => void
}

type Playback = {
  stop: () => void
  pause: () => void
  resume: () => void
  volume?: (value: number) => void
  release?: () => void
}

/** 승인된 음원 또는 기존 브라우저 한국어 음성을 사용한다. 더킹·음소거·녹음은 공용 믹서와 연결한다. */
export default function TTSControls({
  text, sceneId, storyVersion, rate, browserVoiceURI, audioVoiceId, sceneAsset, storyAssets,
  autoRead, sound, pending, onRateChange, onBrowserVoiceChange, onAudioVoiceChange,
}: TTSControlsProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle')
  const [note, setNote] = useState('')
  const [settings, setSettings] = useState(false)
  const playback = useRef<Playback | null>(null)
  const autoAttempt = useRef(false)
  const mixer = sound.audio
  const synth = typeof SpeechSynthesisUtterance === 'undefined' ? undefined : window.speechSynthesis
  const browserVoice = voices.find((voice) => voice.voiceURI === browserVoiceURI) ?? voices[0]
  const audioVoices = useMemo(() => collectStoryAudioVoices(storyAssets, storyVersion), [storyAssets, storyVersion])
  const approved = sceneAsset?.audioTracks?.filter((track) => track.status === 'approved' && track.storyVersion === storyVersion) ?? []
  const track = approved.find((item) => item.voiceId === audioVoiceId) ?? (!browserVoice && !audioVoiceId ? approved[0] : undefined)
  const unavailable = sound.state.muted || sound.state.recording || pending

  useEffect(() => {
    if (!synth) return
    const refresh = () => setVoices(synth.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('ko')))
    refresh()
    synth.addEventListener('voiceschanged', refresh)
    return () => synth.removeEventListener('voiceschanged', refresh)
  }, [synth])

  useEffect(() => {
    autoAttempt.current = false
    return () => stop(false)
  }, [sceneId])

  useEffect(() => {
    if (unavailable) { stop(); return }
    if (autoRead && !autoAttempt.current && mixer && (track || browserVoice)) {
      autoAttempt.current = true
      start()
    }
  }, [autoRead, browserVoice, track, mixer, unavailable])

  useEffect(() => {
    playback.current?.volume?.(mixer?.getVoiceVolume() ?? 1)
  }, [mixer, sound.state.volumes, sound.state.muted])

  function stop(paint = true) {
    const current = playback.current
    playback.current = null
    current?.release?.()
    current?.stop()
    if (paint) setStatus('idle')
  }

  function claim(current: Playback) {
    if (playback.current !== current) return false
    current.release = mixer?.beginExternalVoice(() => { if (playback.current === current) stop() })
    return true
  }

  function start(line = text, source = track?.audioPath, speaker = browserVoice) {
    if (unavailable) return
    autoAttempt.current = true
    stop()
    setNote('')
    if (source) {
      const audio = new Audio(source)
      const failure = () => {
        if (playback.current !== file) return
        stop()
        if (speaker && synth && line === text) startBrowser(line, speaker)
        else setNote('등록 음원을 재생하지 못했어요. 글을 보며 계속할 수 있어요.')
      }
      const file: Playback = {
        stop: () => { audio.onplaying = audio.onended = audio.onerror = null; audio.pause() },
        pause: () => audio.pause(),
        resume: () => { void audio.play().catch(failure) },
        volume: (value) => { audio.volume = value },
      }
      playback.current = file
      file.volume?.(mixer?.getVoiceVolume() ?? 1)
      audio.onplaying = () => {
        if (playback.current !== file) return
        if (!file.release && !claim(file)) return
        setStatus('playing')
      }
      audio.onended = () => { if (playback.current === file) stop() }
      audio.onerror = failure
      setStatus('loading')
      file.resume()
    } else if (speaker && synth) startBrowser(line, speaker)
    else setNote('이 기기에는 한국어 음성이 없어요. 글로 계속 읽을 수 있어요.')
  }

  function startBrowser(line: string, voice: SpeechSynthesisVoice) {
    if (!synth) return
    const utterance = new SpeechSynthesisUtterance(line)
    utterance.lang = voice.lang
    utterance.voice = voice
    utterance.rate = rate
    utterance.volume = mixer?.getVoiceVolume() ?? 1
    const speech: Playback = {
      stop: () => synth.cancel(),
      pause: () => synth.pause(),
      resume: () => synth.resume(),
    }
    playback.current = speech
    utterance.onstart = () => {
      if (claim(speech)) setStatus('playing')
    }
    utterance.onend = () => { if (playback.current === speech) stop() }
    const failed = () => {
      if (playback.current !== speech) return
      stop()
      setNote('음성 재생을 시작하지 못했어요. 글로 계속 읽을 수 있어요.')
    }
    utterance.onerror = failed
    setStatus('loading')
    try { synth.speak(utterance) } catch { failed() }
  }

  function togglePause() {
    const current = playback.current
    if (!current) return
    if (status === 'paused') {
      if (!claim(current)) return
      current.resume()
      setStatus('playing')
    } else if (status === 'playing') {
      current.pause()
      current.release?.()
      current.release = undefined
      setStatus('paused')
    } else stop()
  }

  return <div className="performance-tts" data-voice-state={status}>
    <TheaterButton onClick={() => start()} disabled={unavailable} aria-label="대본 다시 듣기"><Volume2 aria-hidden="true" /> <span>다시 듣기</span></TheaterButton>
    {status !== 'idle' && <IconButton label={status === 'paused' ? '음성 이어서 재생' : status === 'loading' ? '음성 준비 취소' : '음성 일시 정지'} onClick={togglePause}>
      {status === 'paused' ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
    </IconButton>}
    <IconButton label="대본 음성 설정" onClick={() => setSettings(true)}><Settings2 aria-hidden="true" /></IconButton>
    {note && <span className="performance-voice-note" role="status">{note}</span>}
    <TheaterDialog open={settings} title="대본 음성 설정" onClose={() => setSettings(false)}>
      <div className="booking-settings">
        <label>읽기 속도 · {rate.toFixed(1)}배<input type="range" min="0.7" max="1.2" step="0.1" value={rate} onChange={(event) => onRateChange(Number(event.currentTarget.value))} /></label>
        {voices.length ? <label>한국어 브라우저 음성<select value={browserVoice?.voiceURI ?? ''} onChange={(event) => { stop(); onBrowserVoiceChange(event.currentTarget.value || null) }}>
          {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name}</option>)}
        </select></label> : <p>이 기기에서 사용할 수 있는 한국어 음성이 없어요.</p>}
        <label>등록된 장면 음성<select value={audioVoiceId ?? ''} onChange={(event) => { stop(); onAudioVoiceChange(event.currentTarget.value || null) }}>
          <option value="">브라우저 음성 사용</option>
          {audioVoices.map((voice) => <option key={voice.voiceId} value={voice.voiceId}>{voice.voiceName}</option>)}
        </select></label>
        <TheaterButton disabled={unavailable || !browserVoice} onClick={() => { stop(); setNote(''); if (browserVoice) startBrowser(TTS_PREVIEW_TEXT, browserVoice) }}><RotateCcw aria-hidden="true" /> 브라우저 음성 미리 듣기</TheaterButton>
        {audioVoiceId && <TheaterButton disabled={unavailable || !audioVoices.find((item) => item.voiceId === audioVoiceId)?.previewAudioPath}
          onClick={() => start(TTS_PREVIEW_TEXT, audioVoices.find((item) => item.voiceId === audioVoiceId)?.previewAudioPath)}>등록 음성 미리 듣기</TheaterButton>}
        {note && <p>{note}</p>}
      </div>
    </TheaterDialog>
  </div>
}

