import { useRef, type CSSProperties } from 'react'
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton, TheaterImage } from '../theater/ui'

export interface PosterItem { id: string; title: string; assetId: string }

/** 포스터를 잡고 옮긴 동작과 상세 화면을 여는 클릭을 구분한다. */
export function PosterCarousel({ items, selected, onSelect, onOpen }: {
  items: readonly PosterItem[]; selected: string; onSelect: (id: string) => void; onOpen: (id: string) => void
}) {
  const origin = useRef<{ id: number; x: number; y: number; poster?: string } | null>(null)
  const suppress = useRef(false)
  const index = Math.max(0, items.findIndex((item) => item.id === selected))
  const multiple = items.length > 1

  function move(offset: number) {
    if (multiple) onSelect(items[(index + offset + items.length) % items.length].id)
  }

  return <section className="poster-carousel" aria-label="공연 포스터" onKeyDown={(event) => {
    if (!multiple || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    move(event.key === 'ArrowLeft' ? -1 : 1)
  }}>
    <div className="poster-track" onDragStart={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        suppress.current = false
        if (!event.isPrimary || event.button !== 0) return
        const poster = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-poster-id]')?.dataset.posterId : undefined
        origin.current = { id: event.pointerId, x: event.clientX, y: event.clientY, poster }
      }}
      onPointerMove={(event) => {
        const start = origin.current
        if (!multiple || start?.id !== event.pointerId) return
        const dx = Math.abs(event.clientX - start.x)
        if (dx > 16 && dx > 1.35 * Math.abs(event.clientY - start.y)) {
          suppress.current = true
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId)
        }
      }}
      onPointerCancel={() => { origin.current = null; suppress.current = true }}
      onPointerUp={(event) => {
        const start = origin.current
        origin.current = null
        if (start?.id !== event.pointerId) return
        const dx = event.clientX - start.x
        const dy = event.clientY - start.y
        if (multiple && Math.abs(dx) >= 36 && Math.abs(dx) > 1.35 * Math.abs(dy)) {
          suppress.current = true
          move(dx < 0 ? 1 : -1)
        } else if (!suppress.current && event.pointerType === 'touch' && start.poster && Math.hypot(dx, dy) < 12) {
          // 브라우저가 터치 뒤의 합성 클릭을 생략해도 원래 누른 포스터를 연다.
          suppress.current = true
          onOpen(start.poster)
        }
      }}
      onClickCapture={(event) => {
        if (suppress.current && event.detail > 0) { event.preventDefault(); event.stopPropagation() }
        suppress.current = false
      }}>
      {items.map((item, itemIndex) => {
        const offset = itemIndex - index
        const wrapped = items.length > 2 && Math.abs(offset) > items.length / 2 ? offset - Math.sign(offset) * items.length : offset
        return <button key={item.id} type="button" className="booking-poster poster-exhibit" data-poster-id={item.id} aria-label={item.title + ' 공연 선택'}
          aria-current={wrapped === 0 || undefined} tabIndex={Math.abs(wrapped) <= 1 ? 0 : -1} aria-hidden={Math.abs(wrapped) > 1 || undefined}
          style={{ '--poster-offset': wrapped } as CSSProperties} data-offset={wrapped} onClick={() => onOpen(item.id)}>
          <TheaterImage assetId={item.assetId} alt="" className="poster-artwork" fallback={<BookOpen aria-hidden="true" />} />
          <span>{item.title}</span>
        </button>
      })}
    </div>
    {multiple && <nav className="poster-nav" aria-label="공연 둘러보기">
      <IconButton label="이전 공연" onClick={() => move(-1)}><ChevronLeft aria-hidden="true" /></IconButton>
      <span aria-live="polite">{index + 1} / {items.length}</span>
      <IconButton label="다음 공연" onClick={() => move(1)}><ChevronRight aria-hidden="true" /></IconButton>
    </nav>}
  </section>
}

