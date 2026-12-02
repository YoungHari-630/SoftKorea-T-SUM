import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { AlertCircle, ArrowLeft, BookOpen, Check, CircleHelp, LoaderCircle, Settings, Volume2, VolumeX, X } from 'lucide-react'
import { resolveTheaterAsset, theaterAssetUrl, theaterAssets, type TheaterSpace } from './assets'
import './tokens.css'
import './ui.css'

type ButtonTone = 'primary' | 'paper' | 'wood' | 'ticket'
interface TheaterButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: ButtonTone
  busy?: boolean
  selected?: boolean
}

/** 공통 버튼의 재질과 선택·로딩 상태를 표현한다. 행동은 호출자가 연결한다. */
export function TheaterButton({ tone = 'paper', busy, selected, disabled, type = 'button', children, className = '', ...props }: TheaterButtonProps) {
  return <button {...props} type={type} disabled={disabled} aria-pressed={selected ?? props['aria-pressed']} aria-busy={busy || undefined} aria-disabled={busy || disabled || undefined}
    className={`sk-button sk-button--${tone} ${className}`} onClick={busy ? (event) => { event.preventDefault(); event.stopPropagation() } : props.onClick} onKeyDown={busy ? (event) => { if (event.key === 'Enter' || event.key === ' ') event.preventDefault() } : props.onKeyDown}>
    {busy && <LoaderCircle className="sk-spinner" aria-hidden="true" />} {children}
  </button>
}

export function IconButton({ label, children, ...props }: TheaterButtonProps & { label: string }) {
  return <TheaterButton {...props} className={`sk-icon-button ${props.className ?? ''}`} aria-label={label} title={label}>{children}</TheaterButton>
}

export function AnswerOption({ marker, state = 'idle', children, className = '', ...props }: TheaterButtonProps & { marker: string; state?: 'idle' | 'selected' | 'correct' | 'retry' }) {
  return <TheaterButton {...props} selected={state !== 'idle'} className={`sk-option ${className}`} data-state={state}>
    <span className="sk-option-marker" aria-hidden="true">{marker}</span><span>{children}</span>
    {state === 'correct' && <span className="sk-option-state"><Check aria-hidden="true" /> 정답</span>}
    {state === 'retry' && <span className="sk-option-state">다시 생각해 봐요</span>}
  </TheaterButton>
}

export function PaperCard({ title, children, emphasized = false, className = '' }: { title?: string; children: ReactNode; emphasized?: boolean; className?: string }) {
  return <div className={`sk-card ${className}`} data-emphasized={emphasized || undefined}>{title && <h3>{title}</h3>}{children}</div>
}

export function Notice({ title, children, state = 'info' }: { title: string; children?: ReactNode; state?: 'info' | 'loading' | 'error' | 'success' }) {
  const Icon = state === 'loading' ? LoaderCircle : state === 'error' || state === 'info' ? AlertCircle : Check
  return <aside className="sk-notice" data-state={state} role={state === 'error' ? 'alert' : state === 'loading' ? 'status' : undefined}>
    <Icon className={state === 'loading' ? 'sk-spinner' : undefined} aria-hidden="true" />
    <div><strong>{title}</strong>{children && <div>{children}</div>}</div>
  </aside>
}

/** 브라우저 대화상자로 배경 조작과 초점을 관리하고 닫힐 때 호출 요소로 돌아간다. */
export function TheaterDialog({ open, title, children, onClose, onConfirm, confirmLabel = '확인' }: { open: boolean; title: string; children: ReactNode; onClose: () => void; onConfirm?: () => void; confirmLabel?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const submitted = useRef(false)
  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    submitted.current = false
    node.showModal()
    return () => { if (node.open) node.close(); if (opener?.isConnected) opener.focus() }
  }, [open])
  return <dialog ref={dialog} className="sk-dialog" aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose() }}>
    <header><h2 id={titleId}>{title}</h2><IconButton label="닫기" onClick={onClose}><X aria-hidden="true" /></IconButton></header>
    <div className="sk-dialog-body">{children}</div>
    {onConfirm && <footer><TheaterButton autoFocus onClick={onClose}>취소</TheaterButton><TheaterButton tone="primary" onClick={() => {
      if (submitted.current) return
      submitted.current = true
      onConfirm()
      onClose()
    }}>{confirmLabel}</TheaterButton></footer>}
  </dialog>
}

export function Bookmark({ active, children, ...props }: TheaterButtonProps & { active: boolean }) {
  return <TheaterButton {...props} selected={active} className="sk-bookmark">{children}</TheaterButton>
}

export function TheaterProgress({ label, value, max }: { label: string; value?: number; max: number }) {
  const id = useId()
  const total = Number.isFinite(max) && max > 0 ? max : 1
  const current = value !== undefined && Number.isFinite(value) ? Math.max(0, Math.min(total, value)) : undefined
  return <div className="sk-progress"><label htmlFor={id}>{label}</label><span aria-hidden="true">{current === undefined ? '진행 중' : `${current} / ${total}`}</span><progress id={id} max={total} value={current} /></div>
}

export function TheaterImage({ assetId, alt, className = '', style, fallback }: { assetId: string; alt?: string; className?: string; style?: CSSProperties; fallback?: ReactNode }) {
  return <RegisteredImage key={assetId} assetId={assetId} alt={alt} className={className} style={style} fallback={fallback} />
}

function RegisteredImage({ assetId, alt, className, style, fallback }: { assetId: string; alt?: string; className: string; style?: CSSProperties; fallback?: ReactNode }) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())
  const asset = resolveTheaterAsset(assetId, failed)
  const description = alt ?? theaterAssets[assetId]?.alt ?? asset?.alt ?? ''
  const placement: CSSProperties = {}
  if (asset?.pivot) placement.transformOrigin = `${asset.pivot[0] * 100}% ${asset.pivot[1] * 100}%`
  if (asset?.position) {
    const [x, y] = asset.position
    Object.assign(placement, { position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%` })
  }
  if (!asset) return <span className={`${fallback ? '' : 'sk-image-fallback'} ${className}`} style={{ ...placement, ...style }} aria-hidden={description ? undefined : true}>{fallback ?? description}</span>
  return <img className={className} src={theaterAssetUrl(asset.path)} alt={description} width={asset.size?.[0]} height={asset.size?.[1]} style={{ ...placement, ...style }}
    onError={() => setFailed((previous) => new Set([...previous, asset.id]))} />
}

/** 등록 전에는 종이 조각으로 만든 임시 토끼를 보여 준다. */
export function RabbitPortrait({ className, assetId = 'guide.rabbit' }: { className?: string; assetId?: string }) {
  return <TheaterImage assetId={assetId} className={className} alt="" fallback={
    <span className="sk-rabbit-cutout"><i className="sk-rabbit-body" /><i className="sk-rabbit-ear sk-rabbit-ear--left" /><i className="sk-rabbit-ear sk-rabbit-ear--right" /><i className="sk-rabbit-face"><b /><b /><i /></i><i className="sk-rabbit-bow" /></span>
  } />
}

export function RabbitGuide({ name = '토끼 지배인', children, action }: { name?: string; children: ReactNode; action?: ReactNode }) {
  return <aside className="sk-guide" aria-label={name}>
    <RabbitPortrait className="sk-guide-image" />
    <div><strong>{name}</strong><div>{children}</div>{action && <div className="sk-guide-action">{action}</div>}</div>
  </aside>
}

export interface SpaceActions {
  back?: () => void
  sound?: () => void
  muted?: boolean
  settings?: () => void
  notebook?: () => void
}

interface TheaterLayoutProps {
  space: TheaterSpace
  title: string
  actions?: SpaceActions
  stage: ReactNode
  guide?: { open: boolean; onOpenChange: (open: boolean) => void; message: ReactNode }
  scriptActions?: ReactNode
  children?: ReactNode
}

/** 상단 조작, 전체 폭 무대, 하단 대본을 잇는다. 호출형 안내는 무대 가장자리의 장식 영역에 표시한다. */
export function TheaterLayout({ space, title, actions, stage, guide, scriptActions, children }: TheaterLayoutProps) {
  const guideId = useId()
  const guidePanel = useRef<HTMLDivElement>(null)
  const guideTrigger = useRef<HTMLSpanElement>(null)
  const guideOpen = guide?.open ?? false
  useLayoutEffect(() => {
    const node = guidePanel.current
    if (!node) return
    const hadFocus = node.contains(document.activeElement)
    node.inert = !guideOpen
    if (guideOpen) node.focus({ preventScroll: true })
    else if (hadFocus) guideTrigger.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [guideOpen])

  function dismissGuide() {
    guide?.onOpenChange(false)
    guideTrigger.current?.querySelector('button')?.focus({ preventScroll: true })
  }

  return <section className="sk-layout" data-sk-space={space} aria-label={title} onKeyDown={(event) => {
    if (event.key === 'Escape' && guideOpen && !event.defaultPrevented) {
      event.preventDefault()
      dismissGuide()
    }
  }}>
    <header className="sk-layout-bar">
      {actions?.back && <IconButton label="뒤로 가기" onClick={actions.back}><ArrowLeft aria-hidden="true" /></IconButton>}
      <strong>{title}</strong>
      <div className="sk-layout-actions">
        {actions?.sound && <IconButton label="음소거" selected={actions.muted} onClick={actions.sound}>{actions.muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}</IconButton>}
        {actions?.settings && <IconButton label="설정" onClick={actions.settings}><Settings aria-hidden="true" /></IconButton>}
        {actions?.notebook && <IconButton label="감독 수첩" onClick={actions.notebook}><BookOpen aria-hidden="true" /></IconButton>}
        {guide && <span ref={guideTrigger}><IconButton label="도움말" aria-expanded={guideOpen} aria-controls={guideId} onClick={() => guideOpen ? dismissGuide() : guide.onOpenChange(true)}><CircleHelp aria-hidden="true" /></IconButton></span>}
      </div>
    </header>
    <div className="sk-layout-stage">
      {stage}
      {guide && <div id={guideId} ref={guidePanel} className="sk-stage-guide" role="region" aria-label="토끼 지배인 안내" tabIndex={-1} data-open={guideOpen} aria-hidden={!guideOpen || undefined}>
        <RabbitPortrait className="sk-stage-guide-portrait" />
        <div className="sk-stage-guide-note"><strong>토끼 지배인</strong><div>{guide.message}</div></div>
        <IconButton label="안내 닫기" onClick={dismissGuide}><X aria-hidden="true" /></IconButton>
      </div>}
    </div>
    {(children || scriptActions) && <div className="sk-layout-script"><div className="sk-layout-copy">{children}</div>{scriptActions && <div className="sk-layout-progress">{scriptActions}</div>}</div>}
  </section>
}

