import { useEffect, useRef, useState } from 'react'
import { ArrowRight, MailOpen, Sparkles, Ticket, Volume2 } from 'lucide-react'
import { OpeningControls, startOpeningSound, useOpeningNarration, type OpeningSound } from '../components/OpeningControls'
import { OpeningRabbit } from '../components/OpeningRabbit'
import { StageCurtain, StageLight, Typewriter, useTransitionGate } from '../theater/motion'
import { TheaterButton, TheaterImage } from '../theater/ui'
import { openingScript } from '../theater/opening'
import type { PrologueOutcome } from '../services/prologueStorage'
import type { TTSPreferences } from '../services/ttsPreferences'
import './opening.css'

type Step = 'title' | 'envelope' | 'invitation' | 'welcome' | 'appointment'
type PrologueProps = {
  badgeEarned: boolean
  replaying: boolean
  ttsPreferences: TTSPreferences
  sound: OpeningSound
  onEarnBadge: () => void
  onExit: (outcome: PrologueOutcome) => void
}

/** 초대장과 임명은 극장 안내 상태로만 관리하고 학습 입력과 분리한다. */
export default function ProloguePage({ badgeEarned, replaying, ttsPreferences, sound, onEarnBadge, onExit }: PrologueProps) {
  const [step, setStep] = useState<Step>('title')
  const [instant, setInstant] = useState(false)
  const [entering, setEntering] = useState(false)
  const scene = useRef<HTMLElement>(null)
  const focus = useRef<HTMLHeadingElement>(null)
  const leaving = useRef(false)
  const beat = useTransitionGate()
  const entrance = useTransitionGate()
  const narration = useOpeningNarration(sound, ttsPreferences.browserVoiceURI, ttsPreferences.rate)

  useEffect(() => { focus.current?.focus({ preventScroll: true }) }, [step])
  useEffect(() => () => sound.audio?.stopVoice(), [sound.audio])

  function next(destination: Step, effect?: string) {
    if (leaving.current) return
    if (!beat.start(() => {
      if (leaving.current) return
      setInstant(false)
      setStep(destination)
      if (destination === 'appointment') onEarnBadge()
    }, scene.current)) return
    narration.stop()
    startOpeningSound(sound.audio, 'prologue', effect)
  }

  function enter(outcome: PrologueOutcome) {
    if (leaving.current) return
    leaving.current = true
    setEntering(true)
    narration.stop()
    startOpeningSound(sound.audio, 'lobby', 'audio.opening.curtain')
    entrance.start(() => onExit(outcome), scene.current)
  }

  const line = step === 'welcome' ? openingScript.welcome : openingScript.appointment
  const paper = step === 'invitation'
  const character = step === 'welcome' || step === 'appointment'

  return <main ref={scene} className="sk-scope opening opening--prologue" data-sk-space="prologue" data-opening-step={step} data-entering={entering || undefined}>
    <TheaterImage assetId="opening.stage" className="opening-backdrop" />
    <TheaterImage assetId="opening.ornament" className="opening-stage-ornament" />
    <StageLight lit={!entering} />
    <TheaterImage assetId="opening.light" className="opening-light-asset" />
    <div className="opening-toolbar">
      <span className="opening-controls"><OpeningControls sound={sound} space="prologue" /></span>
      <TheaterButton className="opening-skip" busy={entering} onClick={() => enter('skipped')}>건너뛰기</TheaterButton>
    </div>

    <div className="opening-center" key={step}>
      {step === 'title' && <section className="opening-title">
        <p className="opening-eyebrow"><Sparkles size={17} aria-hidden="true" /> {openingScript.subtitle}</p>
        <h1 ref={focus} tabIndex={-1}><TheaterImage assetId="opening.logo" alt={openingScript.title} className="opening-logo" fallback={openingScript.title} /></h1>
        <p>{replaying ? '초대장을 다시 열어 볼까요?' : '막이 오르면, 이야기가 살아 움직여요.'}</p>
        <TheaterButton tone="ticket" busy={beat.pending} onClick={() => next('envelope')}><Ticket aria-hidden="true" /> 극장 시작하기</TheaterButton>
      </section>}

      {step === 'envelope' && <section className="opening-invitation">
        <h1 ref={focus} tabIndex={-1}>초대장이 도착했어요</h1>
        <TheaterButton aria-label="초대장 봉투 열기" className="opening-envelope-button" busy={beat.pending} onClick={() => next('invitation', 'audio.paper')}>
          <span className="opening-envelope">
            <TheaterImage assetId="opening.envelope" className="opening-envelope-art" fallback={<i className="opening-envelope-fold" />} />
            <i className="opening-seal"><Sparkles aria-hidden="true" /></i>
          </span>
        </TheaterButton>
        <p className="opening-envelope-instruction"><MailOpen aria-hidden="true" /> 봉투를 눌러 초대장을 펼쳐요.</p>
      </section>}

      {paper && <section className="opening-letter">
        <TheaterImage assetId="opening.letter" className="opening-letter-art" />
        <div className="opening-letter-content">
          <Sparkles className="opening-letter-mark" aria-hidden="true" />
          <h1 ref={focus} tabIndex={-1}>{openingScript.invitation}</h1>
          <p><Typewriter parts={[{ id: 'letter', text: openingScript.letter }]} instant={instant} /></p>
          <div className="opening-buttons">
            <TheaterButton onClick={() => setInstant(true)} selected={instant}>전체 문장 보기</TheaterButton>
            <TheaterButton tone="primary" busy={beat.pending} onClick={() => next('welcome')}>초대에 응하기 <ArrowRight aria-hidden="true" /></TheaterButton>
          </div>
        </div>
      </section>}

      {character && <section className="opening-character" data-appointment={step === 'appointment'}>
        <div className="opening-character-art">
          <OpeningRabbit className="opening-rabbit" welcoming={step === 'welcome'} />
          {step === 'appointment' && <TheaterImage assetId="prologue.director-badge" className="opening-badge" alt="어린이 감독 배지" />}
        </div>
        <div className="opening-dialogue">
          <p className="opening-eyebrow">토끼 지배인</p>
          <h1 ref={focus} tabIndex={-1}>{step === 'welcome' ? '어서 오세요!' : replaying && badgeEarned ? '어린이 감독님' : '감독 임명식'}</h1>
          <p><Typewriter parts={[{ id: step, text: line }]} instant={instant} /></p>
          <div className="opening-line-tools">
            <TheaterButton onClick={() => setInstant(true)} selected={instant}>전체 문장 보기</TheaterButton>
            <TheaterButton onClick={() => narration.line(line, `audio.opening.${step}`)}><Volume2 aria-hidden="true" /> 안내 듣기</TheaterButton>
          </div>
          {narration.note && <p className="opening-voice-note" role="status">{narration.note}</p>}
          <div className="opening-buttons">
            {step === 'welcome' ? <TheaterButton tone="ticket" busy={beat.pending} onClick={() => next('appointment', 'audio.opening.badge')}>{badgeEarned ? '감독 배지 다시 보기' : '감독 임명 받기'} <ArrowRight aria-hidden="true" /></TheaterButton>
              : <TheaterButton tone="ticket" busy={entering} onClick={() => enter('completed')}>극장 입장하기 <ArrowRight aria-hidden="true" /></TheaterButton>}
          </div>
        </div>
      </section>}
    </div>

    <StageCurtain closed={entering} left="opening.curtain.left" right="opening.curtain.right" />
    {entering && <div className="opening-enter-status" role="status"><Sparkles aria-hidden="true" /> 극장이 문을 열고 있어요</div>}
  </main>
}
