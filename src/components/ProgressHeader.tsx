import { BookOpen, Leaf } from 'lucide-react'

interface ProgressHeaderProps {
  current: number
  total: number
  demo?: boolean
  onHome: () => void
}

// 현재 학습 위치와 홈 이동 버튼을 매 화면에서 같은 형태로 보여준다.
export default function ProgressHeader({ current, total, demo = false, onHome }: ProgressHeaderProps) {
  return (
    <header className="topbar">
      <button type="button" className="brand-button" onClick={onHome} aria-label="홈으로 이동">
        <span className="brand-mark"><BookOpen size={21} /></span><span>이야기 탐험대</span>
      </button>
      <div className="topbar-center">
        {demo && <span className="demo-pill"><Leaf size={13} /> 시연 모드</span>}
        <span className="progress-label">오늘의 탐험 <b>{current} / {total}</b></span>
        <div className="progress-track" aria-label={`전체 7장면 중 ${current}번째 장면`}><span style={{ width: `${Math.max(8, (current / total) * 100)}%` }} /></div>
      </div>
      <button type="button" className="topbar-home" onClick={onHome}>나가기</button>
    </header>
  )
}
