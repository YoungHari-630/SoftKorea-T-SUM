import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, BookOpen, CircleHelp, Clapperboard, DoorOpen, Frame, PenLine, Sparkles, X } from 'lucide-react'
import { OpeningControls, startOpeningSound, type OpeningSound } from '../components/OpeningControls'
import { OpeningRabbit } from '../components/OpeningRabbit'
import { MotionPresence, NotebookMotion, StageCamera, StageCurtain, useTransitionGate } from '../theater/motion'
import { IconButton, TheaterButton, TheaterDialog, TheaterImage } from '../theater/ui'
import { lobbyDestinations, openingScript, type LobbyDestination } from '../theater/opening'
import './opening.css'

const entranceIcons = { practice: PenLine, stage: DoorOpen, archive: Frame, notebook: BookOpen }
const effects = { practice: 'audio.opening.door', stage: 'audio.opening.curtain', archive: 'audio.opening.door', notebook: 'audio.paper' }

interface LobbyProps {
  sound: OpeningSound
  firstEntry: boolean
  resumeLabel?: string
  onEnterStage: () => void
  onResume: () => void
  onReplay: () => void
}

/** 종이 무대의 배경 좌표에 공간 입구를 얹고 기존 도서관에만 학습 진입을 연결한다. */
export default function LobbyPage({ sound, firstEntry, resumeLabel, onEnterStage, onResume, onReplay }: LobbyProps) {
  const root = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const helpTrigger = useRef<HTMLButtonElement>(null)
  const [help, setHelp] = useState(false)
  const [target, setTarget] = useState<LobbyDestination | null>(null)
  const [preview, setPreview] = useState<LobbyDestination | null>(null)
  const gate = useTransitionGate()
  const focused = lobbyDestinations.find((entry) => entry.id === target)
  const details = lobbyDestinations.find((entry) => entry.id === preview)

  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])

  function closeHelp() {
    setHelp(false)
    helpTrigger.current?.focus({ preventScroll: true })
  }

  function visit(id: LobbyDestination) {
    if (target || preview) return
    if (!gate.start(() => {
      if (id === 'stage') onEnterStage()
      else setPreview(id)
    }, root.current)) return
    setHelp(false)
    setTarget(id)
    startOpeningSound(sound.audio, 'lobby', effects[id])
  }

  function closePreview() {
    setPreview(null)
    setTarget(null)
  }

  return <main ref={root} className="sk-scope opening opening--lobby" data-sk-space="lobby" data-lobby-target={target ?? undefined} onKeyDown={(event) => {
    if (event.key === 'Escape' && help && !event.defaultPrevented) { event.preventDefault(); closeHelp() }
  }}>
    <header className="lobby-header">
      <div className="lobby-heading">
        <p><Sparkles size={16} aria-hidden="true" /> {firstEntry ? '어서 오세요, 감독님' : '다시 오셨군요, 감독님'}</p>
        <h1 ref={title} tabIndex={-1}>극장 로비</h1>
      </div>
      <div className="lobby-controls">
        <OpeningControls sound={sound} space="lobby" />
        <IconButton label="프롤로그 다시 보기" onClick={onReplay}><Clapperboard aria-hidden="true" /></IconButton>
        {resumeLabel && <TheaterButton tone="paper" onClick={onResume}>{resumeLabel} <ArrowRight aria-hidden="true" /></TheaterButton>}
      </div>
    </header>

    <div className="lobby-scene" aria-label="극장 공간">
      <StageCamera zoom={focused ? 1.12 : 1} x={focused ? (.5 - focused.target[0]) * 16 : 0} y={focused ? (.5 - focused.target[1]) * 13 : 0}>
        <TheaterImage assetId="lobby.backdrop" className="lobby-art" fallback={<span className="lobby-art-fallback" />} />
        <div className="lobby-light" data-lit={target === 'practice' || target === 'archive'} data-room={target ?? undefined} aria-hidden="true" />
        <div className="lobby-hotspots">
          {lobbyDestinations.map((entry) => {
            const Icon = entranceIcons[entry.id]
            const location = {
              '--spot-x': `${entry.position[0] * 100}%`, '--spot-y': `${entry.position[1] * 100}%`,
              '--spot-w': `${entry.size[0] * 100}%`, '--spot-h': `${entry.size[1] * 100}%`,
            } as CSSProperties
            return <button type="button" key={entry.id} style={location} className={`lobby-spot lobby-spot--${entry.id}`}
              aria-label={entry.title} aria-disabled={gate.pending || undefined} data-active={target === entry.id || undefined} onClick={() => visit(entry.id)}>
              {entry.id === 'notebook' ? <TheaterImage assetId={entry.art} className="lobby-book" fallback={<><span className="lobby-book-cover"><BookOpen aria-hidden="true" /></span><span className="lobby-book-ribbon" /></>} />
                : <TheaterImage assetId={entry.art} className="lobby-door-art" fallback={<i className="lobby-door-leaf" />} />}
              <span className="lobby-sign"><TheaterImage assetId={`lobby.sign.${entry.id}`} className="lobby-sign-art" /><Icon aria-hidden="true" /> {entry.title}</span>
            </button>
          })}
        </div>
        <button className="lobby-rabbit-button" type="button" ref={helpTrigger} aria-label="토끼 지배인 도움말" aria-expanded={help} aria-controls="lobby-help" onClick={() => help ? closeHelp() : setHelp(true)}>
          <OpeningRabbit className="lobby-rabbit" />
          <span className="lobby-rabbit-help"><CircleHelp aria-hidden="true" /></span>
        </button>
      </StageCamera>
      <div id="lobby-help" className="lobby-help"><MotionPresence visible={help} effect="rise">
        <div className="lobby-help-paper"><div><strong>토끼 지배인</strong><p role="status">{help ? openingScript.lobbyHelp : ''}</p></div><IconButton label="도움말 닫기" onClick={closeHelp}><X aria-hidden="true" /></IconButton></div>
      </MotionPresence></div>
      {target === 'stage' && <div className="lobby-entry-curtain"><StageCurtain closed left="opening.curtain.left" right="opening.curtain.right" /><p role="status">동화 극장으로 들어가고 있어요</p></div>}
    </div>

    <TheaterDialog open={Boolean(details)} title={details?.title ?? ''} onClose={closePreview}>
      {details && (details.id === 'notebook'
        ? <NotebookMotion open={Boolean(details)} page="cover"><div className="lobby-notebook-preview"><BookOpen aria-hidden="true" /><p>{details.description}</p></div></NotebookMotion>
        : <div className="lobby-room-note" data-room={details.id}><strong>준비 중</strong><p>{details.description}</p></div>)}
    </TheaterDialog>
  </main>
}
