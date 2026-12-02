import type { ReactNode } from 'react'

interface ChoiceButtonProps {
  children: ReactNode
  onClick: () => void
  selected?: boolean
  tone?: 'default' | 'green' | 'blue'
}

// 이야기 선택지를 크게 만들어 어린이가 쉽게 누를 수 있게 한다.
export default function ChoiceButton({ children, onClick, selected = false, tone = 'default' }: ChoiceButtonProps) {
  return <button type="button" className={`choice-button choice-button--${tone}${selected ? ' is-selected' : ''}`} onClick={onClick}>{children}</button>
}
