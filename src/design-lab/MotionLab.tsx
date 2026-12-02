import { useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import story from '../../content/stories/rabbit-and-turtle/story.json'
import { DialogueMotion, MotionPresence, NotebookMotion, Staggered, Typewriter, useHorizontalSwipe, useReducedMotion, useTransitionGate } from '../theater/motion'
import { Bookmark, PaperCard, TheaterButton, TheaterDialog, TheaterLayout } from '../theater/ui'
import { LabSection, StageSample } from './LabSamples'

export function MotionLab() {
  const [closed, setClosed] = useState(false)
  const [closeUp, setCloseUp] = useState(false)
  const [shift, setShift] = useState(false)
  const [lit, setLit] = useState(true)
  const [fade, setFade] = useState(true)
  const [card, setCard] = useState(true)
  const [notebook, setNotebook] = useState(true)
  const [page, setPage] = useState(1)
  const [typeRun, setTypeRun] = useState(0)
  const [dialogueRun, setDialogueRun] = useState(0)
  const [sequence, setSequence] = useState(0)
  const [instant, setInstant] = useState(true)
  const [forceReduced, setForceReduced] = useState(false)
  const [word, setWord] = useState(false)
  const [moves, setMoves] = useState(0)
  const scope = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion(forceReduced)
  const gate = useTransitionGate(forceReduced)
  const parts = [
    { id: 'intro', text: '토끼 지배인은 ' },
    { id: 'word', text: '무대', onWord: () => setWord(true) },
    { id: 'intro-2', text: ' 앞으로 다가왔어요. “별빛이 비치면 이야기가 시작돼요.”' },
  ]
  return <div ref={scope} data-sk-motion={reduced ? 'reduced' : undefined}>
    <LabSection title="무대 연출" subtitle="각 조작으로 커튼, 카메라, 레이어와 조명을 다시 움직일 수 있습니다.">
      <label className="lab-check"><input type="checkbox" checked={forceReduced} onChange={(event) => setForceReduced(event.target.checked)} /> 움직임 줄이기 미리 보기</label>
      <div className="lab-motion-grid"><div className="lab-stage-frame"><StageSample closed={closed || gate.pending} closeUp={closeUp} shifted={shift} lit={lit} /></div>
        <div className="lab-motion-controls">
          <div className="lab-actions"><TheaterButton onClick={() => setClosed((value) => !value)}>{closed ? '커튼 열기' : '커튼 닫기'}</TheaterButton><TheaterButton onClick={() => setCloseUp((value) => !value)} selected={closeUp}>카메라 확대</TheaterButton><TheaterButton onClick={() => setShift((value) => !value)} selected={shift}>레이어 이동</TheaterButton><TheaterButton onClick={() => setLit((value) => !value)} selected={lit}>조명 켜기</TheaterButton></div>
          <div className="lab-actions"><TheaterButton tone="primary" busy={gate.pending} onClick={() => gate.start(() => setMoves((value) => value + 1), scope.current)}>장면 전환</TheaterButton><TheaterButton disabled={!gate.pending} onClick={gate.skip}>전환 건너뛰기</TheaterButton></div>
          <p role="status" className="lab-feedback">완료된 전환 {moves}회</p>
        </div>
      </div>
    </LabSection>
    <div className="lab-element-grid">
      <LabSection title="대본과 대사">
        <PaperCard><DialogueMotion run={dialogueRun}><Typewriter parts={parts} run={typeRun} instant={instant} reduced={reduced} /></DialogueMotion></PaperCard>
        <div className="lab-actions lab-spaced"><TheaterButton onClick={() => { setInstant(false); setTypeRun((value) => value + 1) }}>타자기 다시 재생</TheaterButton><TheaterButton onClick={() => setInstant(true)}>전체 문장 보기</TheaterButton><TheaterButton onClick={() => setDialogueRun((value) => value + 1)}>대사 움직임</TheaterButton></div>
      </LabSection>
      <LabSection title="등장과 선택 강조">
        <div className="lab-actions"><TheaterButton selected={fade} onClick={() => setFade((value) => !value)}>페이드</TheaterButton><TheaterButton selected={card} onClick={() => setCard((value) => !value)}>카드 표시</TheaterButton><TheaterButton onClick={() => setSequence((value) => value + 1)}>순차 등장</TheaterButton></div>
        <div className="lab-presence-row"><MotionPresence visible={fade} effect="fade"><PaperCard>빛이 서서히 비쳐요.</PaperCard></MotionPresence><MotionPresence visible={card} effect="scale"><PaperCard emphasized>선택한 장면</PaperCard></MotionPresence></div>
        <Staggered run={sequence} items={['막', '조명', '대본'].map((title) => ({ id: title, content: <PaperCard>{title}</PaperCard> }))} />
      </LabSection>
      <LabSection title="감독 수첩">
        <NotebookMotion open={notebook} page={page}><PaperCard>무대 메모 · {page}쪽</PaperCard></NotebookMotion>
        <div className="lab-actions lab-spaced"><TheaterButton onClick={() => setNotebook((value) => !value)}>{notebook ? '수첩 닫기' : '수첩 열기'}</TheaterButton><Bookmark active={false} disabled={!notebook} onClick={() => setPage((value) => value === 1 ? 2 : 1)}>책장 넘기기</Bookmark></div>
      </LabSection>
    </div>
    <TheaterDialog open={word} title="무대" onClose={() => setWord(false)}><p>배우가 이야기를 보여 주는 곳이에요. 검수용 예시 설명입니다.</p></TheaterDialog>
  </div>
}

const ratios = ['4:3', '16:10', '16:9'] as const
const previewScenes = story.scenes.slice(0, 3)
/** 공개 동화의 앞 장면으로 화면 비율과 호출형 안내를 검수한다. */
export function LayoutLab() {
  const [ratio, setRatio] = useState<(typeof ratios)[number]>('4:3')
  const [scene, setScene] = useState(0)
  const [guideOpen, setGuideOpen] = useState(false)
  const [muted, setMuted] = useState(false)
  const [dialog, setDialog] = useState('')
  const current = previewScenes[scene]
  const step = (delta: number) => {
    setGuideOpen(false)
    setScene((value) => Math.min(previewScenes.length - 1, Math.max(0, value + delta)))
  }
  const swipe = useHorizontalSwipe((direction) => step(direction === 'left' ? 1 : -1))
  const [ratioWidth, ratioHeight] = ratio.split(':').map(Number)
  return <LabSection title="가로형 태블릿" subtitle="동화 제목, 종이 무대와 하단 대본을 확인합니다. 장면은 무대를 밀거나 하단 버튼으로 넘길 수 있습니다.">
    <div className="lab-actions lab-ratio-tabs">{ratios.map((item) => <TheaterButton key={item} selected={item === ratio} onClick={() => setRatio(item)}>{item}</TheaterButton>)}</div>
    <div className="lab-device" style={{ '--lab-ratio': ratio.replace(':',' / '), '--lab-width-factor': ratioWidth / ratioHeight } as CSSProperties}>
      <TheaterLayout title={story.title} space="stage" actions={{ sound: () => setMuted((value) => !value), muted, notebook: () => setDialog('감독 수첩') }}
        stage={<div className="lab-layout-stage sk-swipe" {...swipe}><StageSample shifted={scene === 1} closeUp={scene === 2} /></div>}
        guide={{ open: guideOpen, onOpenChange: setGuideOpen, message: '아래 대본을 읽고 다음 버튼을 눌러 보세요.' }}
        scriptActions={<><TheaterButton aria-label="이전 장면" disabled={scene === 0} onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /> 이전</TheaterButton><TheaterButton tone="primary" aria-label="다음 장면" disabled={scene === previewScenes.length - 1} onClick={() => step(1)}>다음 <ChevronRight aria-hidden="true" /></TheaterButton></>}>
        <strong className="lab-layout-copy-label" aria-live="polite">장면 {scene + 1} / {previewScenes.length} · {current.title}</strong>
        <p className="lab-layout-copy-text">{current.paragraphs[0]}</p>
      </TheaterLayout>
    </div>
    <TheaterDialog open={Boolean(dialog)} title={dialog} onClose={() => setDialog('')}><p>공용 창의 초점과 닫기 동작을 확인하는 예시입니다.</p></TheaterDialog>
  </LabSection>
}

