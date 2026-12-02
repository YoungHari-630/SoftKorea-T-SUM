import { ArrowRight, BookOpen, Headphones, Sparkles } from 'lucide-react'

interface HomePageProps {
  canResume: boolean
  onStart: (demo: boolean) => void
  onResume: () => void
}

// 첫 화면에서 일반 학습과 짧은 발표 시연을 고를 수 있게 한다.
export default function HomePage({ canResume, onStart, onResume }: HomePageProps) {
  return (
    <main className="home-page">
      <nav className="home-nav"><a className="brand-button" href="#top" aria-label="이야기 탐험대 홈"><span className="brand-mark"><BookOpen size={21} /></span><span>이야기 탐험대</span></a><span className="home-nav-note">읽고 · 생각하고 · 이어 가는 동화</span></nav>
      <section className="hero-section" id="top">
        <div className="hero-copy">
          <span className="eyebrow"><Sparkles size={15} /> 오늘의 이야기</span>
          <h1>천천히 읽고,<br /><em>나만의 이야기</em>를 찾아요</h1>
          <p className="hero-lede">동화를 읽고 듣고, 이야기 속 문제를 풀며<br className="desktop-break" /> 다음 장면을 직접 선택해 보세요.</p>
          <div className="hero-actions">
            <button type="button" className="button button--primary button--large" onClick={() => onStart(false)}>이야기 시작하기 <ArrowRight size={19} /></button>
            {canResume && <button type="button" className="button button--soft button--large" onClick={onResume}>이어서 하기</button>}
          </div>
          <button type="button" className="demo-link" onClick={() => onStart(true)}>1분 시연 모드로 둘러보기 <span>↗</span></button>
        </div>
        <div className="hero-visual" aria-label="토끼와 거북이 동화 그림">
          <div className="sun-doodle" />
          <div className="cloud cloud--one" /><div className="cloud cloud--two" />
          <div className="hero-ribbon">첫 번째 이야기 <span>01</span></div>
          <div className="hero-scene">
            <div className="hero-tree hero-tree--one"><i /><i /><i /><b /></div>
            <div className="hero-tree hero-tree--two"><i /><i /><i /><b /></div>
            <div className="hero-hill" />
            <div className="hero-path" />
            <div className="hero-rabbit"><i /><b /><span /><em /></div>
            <div className="hero-turtle"><i /><b /><span /></div>
            <div className="sparkle sparkle--one">✦</div><div className="sparkle sparkle--two">✧</div>
          </div>
          <div className="hero-title-card"><span>고전 우화를 새롭게 만나요</span><strong>토끼와 거북이</strong><small>7개의 장면 · 9개의 문해력 문제</small></div>
        </div>
      </section>
      <section className="feature-row" aria-label="학습 기능">
        <article><span className="feature-icon feature-icon--peach"><BookOpen size={20} /></span><div><strong>직접 읽어요</strong><small>짧은 문장으로 한 장면씩</small></div></article>
        <article><span className="feature-icon feature-icon--mint"><Headphones size={20} /></span><div><strong>함께 들어요</strong><small>한국어 음성 읽기 지원</small></div></article>
        <article><span className="feature-icon feature-icon--blue"><Sparkles size={20} /></span><div><strong>내가 골라요</strong><small>선택에 따라 달라지는 결말</small></div></article>
      </section>
      <footer className="home-foot">익명으로 저장되는 학습 시연 프로그램 · 결과는 학습 진단이 아니에요</footer>
    </main>
  )
}
