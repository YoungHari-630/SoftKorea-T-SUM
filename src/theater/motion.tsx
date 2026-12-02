/// <reference lib="es2022.intl" />
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { TheaterImage } from './ui'
import type { AssetLayer } from './assets'
import './motion.css'

const motionQuery = '(prefers-reduced-motion: reduce)'
function subscribeMotion(change: () => void) {
  const media = window.matchMedia(motionQuery)
  media.addEventListener('change', change)
  return () => media.removeEventListener('change', change)
}
export function useReducedMotion(force = false) {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => false) || force
}

function tokenMilliseconds(element: HTMLElement | null, name: string, fallback: number) {
  if (!element) return fallback
  const value = getComputedStyle(element).getPropertyValue(name).trim()
  const number = Number.parseFloat(value)
  return Number.isFinite(number) ? Math.max(0, number * (value.endsWith('ms') ? 1 : 1000)) : fallback
}

/** 전환에 성공한 한 번의 입력만 완료 처리한다. 건너뛰기와 타이머는 같은 완료 경로를 쓴다. */
export function useTransitionGate(forceReduced = false) {
  const reduced = useReducedMotion(forceReduced)
  const [pending, setPending] = useState(false)
  const active = useRef<{ timer: number; complete: () => void } | null>(null)
  const locked = useRef(false)

  function finish() {
    const job = active.current
    if (!job) return
    active.current = null
    window.clearTimeout(job.timer)
    setPending(false)
    // 같은 이벤트 흐름의 연속 요청이 완료 콜백을 다시 실행하지 않도록 한다.
    try { job.complete() } finally { queueMicrotask(() => { locked.current = false }) }
  }

  useEffect(() => { if (reduced) finish() }, [reduced])
  useEffect(() => () => { if (active.current) window.clearTimeout(active.current.timer); active.current = null; locked.current = false }, [])

  function start(complete: () => void, element?: HTMLElement | null) {
    if (locked.current) return false
    locked.current = true
    const delay = reduced ? 0 : tokenMilliseconds(element ?? null, '--sk-time-space', 640)
    if (delay === 0) {
      active.current = { timer: 0, complete }
      finish()
    } else {
      setPending(true)
      active.current = { timer: window.setTimeout(finish, delay), complete }
    }
    return true
  }
  return { pending, start, skip: finish }
}

export function MotionPresence({ visible, effect = 'rise', children }: { visible: boolean; effect?: 'fade' | 'rise' | 'scale'; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (panel.current) panel.current.inert = !visible }, [visible])
  return <div ref={panel} className="sk-presence" data-visible={visible} data-effect={effect} aria-hidden={!visible || undefined}>{children}</div>
}

export function StageCurtain({ closed, left = 'stage.curtain.left', right = 'stage.curtain.right' }: { closed: boolean; left?: string; right?: string }) {
  return <div className="sk-curtain" data-closed={closed} aria-hidden="true">
    <TheaterImage assetId={left} className="sk-curtain-left" fallback={<i className="sk-curtain-paper" />} />
    <TheaterImage assetId={right} className="sk-curtain-right" fallback={<i className="sk-curtain-paper" />} />
  </div>
}

export function StageCamera({ x = 0, y = 0, zoom = 1, children }: { x?: number; y?: number; zoom?: number; children: ReactNode }) {
  return <div className="sk-camera" style={{ '--sk-pan-x': `${x}%`, '--sk-pan-y': `${y}%`, '--sk-zoom': zoom } as CSSProperties}>{children}</div>
}

export function StageLayer({ layer, x = 0, y = 0, depth = 1, children }: { layer: AssetLayer; x?: number; y?: number; depth?: number; children: ReactNode }) {
  return <div className="sk-layer" data-layer={layer} style={{ '--sk-layer-x': `${x * depth}%`, '--sk-layer-y': `${y * depth}%` } as CSSProperties}>{children}</div>
}

export function StageLight({ lit }: { lit: boolean }) {
  return <div className="sk-stage-light" data-lit={lit} aria-hidden="true" />
}

export function NotebookMotion({ open, page, children }: { open: boolean; page: string | number; children: ReactNode }) {
  const shell = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (shell.current) shell.current.inert = !open }, [open])
  return <div ref={shell} className="sk-notebook-motion" data-open={open} aria-hidden={!open || undefined}><div className="sk-page-turn" key={page}>{children}</div></div>
}

export function DialogueMotion({ run, children }: { run: number; children: ReactNode }) {
  return <div className="sk-dialogue-motion" key={run}>{children}</div>
}

export function Staggered({ run, items }: { run: number; items: ReadonlyArray<{ id: string; content: ReactNode }> }) {
  return <div className="sk-stagger" key={run}>{items.map((item, index) => <div key={item.id} style={{ '--sk-step': index } as CSSProperties}>{item.content}</div>)}</div>
}

export interface TypewriterPart { id: string; text: string; onWord?: () => void; label?: string; block?: boolean; portrait?: ReactNode }
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null
export function graphemes(text: string) {
  // 오래된 브라우저에서는 문장 전체를 표시해 조합 중인 한글을 분리하지 않는다.
  return segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : [text]
}

/** 문장 길이와 줄바꿈을 고정하고, 화면 읽기 도구에는 완성 문장을 한 번에 제공한다. */
export function Typewriter({ parts, run = 0, instant = false, reduced = false, onPartChange }: { parts: ReadonlyArray<TypewriterPart>; run?: number; instant?: boolean; reduced?: boolean; onPartChange?: (part: number) => void }) {
  return <TypewriterRun key={JSON.stringify([run, parts.map(({ id, text }) => [id, text])])} parts={parts} instant={instant} forceReduced={reduced} onPartChange={onPartChange} />
}

function TypewriterRun({ parts, instant, forceReduced, onPartChange }: { parts: ReadonlyArray<TypewriterPart>; instant: boolean; forceReduced: boolean; onPartChange?: (part: number) => void }) {
  const node = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotion(forceReduced)
  const [count, setCount] = useState(0)
  const [finishedEarly, setFinishedEarly] = useState(false)
  const rows = useMemo(() => parts.map((part) => ({ ...part, letters: graphemes(part.text) })), [parts])
  const length = rows.reduce((sum, part) => sum + part.letters.length, 0)
  const immediate = instant || reduced
  const complete = immediate || finishedEarly || count >= length
  let boundary = 0
  const active = complete ? -1 : rows.findIndex((part) => {
    boundary += part.letters.length
    return count < boundary
  })
  useEffect(() => { onPartChange?.(active) }, [active, onPartChange])
  useEffect(() => {
    if (immediate) { setFinishedEarly(true); return }
    if (complete) return
    const delay = tokenMilliseconds(node.current, '--sk-time-word', 46)
    if (!delay) { setFinishedEarly(true); return }
    const timer = window.setInterval(() => setCount((previous) => Math.min(length, previous + 1)), delay)
    return () => window.clearInterval(timer)
  }, [complete, immediate, length])
  let offset = 0
  return <span ref={node} className="sk-typewriter" data-complete={complete}>
    {!complete && <span className="sk-sr-only">{parts.map((part) => (part.label ? part.label + ' · ' : '') + part.text + (part.block ? ' ' : '')).join('')}</span>}
    <span aria-hidden={!complete || undefined}>{rows.map((part, index) => {
      const end = offset + part.letters.length
      const visible = Math.max(0, Math.min(count - offset, part.letters.length))
      offset = end
      const content = complete ? part.text : <>{part.letters.slice(0, visible).join('')}<span className="sk-unrevealed">{part.letters.slice(visible).join('')}</span></>
      if (part.onWord) return <button key={part.id} type="button" className="sk-script-word" disabled={!complete} onClick={part.onWord}>{content}</button>
      return <span key={part.id} className={part.block ? 'sk-script-block' : undefined} data-voiced={part.portrait ? true : undefined} data-current={part.portrait && active === index ? true : undefined}>
        {part.label && <b className="sk-script-speaker">{part.portrait}{part.label}</b>}{content}
      </span>
    })}</span>
  </span>
}

/** 명시적으로 지정한 영역만 가로 제스처를 받고 세로 스크롤과 입력 요소는 유지한다. */
export function useHorizontalSwipe(onSwipe: (direction: 'left' | 'right') => void) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null)
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      start.current = null
      if (!event.isPrimary || event.pointerType !== 'touch' || !(event.target instanceof Element) || event.target.closest('button,a,input,textarea,select,canvas,[data-no-swipe]')) return
      start.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    },
    onPointerCancel() { start.current = null },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const initial = start.current
      start.current = null
      if (!initial || initial.id !== event.pointerId) return
      const dx = event.clientX - initial.x
      const dy = event.clientY - initial.y
      if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.35) onSwipe(dx < 0 ? 'left' : 'right')
    },
  }
}

