import { useState } from 'react'
import { ArrowLeft, BookHeadphones, BookOpen, Headphones, Sparkles } from 'lucide-react'
import type { QuestionLevel, ReadingMode } from '../types'

interface ReadingSetupPageProps {
  storyTitle: string
  onBack: () => void
  onStart: (readingMode: ReadingMode, level: QuestionLevel) => void
}

const readingModes: { id: ReadingMode; title: string; description: string; icon: typeof BookOpen }[] = [
  { id: 'listen', title: '함께 듣기', description: '장면마다 한국어 음성 읽기를 시작해요.', icon: Headphones },
  { id: 'read', title: '직접 읽기', description: '내 속도로 문장을 읽고 필요하면 음성을 눌러요.', icon: BookOpen },
  { id: 'together', title: '읽으며 듣기', description: '글을 보며 음성을 함께 들어요.', icon: BookHeadphones },
]
const levels: { id: QuestionLevel; description: string; icon: string }[] = [
  { id: '새싹길', description: '사실과 낱말을 확인해요.', icon: '🌱' },
  { id: '꽃잎길', description: '문맥과 까닭을 생각해요.', icon: '🌼' },
  { id: '별빛길', description: '추론하고 근거를 설명해요.', icon: '✨' },
]

// 읽기 방법과 문제 단계를 따로 고르게 해 두 설정이 서로 영향을 주지 않는다.
export default function ReadingSetupPage({ storyTitle, onBack, onStart }: ReadingSetupPageProps) {
  const [readingMode, setReadingMode] = useState<ReadingMode>('read')
  const [level, setLevel] = useState<QuestionLevel>('새싹길')
  return (
    <main className="setup-page page-wrap"><button type="button" className="button button--text" onClick={onBack}><ArrowLeft size={17} /> 동화 소개</button><div className="setup-heading"><span className="eyebrow">탐험 준비</span><h1>{storyTitle}</h1><p>어떻게 읽고 어떤 질문에 도전할지 골라 보세요.</p></div>
      <section className="setup-section"><div className="setup-section-title"><span className="setup-step">1</span><div><h2>읽기 방법</h2><p>문제를 고르는 단계와 별도로 선택해요.</p></div></div><div className="setup-options setup-options--reading">{readingModes.map(({ id, title, description, icon: Icon }) => <button type="button" key={id} className={`setup-option${readingMode === id ? ' is-selected' : ''}`} onClick={() => setReadingMode(id)} aria-pressed={readingMode === id}><Icon size={22} /><strong>{title}</strong><small>{description}</small></button>)}</div></section>
      <section className="setup-section"><div className="setup-section-title"><span className="setup-step">2</span><div><h2>질문 단계</h2><p>높은 단계에는 앞 단계 질문도 함께 포함돼요.</p></div></div><div className="setup-options setup-options--levels">{levels.map((item) => <button type="button" key={item.id} className={`setup-option setup-level${level === item.id ? ' is-selected' : ''}`} onClick={() => setLevel(item.id)} aria-pressed={level === item.id}><span className="level-emoji">{item.icon}</span><strong>{item.id}</strong><small>{item.description}</small></button>)}</div></section>
      <div className="setup-footer"><p><Sparkles size={15} /> 힌트나 다시 시도는 이야기 열쇠를 차감하지 않아요.</p><button type="button" className="button button--primary button--large" onClick={() => onStart(readingMode, level)}>이야기 시작하기</button></div>
    </main>
  )
}
