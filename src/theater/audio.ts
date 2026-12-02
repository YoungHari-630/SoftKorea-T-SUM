export type AudioResult = 'played' | 'missing' | 'blocked' | 'error' | 'superseded'
export type AudioChannel = 'master' | 'bgm' | 'effect' | 'voice'
export interface TheaterAudioState {
  volumes: Record<AudioChannel, number>
  muted: boolean
  recording: boolean
  speaking: boolean
  bgmPlaying: boolean
}
interface Playback {
  source: AudioBufferSourceNode
  gain: GainNode
  url: string
}

const limitVolume = (value: number) => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
const autoplayBlocked = (cause: unknown) => cause instanceof DOMException && cause.name === 'NotAllowedError'

/** Web Audio 믹서는 화면·학습 상태와 독립적으로 음원, 믹싱, 전환 취소를 관리한다. */
export class TheaterAudio {
  private state: TheaterAudioState = { volumes: { master: .85, bgm: .58, effect: .7, voice: 1 }, muted: false, recording: false, speaking: false, bgmPlaying: false }
  private listeners = new Set<() => void>()
  private context: AudioContext | null = null
  private buses: Record<AudioChannel, GainNode> | null = null
  private duck: GainNode | null = null
  private loading = new Map<string, Promise<AudioBuffer>>()
  private abort = new AbortController()
  private bgm: Playback | null = null
  private voice: Playback | null = null
  private effects = new Set<Playback>()
  private retiring = new Set<Playback>()
  private externalVoice: { cancel: () => void } | null = null
  private latestVoice: string | undefined
  private bgmRequest = 0
  private voiceRequest = 0
  private effectEpoch = 0
  private closed = false

  getSnapshot = () => this.state
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }

  private update(patch: Partial<TheaterAudioState>) {
    this.state = { ...this.state, ...patch }
    const buses = this.buses
    if (buses && this.duck) {
      const { volumes, muted, recording, speaking } = this.state
      this.fade(buses.master, muted ? 0 : volumes.master, .06)
      this.fade(buses.bgm, volumes.bgm, .06)
      this.fade(buses.effect, recording ? 0 : volumes.effect, .06)
      this.fade(buses.voice, recording ? 0 : volumes.voice, .06)
      this.fade(this.duck, recording ? 0 : speaking ? .28 : 1, .16)
    }
    this.listeners.forEach((listener) => listener())
  }

  setVolume(channel: AudioChannel, value: number) { this.update({ volumes: { ...this.state.volumes, [channel]: limitVolume(value) } }) }
  setMuted(muted: boolean) { this.update({ muted }) }

  /** 클릭이나 키 입력 핸들러에서 먼저 호출해 자동 재생 제한을 처리한다. */
  async activate(): Promise<AudioResult> {
    if (this.closed) return 'superseded'
    if (typeof AudioContext === 'undefined') return 'blocked'
    try {
      if (!this.context) {
        const context = new AudioContext()
        const make = () => context.createGain()
        const buses = { master: make(), bgm: make(), effect: make(), voice: make() }
        const duck = make()
        buses.bgm.connect(duck).connect(buses.master)
        buses.effect.connect(buses.master)
        buses.voice.connect(buses.master)
        buses.master.connect(context.destination)
        this.context = context
        this.buses = buses
        this.duck = duck
        const { volumes, muted, recording, speaking } = this.state
        buses.master.gain.value = muted ? 0 : volumes.master
        buses.bgm.gain.value = volumes.bgm
        buses.effect.gain.value = recording ? 0 : volumes.effect
        buses.voice.gain.value = recording ? 0 : volumes.voice
        duck.gain.value = recording ? 0 : speaking ? .28 : 1
      }
      if (this.context.state !== 'running') {
        // 브라우저가 사용자 동작 전 resume을 대기시키더라도 화면은 계속 진행한다.
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          await Promise.race([this.context.resume(), new Promise<void>((resolve) => { timer = setTimeout(resolve, 800) })])
        } finally { clearTimeout(timer) }
      }
      return this.closed ? 'superseded' : this.context.state === 'running' ? 'played' : 'blocked'
    } catch (cause) { return this.closed ? 'superseded' : autoplayBlocked(cause) ? 'blocked' : 'error' }
  }

  private async getBuffer(url: string) {
    const cached = this.loading.get(url)
    if (cached) return cached
    const context = this.context
    if (!context) throw new Error('오디오 재생을 먼저 활성화해 주세요.')
    const request = fetch(url, { signal: this.abort.signal }).then((response) => {
      if (!response.ok) throw new Error('등록 음원에 접근할 수 없어요.')
      return response.arrayBuffer()
    }).then((data) => context.decodeAudioData(data))
    this.loading.set(url, request)
    try { return await request } finally { if (this.loading.get(url) === request) this.loading.delete(url) }
  }

  private fade(node: GainNode, target: number, seconds: number) {
    const now = this.context!.currentTime
    const value = node.gain
    if (typeof value.cancelAndHoldAtTime === 'function') value.cancelAndHoldAtTime(now)
    else {
      const current = value.value
      value.cancelScheduledValues(now)
      value.setValueAtTime(current, now)
    }
    if (seconds > 0) value.linearRampToValueAtTime(target, now + seconds)
    else value.setValueAtTime(target, now)
  }

  private makeTrack(url: string, buffer: AudioBuffer, channel: Exclude<AudioChannel, 'master'>, loop: boolean, initial: number) {
    const source = this.context!.createBufferSource()
    const gain = this.context!.createGain()
    gain.gain.value = initial
    source.buffer = buffer
    source.loop = loop
    source.connect(gain).connect(this.buses![channel])
    return { source, gain, url }
  }

  private detach({ source, gain }: Playback) { source.disconnect(); gain.disconnect() }
  private stop(track: Playback) {
    track.source.onended = null
    try { track.source.stop() } catch { /* 이미 끝난 음원은 연결만 해제한다. */ }
    this.detach(track)
  }

  private fadeOut(track: Playback, seconds: number) {
    if (!seconds) { this.stop(track); return }
    this.retiring.add(track)
    track.source.onended = () => { this.retiring.delete(track); this.detach(track) }
    this.fade(track.gain, 0, seconds)
    track.source.stop(this.context!.currentTime + seconds)
  }

  /** 새 BGM 준비가 끝날 때만 전환한다. 이전 요청이 늦게 도착해도 현재 공간을 덮지 않는다. */
  async setBgm(url?: string, fadeSeconds = .65): Promise<AudioResult> {
    if (this.closed) return 'superseded'
    const request = ++this.bgmRequest
    const seconds = Math.min(3, Math.max(0, Number.isFinite(fadeSeconds) ? fadeSeconds : .65))
    if (!url) { this.clearBgm(seconds); return 'missing' }
    if (this.bgm?.url === url) return 'played'
    const activation = await this.activate()
    if (request !== this.bgmRequest) return 'superseded'
    if (activation !== 'played') return activation
    try {
      const buffer = await this.getBuffer(url)
      if (this.closed || request !== this.bgmRequest) return 'superseded'
      const next = this.makeTrack(url, buffer, 'bgm', true, seconds ? 0 : 1)
      next.source.start()
      if (this.bgm) this.fadeOut(this.bgm, seconds)
      this.bgm = next
      this.fade(next.gain, 1, seconds)
      this.update({ bgmPlaying: true })
      return 'played'
    } catch {
      if (this.closed || request !== this.bgmRequest) return 'superseded'
      this.clearBgm(seconds)
      return 'error'
    }
  }

  private clearBgm(seconds: number) {
    if (this.bgm) this.fadeOut(this.bgm, seconds)
    this.bgm = null
    if (this.state.bgmPlaying) this.update({ bgmPlaying: false })
  }

  async playEffect(url?: string): Promise<AudioResult> {
    if (!url) return 'missing'
    if (this.state.recording) return 'blocked'
    const epoch = this.effectEpoch
    const ready = await this.activate()
    if (ready !== 'played') return ready
    try {
      const buffer = await this.getBuffer(url)
      if (this.closed || epoch !== this.effectEpoch) return 'superseded'
      const track = this.makeTrack(url, buffer, 'effect', false, 1)
      this.effects.add(track)
      track.source.onended = () => { this.effects.delete(track); this.detach(track) }
      track.source.start()
      return 'played'
    } catch { return this.closed || epoch !== this.effectEpoch ? 'superseded' : 'error' }
  }

  async playVoice(url?: string): Promise<AudioResult> {
    if (this.closed) return 'superseded'
    if (this.state.recording) return 'blocked'
    this.stopVoice()
    this.latestVoice = url
    if (!url) return 'missing'
    const request = this.voiceRequest
    const ready = await this.activate()
    if (request !== this.voiceRequest) return 'superseded'
    if (ready !== 'played') return ready
    try {
      const buffer = await this.getBuffer(url)
      if (this.closed || request !== this.voiceRequest) return 'superseded'
      const track = this.makeTrack(url, buffer, 'voice', false, 1)
      track.source.start()
      this.voice = track
      track.source.onended = () => {
        this.detach(track)
        if (this.voice === track) { this.voice = null; this.update({ speaking: false }) }
      }
      this.update({ speaking: true })
      return 'played'
    } catch { return this.closed || request !== this.voiceRequest ? 'superseded' : 'error' }
  }

  replayVoice() { return this.playVoice(this.latestVoice) }

  stopVoice() {
    this.voiceRequest += 1
    if (this.voice) this.stop(this.voice)
    this.voice = null
    const external = this.externalVoice
    this.externalVoice = null
    external?.cancel()
    if (this.state.speaking) this.update({ speaking: false })
  }

  /** 기존 브라우저 TTS를 연결할 때 사용하는 수명 관리 접점. 실제 발화와 볼륨 적용은 호출자가 담당한다. */
  beginExternalVoice(cancel: () => void) {
    if (this.closed || this.state.recording) return undefined
    this.stopVoice()
    const voice = { cancel }
    this.externalVoice = voice
    this.update({ speaking: true })
    return () => {
      if (this.externalVoice !== voice) return
      this.externalVoice = null
      this.update({ speaking: false })
    }
  }

  getVoiceVolume() {
    const { recording, muted, volumes } = this.state
    return recording || muted ? 0 : volumes.master * volumes.voice
  }

  /** 마이크 시작 후 음성·효과음을 정리하고, 마이크가 끝나면 BGM을 복원한다. */
  setRecording(recording: boolean) {
    if (this.closed || this.state.recording === recording) return
    if (recording) {
      this.stopVoice()
      this.effectEpoch += 1
      this.effects.forEach((track) => this.stop(track))
      this.effects.clear()
    }
    this.update({ recording })
  }

  dispose() {
    if (this.closed) return
    this.closed = true
    this.bgmRequest += 1
    this.effectEpoch += 1
    this.abort.abort()
    this.listeners.clear()
    this.stopVoice()
    this.clearBgm(0)
    this.effects.forEach((track) => this.stop(track))
    this.retiring.forEach((track) => this.stop(track))
    this.loading.clear()
    void this.context?.close().catch(() => undefined)
  }
}

