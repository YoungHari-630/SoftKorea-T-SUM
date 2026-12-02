import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowLeft, BookOpen } from 'lucide-react'
import { OpeningControls, type OpeningSound } from './OpeningControls'
import StoryImage from './StoryImage'
import { NotebookMotion, StageCurtain, useReducedMotion, useTransitionGate } from '../theater/motion'
import { IconButton, TheaterButton, TheaterDialog, TheaterImage } from '../theater/ui'
import { getTheaterAudio } from '../theater/assets'
import { getCurtainCast, getStageDirection, performanceTiming, type StagePiece } from '../theater/performance'
import type { LearningSession, StoryAsset, StoryDefinition, StoryScene } from '../types'

type View = LearningSession['phase'] | 'curtain'
type Call = 'arrive' | 'bow' | 'closed'
type Advance = (action: () => void, next?: View) => void

/** 같은 장면의 인형 DOM을 유지해 읽기와 문제판 사이에서 인형을 실제로 이동시킨다. */
export function PerformanceFrame({ sound, session, story, scene, asset, step, view, shortCall, onCurtainDone, onExit, children }: {
  sound: OpeningSound; session: LearningSession; story: StoryDefinition; scene: StoryScene; asset?: StoryAsset;
  step: string; view: View; shortCall: boolean; onCurtainDone: () => void; onExit: () => void;
  children: (advance: Advance, pending: boolean, setPart: (part: number) => void) => ReactNode
}) {
  const [notebook, setNotebook] = useState(false)
  const [transitionTo, setTransitionTo] = useState<View | null>(null)
  const [cue, setCue] = useState({ scene: '', index: -1 })
  const [call, setCall] = useState<Call>('arrive')
  const frame = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const gate = useTransitionGate()
  const reduced = useReducedMotion()
  const audio = sound.audio
  const shift = reduced ? 0 : performanceTiming.shiftMs
  const duration = shortCall ? performanceTiming.repeatMs : 1
  const curtain = view === 'curtain'
  const stageView = transitionTo ?? view
  const activePart = view === 'story' && cue.scene === scene.id ? cue.index : -1
  const setPart = useCallback((index: number) => setCue((current) => current.scene === scene.id && current.index === index ? current : { scene: scene.id, index }), [scene.id])
  useLayoutEffect(() => { if (curtain) setCall('arrive') }, [curtain])

  useEffect(() => {
    if (content.current) content.current.inert = gate.pending
  }, [gate.pending])

  useEffect(() => {
    const focus = content.current?.querySelector<HTMLElement>('[data-performance-heading], h1')
    if (!focus) return
    focus.tabIndex = -1
    focus.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [step])

  useEffect(() => {
    if (!curtain) return
    const applause = getTheaterAudio('audio.stage.applause', 'effect')
    const finale = getTheaterAudio('audio.stage.finale', 'effect')
    const arrive = reduced ? 160 : performanceTiming.arriveMs * duration
    const close = reduced ? 380 : arrive + performanceTiming.bowMs * duration
    const end = close + (reduced ? 180 : performanceTiming.closeMs)
    audio?.stopVoice()
    const toBow = window.setTimeout(() => { setCall('bow'); if (applause) void audio?.playEffect(applause) }, arrive)
    const toClose = window.setTimeout(() => { setCall('closed'); if (finale) void audio?.playEffect(finale) }, close)
    const finish = window.setTimeout(onCurtainDone, end)
    return () => { window.clearTimeout(toBow); window.clearTimeout(toClose); window.clearTimeout(finish) }
  }, [audio, curtain, duration, onCurtainDone, reduced])

  function advance(action: () => void, next?: View) {
    if (!gate.start(() => { setTransitionTo(null); action() }, frame.current)) return
    if (!reduced) setTransitionTo(next ?? null)
  }

  const style = { '--sk-time-space': shift + 'ms', '--stage-line-time': performanceTiming.lineMs + 'ms', '--show-bow-time': (reduced ? 0 : performanceTiming.bowMs * duration) + 'ms' } as CSSProperties
  return <div ref={frame} className="sk-scope performance" data-sk-space="stage" data-phase={view} data-leaving={gate.pending} style={style}>
    <header className="performance-top">
      <div><IconButton label="극장 로비로" disabled={gate.pending || curtain} onClick={onExit}><ArrowLeft aria-hidden="true" /></IconButton></div>
      <span className="performance-show-name">{story.title}{session.isDemo && <small>시연</small>}</span>
      <div className="performance-tools">
        <OpeningControls sound={sound} space="stage" />
        <IconButton label="감독 수첩" onClick={() => { audio?.stopVoice(); setNotebook(true) }} disabled={gate.pending || curtain || sound.state.recording}><BookOpen aria-hidden="true" /></IconButton>
      </div>
    </header>
    <div className="performance-layout">
      <PuppetStage story={story} scene={scene} asset={asset} phase={stageView} part={activePart} call={curtain ? call : view === 'result' ? 'closed' : undefined} />
      <div className="performance-content" ref={content} aria-busy={gate.pending}>
        {curtain ? <div className="curtain-directions"><h1 data-performance-heading>{call === 'closed' ? '막이 내려요' : '커튼콜'}</h1>
          <TheaterButton onClick={onCurtainDone}>공연 완료 화면으로</TheaterButton></div>
          : children(advance, gate.pending, setPart)}
      </div>
    </div>
    <TheaterDialog open={notebook} title="감독 수첩" onClose={() => setNotebook(false)}>
      <NotebookMotion open={notebook} page="cover"><div className="performance-notebook"><BookOpen aria-hidden="true" /><p>수첩은 준비 중이에요. 닫으면 보고 있던 장면이나 쓰던 답으로 돌아가요.</p></div></NotebookMotion>
    </TheaterDialog>
  </div>
}

const depthOrder = { sky: 0, far: 1, middle: 2, prop: 3, cast: 4, foreground: 5 }

/** 같은 인형과 배경은 본 무대, 인사, 분기 미리보기에서 사용한다. */
export function PuppetPiece({ piece, highlighted = false, index = 0, count = 1 }: { piece: StagePiece; highlighted?: boolean; index?: number; count?: number }) {
  const position = piece.position
  const inLeft = index % 2 === 0
  const edgeSlot = Math.floor(index / 2)
  const style = {
    '--puppet-x': position ? (position[0] * 100) + '%' : undefined,
    '--puppet-y': position ? (position[1] * 100) + '%' : undefined,
    '--puppet-h': piece.height ? (piece.height * 100) + '%' : undefined,
    '--piece-layer': depthOrder[piece.depth],
    '--wing-x': inLeft ? '10.1%' : '89.9%',
    '--wing-bottom': Math.max(36, 89 - edgeSlot * 24) + '%',
    '--curtain-x': (50 + (index - (count - 1) / 2) * Math.min(22, 62 / Math.max(1, count - 1))) + '%',
  } as CSSProperties
  return <span className="performance-piece" data-depth={piece.depth} data-placement={position ? 'placed' : 'cover'} data-actor={piece.actor}
    data-pose={piece.pose} data-faced={piece.face} data-speaking={highlighted || undefined} style={style}>
    <TheaterImage assetId={piece.assetId} alt="" className="performance-art" />
  </span>
}

/** 전용 무대가 없으면 기존 장면 삽화를 표시한다. 커튼콜 배역도 등록된 현재 무대로 대체할 수 있다. */
function PuppetStage({ story, scene, asset, phase, part, call }: { story: StoryDefinition; scene: StoryScene; asset?: StoryAsset; phase: View; part: number; call?: Call }) {
  const direction = getStageDirection(story.id, story.version, scene.id)
  let pieces = direction?.pieces ?? []
  for (const [cue, pose] of Object.entries(direction?.cues ?? {})) {
    if (Number(cue) <= part) pieces = pose
  }
  if (call) {
    const company = getCurtainCast(story.id, story.version)
    if (company) pieces = [...pieces.filter((piece) => piece.depth !== 'cast'), ...company]
  }
  const activeActor = direction?.speakers?.[part]?.actor
  const cast = pieces.filter((piece) => piece.depth === 'cast')
  // 문제판 좌우에는 현재 배역만 배치한다. DOM 순서는 이전 장면과 같은 배우 ID를 유지한다.
  const castOrder = [...cast].sort((a, b) => (a.position?.[0] ?? .5) - (b.position?.[0] ?? .5))
  return <section className="performance-stage" data-stage-phase={phase} data-light={direction?.light ?? 'sun'} data-curtain-step={call} aria-label="종이 인형극 무대">
    <div key={scene.id} className="performance-set" role="img" aria-label={asset?.altText || scene.title}>
      <div aria-hidden="true" className="performance-fallback"><StoryImage src={asset?.imagePath ?? ''} alt="" title={scene.title} /></div>
      {pieces.map((piece, index) => <PuppetPiece key={piece.actor ?? piece.assetId + '-' + index} piece={piece} highlighted={Boolean(activeActor && activeActor === piece.actor)} index={piece.depth === 'cast' ? castOrder.indexOf(piece) : 0} count={cast.length} />)}
      <div className="performance-light" aria-hidden="true" />
    </div>
    <i className="performance-wing performance-wing--left" aria-hidden="true" />
    <i className="performance-wing performance-wing--right" aria-hidden="true" />
    <i className="performance-footlights" aria-hidden="true" />
    {call && <StageCurtain closed={call === 'closed'} left="opening.curtain.left" right="opening.curtain.right" />}
  </section>
}

