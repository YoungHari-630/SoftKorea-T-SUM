import { useState, type CSSProperties } from 'react'
import { ArrowDownRight, BookOpen, Clapperboard, Layers, Monitor, MoveRight, Sparkles, Ticket, Volume2 } from 'lucide-react'
import { theaterSpaces, type TheaterSpace } from '../theater/assets'
import { AnswerOption, Bookmark, IconButton, Notice, PaperCard, RabbitGuide, TheaterButton, TheaterDialog, TheaterProgress } from '../theater/ui'
import { LabSection, StageSample } from './LabSamples'
import { AudioLab } from './AudioLab'
import { MotionLab, LayoutLab } from './MotionLab'
import './lab.css'

const panels = [
  { id: 'elements', label: '기본 요소', icon: Layers },
  { id: 'motion', label: '움직임', icon: Clapperboard },
  { id: 'audio', label: '소리', icon: Volume2 },
  { id: 'layout', label: '화면 비율', icon: Monitor },
] as const
type PanelId = typeof panels[number]['id']

function ComponentLab() {
  const [space, setSpace] = useState<TheaterSpace>('lobby')
  const [answer, setAnswer] = useState<number | null>(null)
  const [dialog, setDialog] = useState<'notice' | 'confirm' | null>(null)
  const [confirmed, setConfirmed] = useState(0)
  const [bookmark, setBookmark] = useState('대본')
  const [action, setAction] = useState('공용 버튼을 눌러 반응을 확인하세요.')
  const palette = [
    ['아이보리', '--sk-paper-light'], ['분홍', '--sk-blush'], ['코랄', '--sk-coral'],
    ['연두', '--sk-leaf'], ['하늘', '--sk-sky'], ['금박', '--sk-gold'],
    ['공간 바탕', '--sk-theme-surface'], ['공간 버튼', '--sk-theme-action'],
  ]
  return <>
    <div className="lab-element-grid" data-sk-space={space}>
      <LabSection title="공간의 색과 재질" subtitle="임시 팔레트와 표면을 공간별로 비교합니다.">
        <label className="lab-select">테마 <select value={space} onChange={(event) => setSpace(event.currentTarget.value as TheaterSpace)}>{Object.entries(theaterSpaces).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <ul className="lab-swatches">{palette.map(([label, color]) => <li key={color}><span style={{ background: `var(${color})` }} /><b>{label}</b></li>)}</ul>
        <ul className="lab-materials">{[['종이','paper'],['원목','wood'],['가죽','leather'],['벨벳','velvet'],['금박','gold']].map(([label,id]) =>
          <li key={id}><span style={{ background: `var(--sk-material-${id})` }} />{label}</li>)}</ul>
      </LabSection>
      <LabSection title="공용 버튼" subtitle="손가락으로도 같은 조작을 할 수 있습니다.">
        <div className="lab-actions">
          <TheaterButton tone="primary" onClick={() => setAction('주요 행동을 눌렀어요.')}><Sparkles aria-hidden="true" /> 공연 시작</TheaterButton>
          <TheaterButton onClick={() => setAction('보조 행동을 눌렀어요.')}>다시 듣기</TheaterButton>
          <TheaterButton tone="wood" onClick={() => setAction('원목 간판을 눌렀어요.')}>연습실</TheaterButton>
          <TheaterButton tone="ticket" onClick={() => setAction('티켓을 눌렀어요.')}><Ticket aria-hidden="true" /> 입장권</TheaterButton>
          <IconButton label="안내 열기" onClick={() => setDialog('notice')}><BookOpen aria-hidden="true" /></IconButton>
        </div>
        <div className="lab-actions lab-spaced"><TheaterButton disabled>잠긴 문</TheaterButton><TheaterButton busy>준비 중</TheaterButton><Bookmark active={bookmark === '대본'} onClick={() => setBookmark('대본')}>대본</Bookmark><Bookmark active={bookmark === '공연 기록'} onClick={() => setBookmark('공연 기록')}>공연 기록</Bookmark></div>
        <p className="lab-feedback" role="status">{action}</p>
      </LabSection>
      <LabSection title="대본과 타이포그래피" subtitle="한글 제목, 설명, 대사, 질문과 선택지의 위계를 확인합니다.">
        <PaperCard>
          <p className="lab-type-title">별이 내리는 무대</p><p>막이 오르자 아이들은 무대 위의 작은 종이 인형을 보았어요.</p>
          <p className="lab-type-dialogue">“이제 우리가 이야기를 이어 갈 차례예요.”</p>
          <p className="lab-type-question">토끼가 걸음을 멈춘 까닭은 무엇일까요?</p>
          <p className="lab-type-option">무대 아래에서 작은 소리가 들렸어요.</p>
        </PaperCard>
        <div className="lab-spacing" aria-label="여백 크기 표본">{[1,2,3,4,5,6,7].map((index) => <div key={index}><i style={{ '--lab-step': `var(--sk-space-${index})` } as CSSProperties} /><span>{index}</span></div>)}</div>
      </LabSection>
      <LabSection title="선택지와 상태" subtitle="이 예제의 조작은 학습 세션에 기록되지 않습니다.">
        <div className="lab-option-list">
          <AnswerOption marker="가" state={answer === 1 ? 'correct' : 'idle'} onClick={() => setAnswer(1)}>무대 아래의 소리를 들었어요.</AnswerOption>
          <AnswerOption marker="나" state={answer === 2 ? 'retry' : 'idle'} onClick={() => setAnswer(2)}>티켓을 두고 왔어요.</AnswerOption>
        </div>
        <TheaterProgress label="시연 진행" value={answer ? 2 : 1} max={3} />
      </LabSection>
    </div>
    <LabSection title="안내판과 확인창">
      <div className="lab-notice-grid">
        <RabbitGuide action={<TheaterButton onClick={() => setDialog('notice')}>안내 보기</TheaterButton>}>안녕하세요, 감독님! 대본을 한 번 살펴볼까요?</RabbitGuide>
        <Notice state="loading" title="자료 준비 중">로딩 안내의 표시 예시입니다.</Notice>
        <Notice state="error" title="그림을 불러오지 못했어요">대본을 읽으며 계속할 수 있어요.</Notice>
      </div>
      <div className="lab-actions lab-spaced"><TheaterButton onClick={() => setDialog('confirm')}>확인창 열기</TheaterButton><p role="status">확인 {confirmed}회</p></div>
      <TheaterDialog open={dialog !== null} title={dialog === 'confirm' ? '이 시연을 확인할까요?' : '무대 안내'} onClose={() => setDialog(null)} onConfirm={dialog === 'confirm' ? () => setConfirmed((value) => value + 1) : undefined}>
        <p>{dialog === 'confirm' ? '확인을 누르면 이 화면에 횟수가 한 번 더해집니다.' : '새로운 장면을 보고 싶다면 움직임 메뉴에서 커튼을 열어 보세요.'}</p>
      </TheaterDialog>
    </LabSection>
  </>
}

/** 개발 전용 진입점. 예시 입력은 이 컴포넌트의 로컬 상태에만 보관한다. */
export default function DesignLab() {
  const [panel, setPanel] = useState<PanelId>('elements')
  const [curtain, setCurtain] = useState(false)
  return <div className="sk-scope lab-app">
    <header className="lab-top"><div className="lab-width lab-top-inner"><a className="lab-brand" href="#lab-main"><Ticket aria-hidden="true" /><span>소프트한국 <strong>디자인 랩</strong></span></a><small>개발 전용 · Phase 02-1</small></div></header>
    <main id="lab-main">
      <section className="lab-hero"><div className="lab-width lab-hero-grid">
        <div className="lab-intro"><p className="lab-kicker"><Sparkles aria-hidden="true" /> 소프트한국 동화 극장</p><h1>SoftKorea<br /><em>Design Lab</em></h1>
          <p className="lab-lead">종이 무대, 움직임, 소리의 공통 요소를<br className="lab-wide-break" /> 태블릿 화면에서 직접 조작해 봅니다.</p>
          <a className="lab-hero-link" href="#lab-controls">검수 항목 보기 <ArrowDownRight aria-hidden="true" /></a>
        </div>
        <figure className="lab-hero-figure"><div className="lab-stage-frame"><StageSample closed={curtain} guideInScene /></div>
          <figcaption><span><i /> 공용 무대 · 임시 에셋</span><TheaterButton tone="ticket" onClick={() => setCurtain((value) => !value)}>{curtain ? '커튼 열기' : '커튼 닫기'} <MoveRight aria-hidden="true" /></TheaterButton></figcaption>
        </figure>
      </div></section>
      <div id="lab-controls" className="lab-width lab-content">
        <nav className="lab-nav" aria-label="검수 항목">{panels.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-current={panel === id ? 'true' : undefined} onClick={() => setPanel(id)}><Icon aria-hidden="true" />{label}</button>)}</nav>
        {panel === 'elements' && <ComponentLab />}
        {panel === 'motion' && <MotionLab />}
        {panel === 'audio' && <AudioLab />}
        {panel === 'layout' && <LayoutLab />}
      </div>
    </main>
    <footer className="lab-width lab-footer">소프트한국 · 개발 환경 전용</footer>
  </div>
}

