import { useEffect, useRef, useState } from 'react'
import { AudioLines, Play, Square } from 'lucide-react'
import type { AudioChannel, AudioResult } from '../theater/audio'
import { useTheaterAudio } from '../theater/audioReact'
import { getSpaceBgm, getTheaterAudio } from '../theater/assets'
import { Notice, PaperCard, TheaterButton } from '../theater/ui'
import { LabSection } from './LabSamples'

const labels: Record<AudioChannel, string> = { master: '전체', bgm: '배경 음악', effect: '효과음', voice: '이야기 음성' }
const tracks = [
  { id: 'lobby', label: '로비 배경 음악', registered: () => getSpaceBgm('lobby') },
  { id: 'stage', label: '무대 배경 음악', registered: () => getSpaceBgm('stage') },
  { id: 'effect', label: '종이 효과음', registered: () => getTheaterAudio('audio.paper', 'effect') },
  { id: 'voice', label: '안내 음성', registered: () => getTheaterAudio('audio.guide', 'voice') },
] as const
type TrackId = typeof tracks[number]['id']
const resultText: Record<Exclude<AudioResult, 'superseded'>, string> = {
  played: '재생을 시작했어요.',
  missing: '음원이 미등록 상태예요. 화면과 학습은 계속 사용할 수 있어요.',
  blocked: '지금은 재생할 수 없어요. 녹음 상태를 확인하거나 버튼을 눌러 다시 시도하세요.',
  error: '파일을 읽거나 재생하지 못했어요. 파일 형식을 확인해 주세요.',
}

/** 개발용 파일은 이 탭의 메모리에서만 재생을 검수한다. */
export function AudioLab() {
  const { audio, state } = useTheaterAudio()
  const localFiles = useRef(new Map<TrackId, { url: string; name: string }>())
  const [names, setNames] = useState<Partial<Record<TrackId, string>>>({})
  const [message, setMessage] = useState('음원을 선택하거나 미등록 처리를 확인해 보세요.')
  const lastAction = useRef(0)
  useEffect(() => {
    const urls = localFiles.current
    return () => urls.forEach(({ url }) => URL.revokeObjectURL(url))
  }, [])

  async function run(playback: Promise<AudioResult>, label?: string) {
    const action = ++lastAction.current
    setMessage('음원을 준비하고 있어요.')
    const result = await playback
    if (action === lastAction.current && result !== 'superseded') setMessage(result === 'played' && label ? `${label} · ${resultText[result]}` : resultText[result])
  }

  function loadLocal(id: TrackId, file?: File) {
    const previous = localFiles.current.get(id)
    if (previous) URL.revokeObjectURL(previous.url)
    if (file) localFiles.current.set(id, { url: URL.createObjectURL(file), name: file.name })
    else localFiles.current.delete(id)
    setNames((current) => ({ ...current, [id]: file?.name }))
  }

  return <LabSection title="오디오 믹서" subtitle="검수용 로컬 파일을 선택하면 채널별 재생·크로스페이드·더킹을 확인할 수 있습니다.">
    <div className="lab-audio-grid">
      <PaperCard title="채널별 음량">
        <div className="lab-sliders">{(Object.keys(labels) as AudioChannel[]).map((channel) => <label key={channel}><span>{labels[channel]}</span><output aria-hidden="true">{Math.round(state.volumes[channel] * 100)}%</output><input type="range" min={0} max={100} value={Math.round(state.volumes[channel] * 100)} onChange={(event) => audio?.setVolume(channel, Number(event.target.value) / 100)} /></label>)}</div>
        <div className="lab-actions lab-spaced"><TheaterButton selected={state.muted} onClick={() => audio?.setMuted(!state.muted)}>음소거</TheaterButton><TheaterButton selected={state.recording} onClick={() => audio?.setRecording(!state.recording)}>녹음 상태 모의 전환</TheaterButton></div>
        <div className="lab-audio-state" role="status"><AudioLines aria-hidden="true" /><span>{state.recording ? '녹음 상태 · 다른 오디오 차단' : state.speaking ? '이야기 음성 재생 · BGM 더킹' : state.bgmPlaying ? '배경 음악 반복 재생' : '대기 중'}</span></div>
      </PaperCard>
      <PaperCard title="등록 음원과 검수 파일">
        <div className="lab-tracks">{tracks.map((track) => {
          const registered = track.registered()
          return <div className="lab-track" key={track.id}>
            <label className="lab-file"><span>{track.label}</span><input type="file" accept="audio/*,.wav,.mp3,.ogg,.m4a" onChange={(event) => loadLocal(track.id, event.currentTarget.files?.[0])} /></label>
            <span className="lab-track-status">{names[track.id] ? `검수 파일 · ${names[track.id]}` : registered ? '등록됨' : '미등록'}</span>
            <TheaterButton aria-label={`${track.label} 재생`} disabled={!audio} onClick={() => {
              if (!audio) return
              const url = localFiles.current.get(track.id)?.url ?? registered
              void run(track.id === 'voice' ? audio.playVoice(url) : track.id === 'effect' ? audio.playEffect(url) : audio.setBgm(url), track.label)
            }}><Play aria-hidden="true" /> 재생</TheaterButton>
          </div>
        })}</div>
        <div className="lab-actions lab-spaced">
          <TheaterButton onClick={() => { if (audio) void run(audio.replayVoice()) }}>음성 다시 듣기</TheaterButton>
          <TheaterButton onClick={() => { lastAction.current += 1; audio?.stopVoice(); setMessage('이야기 음성을 멈췄어요.') }}><Square aria-hidden="true" /> 음성 정지</TheaterButton>
          <TheaterButton onClick={() => { lastAction.current += 1; void audio?.setBgm(); setMessage('배경 음악을 멈췄어요.') }}>음악 정지</TheaterButton>
        </div>
      </PaperCard>
    </div>
    <div className="lab-spaced" role="status"><Notice title={message} /></div>
  </LabSection>
}

