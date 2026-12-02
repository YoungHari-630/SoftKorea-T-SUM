import type { ReactNode } from 'react'

interface FadeTransitionProps {
  children: ReactNode
  leaving?: boolean
  className?: string
}

/** 큰 장면 전환에서만 페이드 아웃·인 효과를 적용하는 재사용 래퍼다. */
export default function FadeTransition({ children, leaving = false, className = '' }: FadeTransitionProps) {
  return <div className={`theater-fade${leaving ? ' is-leaving' : ''} ${className}`}>{children}</div>
}
