import type { CSSProperties } from 'react'
import type { CurieMood, CuriePlacement } from '../data/prologueScript'

interface CurieCharacterProps {
  mood: CurieMood
  placement: CuriePlacement
  interactive?: boolean
  onClick?: () => void
  label?: string
}

/** 큐리 그림과 표정 애니메이션을 분리해 나중에 캐릭터 파일을 바꿔도 재사용한다. */
export default function CurieCharacter({ mood, placement, interactive = false, onClick, label = '종이 대본 조수 큐리' }: CurieCharacterProps) {
  const image = <img className="curie-character__image" src="/images/theater/curie-script.svg" alt={interactive ? '' : label} />
  const className = `curie-character curie-character--${mood} curie-character--${placement}${interactive ? ' is-interactive' : ''}`

  if (interactive) {
    return <button type="button" className={className} style={{ '--curie-size': 'clamp(142px, 24vw, 242px)' } as CSSProperties} onClick={onClick} aria-label="큐리를 눌러 힌트 듣기">{image}</button>
  }
  return <div className={className} style={{ '--curie-size': 'clamp(132px, 23vw, 224px)' } as CSSProperties} aria-label={label}>{image}</div>
}
